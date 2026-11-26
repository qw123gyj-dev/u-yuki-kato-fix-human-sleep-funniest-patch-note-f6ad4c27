/**
 * Fix Human Sleep: Funniest Patch Note
 * -------------------------------------
 * A deterministic entry picker for the make.fun bounty
 * "Fix Human Sleep: Funniest Patch Note".
 *
 * The program holds a hand-written shortlist of candidate patch-note
 * lines, scores each one against the judge's published brief
 * (in the brief's own order of importance), picks the best, and
 * writes it to $MAKEFUN_OUTPUT_DIR/entry.txt (falling back to
 * /output/entry.txt). It then reads the file back and verifies the
 * bytes match, and that the entry passes the competition gate:
 * a single line, 1-160 characters, not only whitespace.
 *
 * Node 22+, standard library only. No network, no randomness:
 * the same input always produces the same entry.
 *
 * Usage:
 *   MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
 *   node main.ts            # writes to /output/entry.txt
 */

import * as fs from "node:fs";
import * as path from "node:path";

// ---------------------------------------------------------------------------
// Gate constants (from the competition kit: the gate checks that
// /output/entry.txt is UTF-8 text of 1 to 160 characters, not only
// white space, and a single line of patch notes).
// ---------------------------------------------------------------------------

const GATE_MIN_CHARS = 1;
const GATE_MAX_CHARS = 160;

// ---------------------------------------------------------------------------
// Candidate entries.
//
// Every line below was written by hand for this bounty. Each one is a
// single line of patch notes announcing that human sleep has been
// fixed. The jokes are built the way real changelog humour works:
// take a genuine bug-report shape ("Fixed a bug where ...") and aim
// it at a universally recognised sleep complaint, then land the
// punchline on a specific, unexpected detail instead of a flat claim
// that sleep is now fixed.
// ---------------------------------------------------------------------------

interface Candidate {
  /** The exact text that would be written to entry.txt. */
  text: string;
  /** One-line note on what the joke is doing, for the reader. */
  joke: string;
}

const CANDIDATES: Candidate[] = [
  {
    text: "Fixed a bug where sleep stopped at 3 a.m. so the brain could replay every embarrassing moment since 2009.",
    joke: "The 3 a.m. cringe-replay is the most universal sleep bug there is; the year pins it down.",
  },
  {
    text: "Fixed a bug where humans woke up tired after a full night of sleep; rest is now included.",
    joke: "Treats rest as a feature that was accidentally left out of the build.",
  },
  {
    text: "Fixed sleep crashing every night at 3 a.m. to run the 'remember that awkward thing you said in 2011' background task.",
    joke: "Frames the racing mind as a scheduled background job nobody asked for.",
  },
  {
    text: "Fixed a bug where sleep ended after 8 hours; it now ends when the user actually feels rested.",
    joke: "Swaps the arbitrary timer for the outcome people actually wanted.",
  },
  {
    text: "Fixed sleep: the 'just one more episode' exploit has been patched.",
    joke: "Names the exact self-sabotage everyone recognises, as a security exploit.",
  },
  {
    text: "Fixed a bug where the brain kept all tabs open overnight; sleep now closes them.",
    joke: "The browser-tab metaphor for a mind that will not switch off.",
  },
  {
    text: "Fixed sleep not saving progress overnight; dreams now autosave every 90 minutes.",
    joke: "Dreams as unsaved work lost to a crash — a gamer's framing of a nightly loss.",
  },
  {
    text: "Fixed a race condition where the body fell asleep but the mind stayed up to worry about tomorrow.",
    joke: "A real concurrency term applied to the classic body-versus-mind split.",
  },
  {
    text: "Fixed sleep: waking up refreshed is no longer listed as a known issue.",
    joke: "The changelog's own 'known issues' section turned into the punchline.",
  },
  {
    text: "Fixed a bug where sleep paused at 2 a.m. to check whether the front door was locked.",
    joke: "The pointless middle-of-the-night worry, filed as a bug with a precise timestamp.",
  },
  {
    text: "Fixed sleep now resuming from where you left off, including the dream.",
    joke: "Sleep as an app with session restore — the dream survives the reboot.",
  },
  {
    text: "Fixed a bug where humans needed coffee to boot in the morning; sleep now ships with a full charge.",
    joke: "Morning grogginess as a dead battery, fixed by shipping sleep with charging.",
  },
  {
    text: "Fixed sleep: the snooze button no longer snoozes itself.",
    joke: "A small recursive joke about the button everyone abuses.",
  },
  {
    text: "Fixed a bug where sleep ended before the alarm, leaving the user awake and furious at 4:47 a.m.",
    joke: "The too-precise time is the joke: everyone has woken at a time like that.",
  },
  {
    text: "Fixed sleep shipping without a mute button for the inner monologue.",
    joke: "The inner voice as an unmutable audio channel — a missing feature, not a bug.",
  },
  {
    text: "Fixed a bug where one bad night of sleep corrupted the next three days; sleep now handles errors gracefully.",
    joke: "A single bad night as a cascading failure, fixed with error handling.",
  },
  {
    text: "Fixed sleep: counting sheep now works on the first try.",
    joke: "The oldest sleep remedy, finally debugged — short, dry, and literal.",
  },
  {
    text: "Fixed a bug where the weekend sleep-in was interrupted by a 7 a.m. burst of motivation to reorganise the garage.",
    joke: "The mysteriously timed burst of energy that ruins a lie-in, filed as a bug.",
  },
  {
    text: "Fixed sleep: dark mode now works at night instead of only in the settings menu.",
    joke: "The phone's dark mode as a sleep feature — the screen was the bug all along.",
  },
  {
    text: "Fixed a bug where the alarm went off before sleep had finished installing.",
    joke: "Sleep as a software update that never gets to finish before the alarm reboots you.",
  },
];

