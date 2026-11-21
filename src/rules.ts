/**
 * Pure parsing and rendering of one `time-context` reading. No harness import,
 * so the same rules can be exercised by the package's own test and mirrored by
 * the browser half's preview line.
 *
 * @module dsh-time-context-off/rules
 */

/** Which parts of a reading reach the model. */
export interface InjectionFlags {
  /** Keep `Turn N, step M,`. */
  turnStep: boolean
  /** Keep the date and time of the reading. */
  dateTime: boolean
  /** Keep the UTC offset and IANA zone; ignored while `dateTime` is off. */
  zone: boolean
}

/** One parsed reading, in the exact spelling the source plugin used. */
export interface TimeReading {
  /** Turn number as written, e.g. `14`. */
  turn: string
  /** Step number as written, e.g. `55`. */
  step: string
  /** The timestamp without its zone suffix, e.g. `2026-11-21T13:32:57`. */
  dateTime: string
  /** The offset and zone suffix, e.g. `+08:00[Asia/Shanghai]`; empty when absent. */
  zone: string
}

/** First line of the injected reading; the source plugin owns this wording. */
export const FIRST_LINE = /^Time sampled while preparing turn (\d+), step (\d+):\s*(.+?)\s*$/

/** Split a timestamp into its local part and its `+08:00[Zone]` suffix. */
export const TIMESTAMP = /^(.+?)([+-]\d{2}:\d{2}\[[^\]]+\])$/

/**
 * Parse the first line of an injected reading.
 * @param text - the injected message text.
 * @returns the parsed reading, or undefined when the text is not one.
 */
export function parseReading(text: string): TimeReading | undefined {
  const firstLineText = text.trim().split(/\r?\n/, 1)[0] ?? ''
  const firstLine = FIRST_LINE.exec(firstLineText)
  if (firstLine === null) return undefined
  const [, turn, step, stamp] = firstLine
  if (turn === undefined || step === undefined || stamp === undefined) return undefined
  const parts = TIMESTAMP.exec(stamp)
  return parts === null
    ? { turn, step, dateTime: stamp, zone: '' }
    : { turn, step, dateTime: parts[1] as string, zone: parts[2] as string }
}

/**
 * Render the reading in the configured shape. Segments join with one space, so
 * the fullest form is `Turn 14, step 55, 2026-11-21T13:32:57+08:00[Asia/Shanghai]`.
 * The zone segment needs the timestamp segment: without a date there is nothing
 * for it to qualify, and the result is blank.
 * @param reading - a parsed reading.
 * @param flags - which segments to keep.
 * @returns the injected text, empty when no segment is selected.
 */
export function renderReading(reading: TimeReading, flags: InjectionFlags): string {
  const segments: string[] = []
  if (flags.turnStep) segments.push(`Turn ${reading.turn}, step ${reading.step},`)
  if (flags.dateTime) {
    segments.push(flags.zone && reading.zone !== '' ? reading.dateTime + reading.zone : reading.dateTime)
  }
  return segments.join(' ')
}
