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
/** One configuration field the settings page edits without restarting the plugin. */
interface VolatileBox<T> {
    /** @returns the value most recently accepted by the settings service. */
    get(): T;
}
/** Configuration: which parts of one time reading reach the model. */
export interface Config {
    /** Keep `Turn N, step M,`. */
    turnStep: VolatileBox<boolean>;
    /** Keep the date and time of the reading. */
    dateTime: VolatileBox<boolean>;
    /** Keep the UTC offset and IANA zone; ignored while {@link Config.dateTime} is off. */
    zone: VolatileBox<boolean>;
}
/**
 * Runtime schema for the three switches. Every field is volatile so a settings
 * write updates the running instance in place instead of restarting the row.
 */
export declare const Config: unknown;
/** Plugin name used by Loader diagnostics. */
export declare const name = "time-context-off";
/** Attach to the root `agents` registry, which announces every live Agent. */
export declare const inject: string[];
/** One content block of a user message, as much of it as this plugin reads. */
interface TextBlock {
    type: string;
    text?: string;
}
/** The `source` fields a time-context message carries. */
interface MessageSource {
    kind?: string;
    sections?: readonly {
        name: string;
        text: string;
    }[];
}
/** The parts of a user message this plugin rewrites. */
interface ReadingMessage {
    content: readonly TextBlock[];
    source: MessageSource;
}
/** One pre-step decision, as much of it as this plugin reads. */
interface StepDecision {
    kind: string;
    messages?: ReadingMessage[];
}
/**
 * An Agent's scoped context. Typed structurally because a profile-installed
 * bundle resolves the harness packages the installation ships, and this package
 * deliberately keeps no compile-time dependency on them.
 */
interface AgentContextLike {
    /** Register a listener owned by the Agent's fiber. */
    on(name: string, listener: (payload: unknown, next: () => Promise<StepDecision>) => Promise<StepDecision>, options?: {
        prepend?: boolean;
    }): () => boolean;
}
/** The one Agent capability the wrapper needs. */
interface AgentLike {
    ctx: AgentContextLike;
}
/** The root context this plugin's `apply` receives, as much of it as it uses. */
interface RootContextLike {
    agents: {
        list(): AgentLike[];
    };
    logger: {
        warn(message: string): void;
    };
    effect(callback: () => () => void, label: string): () => void;
    on(name: 'agent/created', listener: (payload: {
        agent: AgentLike;
    }) => void): () => boolean;
}
/**
 * Install the per-Agent pre-step wrapper for the lifetime of this plugin row.
 * @param ctx - the root context carrying the `agents` service.
 * @param config - the three switches, read on every step.
 */
export declare function apply(ctx: RootContextLike, config: Config): void;
export {};