// ---------------------------------------------------------------------------
// Scorer.
//
// The judge's brief weighs, most important first:
//   1. Reads as a real patch note announcing a fix for human sleep.
//   2. Is funny: the joke lands on a single read and earns a laugh.
//   3. Sounds like genuine release notes: terse, confident, changelog voice.
//   4. Stays a single line and under the character cap, no padding.
//   5. Surprises: the fix is specific and unexpected, not a flat claim.
//
// The scorer below mirrors that order. Each criterion contributes a
// sub-score, and the weights fall in the same order as the brief:
// subject and patch-note shape first, humour second, voice third,
// fit fourth, surprise fifth. Scores are integers; ties break to the
// shorter text, then to the earlier candidate, so the result is fully
// deterministic.
// ---------------------------------------------------------------------------

/** Weights follow the judge's published order of importance. */
const WEIGHTS = {
  subject: 40, // criterion 1: a real patch note about fixing human sleep
  humour: 30, // criterion 2: the joke lands on a single read
  voice: 15, // criterion 3: terse, confident changelog voice
  fit: 10, // criterion 4: single line, under the cap, no padding
  surprise: 15, // criterion 5: specific and unexpected, not a flat claim
} as const;

interface SubScores {
  subject: number;
  humour: number;
  voice: number;
  fit: number;
  surprise: number;
}

interface ScoredCandidate {
  index: number;
  text: string;
  joke: string;
  sub: SubScores;
  total: number;
}

/** Count characters the way the gate does: Unicode code points. */
function charCount(text: string): number {
  return [...text].length;
}

/**
 * Criterion 1 — subject.
 * A line about anything else loses to any patch note on the subject,
 * so this is the heaviest weight. Full marks need the word "sleep"
 * and a fix announcement ("fixed"); extra credit for naming the
 * thing being fixed as a bug, which is how real patch notes read.
 */
function scoreSubject(text: string): number {
  const lower = text.toLowerCase();
  let score = 0;
  if (lower.includes("sleep")) score += 22;
  if (/^fixed\b/.test(lower)) score += 12;
  if (lower.includes("bug")) score += 4;
  if (lower.includes("human") || lower.includes("user")) score += 2;
  return Math.min(score, WEIGHTS.subject);
}

/**
 * Criterion 2 — humour.
 * The joke has to land on a single read. We reward the shapes that
 * make a changelog line funny instead of merely cute:
 *  - a concrete, relatable sleep complaint (3 a.m., tired mornings,
 *    the snooze button, counting sheep, one more episode);
 *  - a second, unexpected turn after the setup (a time, a year, a
 *    named background task, a recursive twist);
 *  - a punchline that arrives late in the line, so the reader has
 *    to get there before the laugh.
 * A line that explains its own joke would lose points; none of the
 * candidates explain theirs, so no penalty is applied here, but the
 * check is kept explicit so a future candidate cannot sneak one in.
 */
