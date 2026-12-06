/* The models behind the demos in "Compaction is the wrong fix": a toy
   session that compacts or folds, eunoe's line scoring for command output,
   and its keyword recall. They follow the rules the post describes, with
   round numbers, so a slider can replay a whole session in a frame. They
   are teaching models, not eunoe itself (github.com/chroxify/eunoe). */

/* A finished turn as the post measures it: your message and Claude's final
   reply, and the tool output in between. */
export const TURN_TALK = 700;
export const TURN_TOOLS = 8_300;
/* A folded turn keeps the talk and some evidence: about 1k tokens. */
export const FOLDED_TURN = 1_000;
/* The rules: the last three turns stay whole, older tool output folds all
   at once when it reaches 100k, and at the 1M window the oldest folded
   turns go until the session is back near 300k. */
export const KEEP_RECENT = 3;
export const FOLD_AT = 100_000;
export const WINDOW = 1_000_000;
export const CUT_TO = 300_000;
/* Compaction, tuned so it lands around turn 50 as in my sessions: the
   whole session becomes a summary of about 20k tokens. */
export const COMPACT_AT = 450_000;
export const SUMMARY = 20_000;

export type Mode = "compact" | "fold";

export type SessionPoint = {
  turn: number;
  /* Tokens in context after this turn. */
  context: number;
  /* What happened at the end of this turn, if anything. */
  event?: "compact" | "fold" | "cut";
  /* Turns whose own words are still in context, from the start. */
  remembered: number;
};

/* Plays a session of `turns` turns and returns the context after each. */
export function simulate(turns: number, mode: Mode): SessionPoint[] {
  const points: SessionPoint[] = [];
  if (mode === "compact") {
    let context = 0;
    let since = 0;
    for (let turn = 1; turn <= turns; turn++) {
      context += TURN_TALK + TURN_TOOLS;
      since++;
      let event: SessionPoint["event"];
      if (context >= COMPACT_AT) {
        context = SUMMARY;
        since = 0;
        event = "compact";
      }
      points.push({ turn, context, event, remembered: since });
    }
    return points;
  }
  /* Each turn is whole or folded; dropped turns leave the front. */
  const whole: boolean[] = [];
  let dropped = 0;
  for (let turn = 1; turn <= turns; turn++) {
    whole.push(true);
    let event: SessionPoint["event"];
    const older = whole.length - KEEP_RECENT;
    let unfoldedTools = 0;
    for (let index = 0; index < older; index++) if (whole[index]) unfoldedTools += TURN_TOOLS;
    if (unfoldedTools >= FOLD_AT) {
      for (let index = 0; index < older; index++) whole[index] = false;
      event = "fold";
    }
    if (contextOf(whole) >= WINDOW) {
      while (contextOf(whole) > CUT_TO && whole.length > KEEP_RECENT) {
        whole.shift();
        dropped++;
      }
      event = "cut";
    }
    points.push({ turn, context: contextOf(whole), event, remembered: turn - dropped });
  }
  return points;
}

function contextOf(whole: boolean[]): number {
  return whole.reduce((sum, full) => sum + (full ? TURN_TALK + TURN_TOOLS : FOLDED_TURN), 0);
}

/* How many compactions or folds a session went through. */
export function countEvents(points: SessionPoint[], event: NonNullable<SessionPoint["event"]>): number {
  return points.filter((point) => point.event === event).length;
}

/* Evidence: score each line of a command's output, keep the best ones
   word for word, in their original order, under a character cap. */
const SIGNALS: [RegExp, number][] = [
  [/\b(error|fail(ed|ure)?|panic|exception|fatal|denied|refused)\b/i, 6],
  [/\b(warn(ing)?|deprecated|timeout|retry)\b/i, 3],
  [/\b(pass(ed)?|ok|success|done|deployed|ready)\b/i, 2],
  [/\b[0-9a-f]{7,}\b|\b[a-z]+_[A-Za-z0-9]{6,}\b/, 4],
  [/https?:\/\/\S+/, 3],
  [/\b\d+(\.\d+)?\s?(ms|s|kb|mb|%)\b/i, 2],
  [/\bcode\s?\d+|\bE\d{3,}\b|exit (code|status) \d+/i, 5],
];

export function scoreLine(line: string): number {
  const text = line.trim();
  if (!text) return 0;
  /* Progress bars, blank frames and pure punctuation say nothing. */
  if (/^[\s\-=#.>|*]+$/.test(text) || /\d+%\s*[|█▓░=]+/.test(text)) return 0;
  return SIGNALS.reduce((score, [pattern, weight]) => score + (pattern.test(text) ? weight : 0), 0);
}

export function keepEvidence(lines: string[], cap: number): Set<number> {
  const ranked = lines
    .map((line, index) => ({ index, score: scoreLine(line), length: line.length + 1 }))
    .filter((line) => line.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index);
  const kept = new Set<number>();
  let used = 0;
  for (const line of ranked) {
    if (used + line.length > cap) continue;
    kept.add(line.index);
    used += line.length;
  }
  return kept;
}

/* Recall: plain keyword matching over everything a session said and ran.
   Short and common words are skipped; a line scores one point per query
   word it holds, and longer words count a little more. */
const STOP = new Set(
  "the a an and or but to of in on for with what which was were is are it this that from at by as be did we you i my our me can".split(
    " ",
  ),
);

export function keywords(text: string): string[] {
  return [...new Set(text.toLowerCase().match(/[a-z0-9_.-]+/g) ?? [])].filter(
    (word) => word.length > 2 && !STOP.has(word),
  );
}

export type HistoryLine = { turn: number; text: string };

export function recall(query: string, history: HistoryLine[], limit = 3): HistoryLine[] {
  const words = keywords(query);
  if (words.length === 0) return [];
  return history
    .map((line, index) => {
      const text = line.text.toLowerCase();
      const score = words.reduce((sum, word) => sum + (text.includes(word) ? 1 + word.length / 10 : 0), 0);
      return { line, index, score };
    })
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score || b.line.turn - a.line.turn || a.index - b.index)
    .slice(0, limit)
    .map((hit) => hit.line);
}
