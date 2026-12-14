/**
 * dsh-time-context-off: keep the request clock, drop the parts that mislead.
 *
 * `@deepseek-ai/dsh-time-context` appends one `user/message` per eligible step
 * whose text block holds three lines inside a `<system-reminder>` frame:
 * `Time sampled while preparing turn N, step M: <stamp>`, a browser-time-zone
 * sentence, and `Elapsed since ...: 10m 1s`. The reading itself is also filed
 * unframed under `source.sections`. This bundle wraps that append: on
 * `agent/created` it registers a prepended
 * `agent/pre-step` wrapper on that Agent, and rewrites the injected text to the
 * parts the settings page keeps. The wrapper runs outside the preset's own
 * prepended listener because `agent/created` is announced after the preset
 * mount, so it sees the message the preset appended and can replace it before
 * the loop hands it to `session.append`.
 *
 * The replacement keeps the frame around `content[0].text` and files the
 * unframed text under `source.sections`, the two places consumers are told to
 * read; an injection that keeps no segment is written as an empty text with no
 * frame.
 *
 * The replacement text is what the session log records, so the request stays
 * reconstructable from the log; nothing model-visible is added or hidden.
 *
 * @module dsh-time-context-off
 */

import z from '@deepseek-ai/schemastery'
import { parseReading, renderReading, wrapReminder } from './rules.js'
import type { InjectionFlags } from './rules.js'

/** One configuration field the settings page edits without restarting the plugin. */
interface VolatileBox<T> {
  /** @returns the value most recently accepted by the settings service. */
  get(): T
}

/** Configuration: which parts of one time reading reach the model. */
export interface Config {
  /** Keep `Turn N, step M,`. */
  turnStep: VolatileBox<boolean>
  /** Keep the date and time of the reading. */
  dateTime: VolatileBox<boolean>
  /** Keep the UTC offset and IANA zone; ignored while {@link Config.dateTime} is off. */
  zone: VolatileBox<boolean>
}

/**
 * Runtime schema for the three switches. Every field is volatile so a settings
 * write updates the running instance in place instead of restarting the row.
 */
export const Config: unknown = z.object({
  turnStep: z.boolean().default(false).volatile(),
  dateTime: z.boolean().default(true).volatile(),
  zone: z.boolean().default(true).volatile(),
})

/** Plugin name used by Loader diagnostics. */
export const name = 'time-context-off'

/** Attach to the root `agents` registry, which announces every live Agent. */
export const inject = ['agents']

/** `source.kind` of the reading this plugin trims. */
const SOURCE_KIND = 'time-context'

/** `source.sections` entry name the reading is filed under. */
const SECTION_NAME = 'time-context'

/** One content block of a user message, as much of it as this plugin reads. */
interface TextBlock {
  type: string
  text?: string
}

/** The `source` fields a time-context message carries. */
interface MessageSource {
  kind?: string
  sections?: readonly { name: string; text: string }[]
}

/** The parts of a user message this plugin rewrites. */
interface ReadingMessage {
  content: readonly TextBlock[]
  source: MessageSource
}

/** One pre-step decision, as much of it as this plugin reads. */
interface StepDecision {
  kind: string
  messages?: ReadingMessage[]
}

/**
 * An Agent's scoped context. Typed structurally because a profile-installed
 * bundle resolves the harness packages the installation ships, and this package
 * deliberately keeps no compile-time dependency on them.
 */
interface AgentContextLike {
  /** Register a listener owned by the Agent's fiber. */
  on(
    name: string,
    listener: (payload: unknown, next: () => Promise<StepDecision>) => Promise<StepDecision>,
    options?: { prepend?: boolean },
  ): () => boolean
}

/** The one Agent capability the wrapper needs. */
interface AgentLike {
  ctx: AgentContextLike
}

/** The root context this plugin's `apply` receives, as much of it as it uses. */
interface RootContextLike {
  agents: { list(): AgentLike[] }
  logger: { warn(message: string): void }
  effect(callback: () => () => void, label: string): () => void
  on(name: 'agent/created', listener: (payload: { agent: AgentLike }) => void): () => boolean
}

/**
 * Read the three live switches.
 * @param config - the running instance's volatile configuration.
 * @returns the flags for one render.
 */
function flagsOf(config: Config): InjectionFlags {
  return {
    turnStep: config.turnStep.get(),
    dateTime: config.dateTime.get(),
    zone: config.zone.get(),
  }
}

/**
 * Read the reading text of one time-context message.
 *
 * `source.sections` holds the reading without the reminder frame, and the
 * source plugin's upgrade guide names it as the stable place to read; the
 * content block is the fallback for records written before sections existed.
 * @param message - a message whose `source.kind` is {@link SOURCE_KIND}.
 * @param contentText - the message's only text block content.
 * @returns the text to parse.
 */
function readingText(message: ReadingMessage, contentText: string): string {
  const section = message.source.sections?.find((entry) => entry.name === SECTION_NAME)
  return section !== undefined ? section.text : contentText
}

/**
 * Replace one injected reading with its configured shape.
 * @param message - a message the pre-step chain produced.
 * @param flags - which segments to keep.
 * @returns the replacement message, or undefined when the message is not a
 *   readable time-context reading and must be left exactly as it arrived.
 */
function rewrite(message: ReadingMessage, flags: InjectionFlags): ReadingMessage | undefined {
  if (message.source.kind !== SOURCE_KIND) return undefined
  const [block, ...rest] = message.content
  if (block === undefined || block.type !== 'text' || typeof block.text !== 'string' || rest.length > 0) {
    return undefined
  }
  const reading = parseReading(readingText(message, block.text))
  if (reading === undefined) return undefined
  const text = renderReading(reading, flags)
  return {
    ...message,
    content: [{ ...block, text: wrapReminder(text) }],
    source: { ...message.source, sections: [{ name: SECTION_NAME, text }] },
  }
}

/**
 * Install the per-Agent pre-step wrapper for the lifetime of this plugin row.
 * @param ctx - the root context carrying the `agents` service.
 * @param config - the three switches, read on every step.
 */
export function apply(ctx: RootContextLike, config: Config): void {
  let warnedUnparsed = false
  ctx.effect(() => {
    /** Disposers of the wrappers this instance registered, one per Agent. */
    const disposers = new Set<() => boolean>()
    const attach = (agent: AgentLike): void => {
      disposers.add(agent.ctx.on('agent/pre-step', async (_payload, next) => {
        const decision = await next()
        if (decision.kind !== 'enter' || decision.messages === undefined) return decision
        const flags = flagsOf(config)
        let changed = false
        const messages = decision.messages.map((message) => {
          if (message.source.kind !== SOURCE_KIND) return message
          const replacement = rewrite(message, flags)
          if (replacement === undefined) {
            // The reading is a foreign plugin's text: report a shape this version
            // does not understand once, rather than passing every reading silently.
            if (!warnedUnparsed) {
              warnedUnparsed = true
              ctx.logger.warn('dsh-time-context-off: a time-context reading did not match the expected first line; it was passed through unchanged')
            }
            return message
          }
          changed = true
          return replacement
        })
        return changed ? { ...decision, messages } : decision
      }, { prepend: true }))
    }
    for (const agent of ctx.agents.list()) attach(agent)
    const offCreated = ctx.on('agent/created', (payload) => { attach(payload.agent) })
    return () => {
      offCreated()
      for (const dispose of disposers) dispose()
      disposers.clear()
    }
  }, 'time-context-off: per-agent pre-step rewrite')
}