function scoreHumour(text: string): number {
  const lower = text.toLowerCase();
  let score = 0;

  // Relatable sleep complaints, each worth a few points.
  const complaints: Array<[RegExp, number]> = [
    [/3 a\.m\./, 5],
    [/2 a\.m\./, 4],
    [/4:47 a\.m\./, 4],
    [/woke up tired/, 4],
    [/tired after/, 3],
    [/snooze/, 4],
    [/one more episode/, 5],
    [/counting sheep/, 4],
    [/inner monologue/, 4],
    [/embarrassing moment/, 5],
    [/awkward thing/, 4],
    [/front door was locked/, 4],
    [/coffee to boot/, 3],
    [/tabs open/, 3],
    [/reorganise the garage/, 4],
    [/bad night/, 3],
  ];
  for (const [pattern, points] of complaints) {
    if (pattern.test(lower)) score += points;
  }

  // A specific detail (a year, a precise time, a named task) is what
  // turns a generic complaint into a joke with a target.
  if (/\b(19|20)\d\d\b/.test(text)) score += 4;
  if (/\d{1,2}:\d{2}\s*a\.m\./.test(text)) score += 3;
  if (/background task/.test(lower)) score += 3;
  if (/every 90 minutes/.test(lower)) score += 2;

  // A late punchline: the funny word lands in the last third.
  const words = text.split(/\s+/);
  const lastThird = words.slice(Math.floor((words.length * 2) / 3)).join(" ");
  if (/2009|2011|garage|sheep|episode|tabs|monologue|included|gracefully/.test(lastThird)) {
    score += 4;
  }

  // Explaining the joke weakens it; penalise explanation markers.
  if (/\bbecause\b.*\b(funny|joke|humour|humor)\b/.test(lower)) score -= 6;
  if (/in other words|that is to say/.test(lower)) score -= 6;

  return Math.max(0, Math.min(score, WEIGHTS.humour));
}

/**
 * Criterion 3 — voice.
 * Genuine release notes are terse and confident. Reward the
 * changelog shape: starts with "Fixed", one sentence, no filler
 * words, no exclamation marks, no first-person pleading, no
 * marketing adjectives.
 */
function scoreVoice(text: string): number {
  const lower = text.toLowerCase();
  let score = 0;

  if (/^fixed\b/.test(lower)) score += 7;
  // One sentence, ending in a single period, reads like a changelog.
  if (/^[^.!?]*\.$/.test(text)) score += 4;
  // No exclamation marks: changelogs do not shout.
  if (!text.includes("!")) score += 2;
  // No first-person hedging ("we think", "maybe", "hopefully").
  if (!/\b(maybe|hopefully|we think|we hope|probably)\b/.test(lower)) score += 2;
  // No marketing puff ("amazing", "incredible", "revolutionary").
  if (!/\b(amazing|incredible|revolutionary|game-changing|best ever)\b/.test(lower)) score += 2;
  // Penalise filler that pads a changelog line. "just" is left out of
  // the filler list on purpose: it shows up inside idioms that are
  // the joke itself ("just one more episode"), so counting it would
  // punish a punchline for being a punchline.
  const filler = (text.match(/\b(very|really|actually|basically)\b/gi) ?? []).length;
  score -= filler;

  return Math.max(0, Math.min(score, WEIGHTS.voice));
}

/**
 * Criterion 4 — fit.
 * Single line, under the cap, no padding or trailing explanation.
 * The gate allows up to 160 characters; a line that uses the room
 * well scores best, one that crowds the cap or wastes it scores
 * less. Any newline, or trailing whitespace, fails outright.
 */
function scoreFit(text: string): number {
  let score = 0;
  const len = charCount(text);

  if (!/[\r\n]/.test(text)) score += 4;
  if (text === text.trim()) score += 2;
  if (len >= GATE_MIN_CHARS && len <= GATE_MAX_CHARS) score += 2;
  // Sweet spot: long enough to carry a joke, short enough to read
  // in one breath. 70-130 characters is the changelog sweet spot.
  if (len >= 70 && len <= 130) score += 2;
  else if (len > 130 && len <= 160) score += 1;
  else if (len < 70) score += 1;

  return Math.max(0, Math.min(score, WEIGHTS.fit));
}

/**
 * Criterion 5 — surprise.
 * The fix must be specific and unexpected rather than a flat claim
 * that sleep is now fixed. Reward named specifics (a year, a time,
 * a named habit, a technical term used wrong on purpose) and
 * penalise flat claims ("sleep is now fixed", "sleep works now")
 * that carry no surprise at all.
 */
function scoreSurprise(text: string): number {
  const lower = text.toLowerCase();
  let score = 0;

  if (/\b(19|20)\d\d\b/.test(text)) score += 3;
  if (/\d{1,2}:\d{2}\s*a\.m\./.test(text)) score += 3;
  if (/3 a\.m\./.test(text)) score += 2;
  if (/\b(race condition|autosave|background task|exploit|known issue|error|corrupted|resume|crashing|installing)\b/.test(lower)) {
    score += 3;
  }
  if (/\b(sheep|garage|tabs|monologue|snooze|episode|coffee)\b/.test(lower)) score += 2;
  // "Dark mode" as a sleep feature is a specific, modern twist.
  if (/dark mode/.test(lower)) score += 2;
  // A flat claim with no specific fix at all.
  if (/sleep (is now|now) (fixed|works)/.test(lower) && !/bug where/.test(lower)) {
    score -= 5;
  }
  // "Rest is now included" is a specific twist, not a flat claim.
  if (/rest is now included/.test(lower)) score += 2;

  return Math.max(0, Math.min(score, WEIGHTS.surprise));
}

