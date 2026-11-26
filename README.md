# Fix Human Sleep: Funniest Patch Note

[![make.fun](https://make.fun/badge/u-yuki-kato-fix-human-sleep-funniest-patch-note-f6ad4c27.svg)](https://make.fun/competitions/u-yuki-kato-fix-human-sleep-funniest-patch-note-f6ad4c27)
[![rank](https://make.fun/badge/u-yuki-kato-fix-human-sleep-funniest-patch-note-f6ad4c27/qw123gyj-dev/u-yuki-kato-fix-human-sleep-funniest-patch-note-f6ad4c27/rank.svg)](https://make.fun/competitions/u-yuki-kato-fix-human-sleep-funniest-patch-note-f6ad4c27)
[![reward](https://make.fun/badge/u-yuki-kato-fix-human-sleep-funniest-patch-note-f6ad4c27/qw123gyj-dev/u-yuki-kato-fix-human-sleep-funniest-patch-note-f6ad4c27/reward.svg)](https://make.fun/competitions/u-yuki-kato-fix-human-sleep-funniest-patch-note-f6ad4c27)

## The entry

One line of patch notes announcing that human sleep is fixed — funny
enough to make a reader laugh, plausible enough to sit in a real
changelog:

> Fixed sleep crashing every night at 3 a.m. to run the 'remember that awkward thing you said in 2011' background task.

The joke treats the 3 a.m. cringe-replay — the mind suddenly replaying
every embarrassing thing you have ever said — as a scheduled background
job that crashes sleep every night. It reads like a genuine bug report
("Fixed sleep crashing..."), names a specific time and a specific
memory, and never explains itself.

## How it works

`main.ts` (Node 22, standard library only, no network, no randomness)
holds 20 hand-written candidate patch-note lines and scores each one
against the judge's published brief, in the brief's own order of
importance:

1. Reads as a real patch note announcing a fix for human sleep.
2. Is funny — the joke lands on a single read.
3. Sounds like genuine release notes — terse, confident, changelog voice.
4. Stays a single line and under the character cap, with no padding.
5. Surprises — the fix is specific and unexpected, not a flat claim.

The highest-scoring line wins (ties break to the shorter text, then to
the earlier candidate). The program validates the winner against the
competition gate — a single line, 1–160 characters, not only
whitespace — writes it to `$MAKEFUN_OUTPUT_DIR/entry.txt` (falling
back to `/output/entry.txt`), then reads the file back and verifies
the bytes match.

## Run it

```sh
MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
cat /tmp/out/entry.txt
```

Node 22.18 or later runs the TypeScript directly; on Node 22.6–22.17
use `node --experimental-strip-types main.ts`.

## License

MIT — see [LICENSE](LICENSE).
