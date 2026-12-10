# Rule engine evaluation (2026-12-07)

"High" = the engine is confident the line needs changing. "Check" = needs
evidence or a reviewer's look. Precision and recall below are for High flags;
"any flag" counts a bad line as caught if it got High or Check.

## US corpus (research/us-corpus.json, 116 lines)
83 lines FDA, FTC or SEC called out (18 FDA warning letters 2022-2026, FTC
Gut Check and guidance, 3 SEC complaints), 33 acceptable lines (FDA
structure/function and authorized health-claim examples, plain promo lines).

| Run | Lines | High precision | High recall | Any flag |
|---|---|---|---|---|
| Blind: rules written before the corpus existed | 116 | 91.4% | 38.6% | 44.6% |
| After tuning on the dev half, scored on the test half | 58 | 100% | 59.5% | 69.0% |

Honest caveats:
- The split is fixed by a hash of each id (`scripts/eval.ts --split dev|test`).
  Rules were changed only from dev-half misses and the regulation text.
- The first blind run printed misses from both halves, so the test half was
  seen once. Treat the blind row as the clean number.
- Remaining misses: typos ("blood presure"), roundabout phrasing ("used for
  the moderation of the signs of malignant..."), finance fraud wording.

## Korean corpus (research/kr-corpus.json, 100 lines)
Built from earlier research (not published in this repo): 69 lines regulators flagged (MFDS press
releases and guidance), 31 acceptable lines.

| Run | Lines | High precision | High recall | Any flag |
|---|---|---|---|---|
| Rules written with the corpus in view (fit check, not a test) | 100 | 100% | 84.1% | 100% |

Reproduce: `npm run eval -- us --split test`, `npm run eval -- kr`.