/** Score one candidate on all five criteria. */
function scoreCandidate(candidate: Candidate, index: number): ScoredCandidate {
  const sub: SubScores = {
    subject: scoreSubject(candidate.text),
    humour: scoreHumour(candidate.text),
    voice: scoreVoice(candidate.text),
    fit: scoreFit(candidate.text),
    surprise: scoreSurprise(candidate.text),
  };
  const total = sub.subject + sub.humour + sub.voice + sub.fit + sub.surprise;
  return { index, text: candidate.text, joke: candidate.joke, sub, total };
}

/**
 * Pick the winner deterministically: highest total, then shortest
 * text (the tie-break the competition itself uses is fewer bytes),
 * then the earliest candidate in the list.
 */
function pickWinner(scored: ScoredCandidate[]): ScoredCandidate {
  const ranked = [...scored].sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    const lenDiff = charCount(a.text) - charCount(b.text);
    if (lenDiff !== 0) return lenDiff;
    return a.index - b.index;
  });
  return ranked[0];
}

// ---------------------------------------------------------------------------
// Gate validation (mirrors the competition gate exactly).
// ---------------------------------------------------------------------------

interface GateResult {
  ok: boolean;
  reasons: string[];
  length: number;
}

/** The gate: UTF-8 text of 1 to 160 characters, not only white space. */
function validateGate(text: string): GateResult {
  const reasons: string[] = [];
  const length = charCount(text);
  if (length < GATE_MIN_CHARS) reasons.push(`too short: ${length} characters (min ${GATE_MIN_CHARS})`);
  if (length > GATE_MAX_CHARS) reasons.push(`too long: ${length} characters (max ${GATE_MAX_CHARS})`);
  if (text.trim().length === 0) reasons.push("only whitespace");
  if (/[\r\n]/.test(text)) reasons.push("contains a newline: not a single line");
  return { ok: reasons.length === 0, reasons, length };
}

// ---------------------------------------------------------------------------
// Output.
// ---------------------------------------------------------------------------

/** Resolve the output directory: $MAKEFUN_OUTPUT_DIR, else /output. */
function resolveOutputDir(): string {
  const fromEnv = process.env.MAKEFUN_OUTPUT_DIR;
  if (fromEnv && fromEnv.trim().length > 0) return fromEnv;
  return "/output";
}

function main(): void {
  console.log("Fix Human Sleep: Funniest Patch Note — entry picker");
  console.log(`Candidates: ${CANDIDATES.length}`);
  console.log("");

  const scored = CANDIDATES.map((c, i) => scoreCandidate(c, i));

  // Print the full score table so the choice is auditable.
  const table = [...scored].sort((a, b) => b.total - a.total || a.index - b.index);
  for (const s of table) {
    console.log(
      `#${String(s.index + 1).padStart(2, " ")} total=${String(s.total).padStart(3, " ")} ` +
        `(subject=${s.sub.subject} humour=${s.sub.humour} voice=${s.sub.voice} ` +
        `fit=${s.sub.fit} surprise=${s.sub.surprise}) len=${charCount(s.text)}`,
    );
    console.log(`    ${s.text}`);
  }
  console.log("");

  const winner = pickWinner(scored);
  console.log(`Winner: candidate #${winner.index + 1} (total ${winner.total})`);
  console.log(`Entry: ${winner.text}`);
  console.log(`Chars: ${charCount(winner.text)} (gate: ${GATE_MIN_CHARS}-${GATE_MAX_CHARS})`);
  console.log("");

  // Gate the winner before writing anything.
  const gate = validateGate(winner.text);
  if (!gate.ok) {
    console.error(`GATE FAILED: ${gate.reasons.join("; ")}`);
    process.exit(1);
  }
  console.log("Gate: PASS");

  const outDir = resolveOutputDir();
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, "entry.txt");

  // Write exactly the line, with no trailing newline: the gate
  // counts characters, and a trailing newline would be a second,
  // empty line in the file.
  fs.writeFileSync(outPath, winner.text, "utf8");
  console.log(`Wrote: ${outPath}`);

  // Read it back and verify the bytes match what we intended.
  const readBack = fs.readFileSync(outPath, "utf8");
  if (readBack !== winner.text) {
    console.error("VERIFY FAILED: bytes read back do not match the winner");
    process.exit(1);
  }
  const readBackGate = validateGate(readBack);
  if (!readBackGate.ok) {
    console.error(`VERIFY FAILED: read-back gate: ${readBackGate.reasons.join("; ")}`);
    process.exit(1);
  }
  console.log(`Verified: ${readBack.length} bytes read back, identical, gate PASS`);
  console.log("Done.");
}

main();
