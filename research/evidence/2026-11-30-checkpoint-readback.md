# Checkpoint readback, desktop rendering, and qualification outcomes

30 November 2026 · Pi Local v0.1.10

## Released desktop behavior

A completed plan stage can declare a manifest with exact hashes. In a visible Android workload, a local script moved the manifest when the next scaffold required an empty output folder. Its relocated bytes matched the saved hash. The next plan update caused 43 later tool refusals and the chat eventually settled in Needs review. Pi now validates completed stage readback before committing the plan update. It keeps the last valid plan, blocks unrelated effects, and accepts an explicit reopen of the affected stage using its existing ID and checkpoint path.

The same scripted provider, real Tk desktop, and pinned Pi RPC reproduced the old behavior and exercised the repaired path. The repair preserved the exact first output and relocated bytes, refused an unrelated write, reopened the stage, reverified the manifest, and completed the second output with one original user message. A control that left the checkpoint unresolved settled in Needs review with no pending effects. The ordinary interruption fixture still carried forward the saved plan, exact tool output, and first-file timestamp. These fixtures used zero native model requests.

A separate timed science workload sent a scalar tool argument to the Tk event queue. Rendering that value as named fields stopped GUI polling while the worker remained active. The desktop now renders non-object arguments in live and historical tool cards and continues polling. Scripted desktop checks exercised a live error result, subsequent status, Stop and the historical view.

## Timed workload observations

These local trials used the pinned 64,000-token profile and the original prompt once per new chat. Each deadline snapshot was sealed before ordinary Stop. Static checks used the original graders and each Android grade used an independently rebuilt APK and a fresh, offline Android API 35 emulator. The release provides aggregate results for these private cases.

| Workload | Allowance | Observed result |
| --- | ---: | --- |
| Science-center package, protected inputs | 110 min | 133/303. The 44 frozen files and all 120 booking records verified. The submitted schedule's array rows failed the object contract. Mapping the positions separately passed 133 feasibility checks. Nine required deliverables were absent. |
| Official-source science visualization | 110 min | 41/58, compared with 19/58 on an earlier installed run. Twelve independently bound original-URL fetches yielded ten exact HTTP 200 responses and two HTTP 403 responses. No distinct corroborating source was discovered. |
| Offline equipment-loan Android app, restored model throughput | 45 min | The precise submitted APK rebuilt to the same unsigned payload and passed seven ordinary invalid controls, three checkouts, relaunch, cancellation and returns. The value 2,147,483,648 crashed the app. Verification notes were absent. |
| Offline equipment-loan Android app, checkpoint repair | 45 min | A checkout succeeded during the run on an earlier APK. The sealed APK rebuilt to the same unsigned payload, handled the overflow value in the accessibility readback, and kept stock after force-stop. Its visible feedback, item picker, loan listing and return path failed. Verification notes were absent. |

All four timed trials missed strict qualification. The Android checkpoint repair was verified on the reproducible fixture. The timed Android run exercised the regular device tools and covered a separate set of interactions.

## Performance controls and limits

A short frozen native request dropped from a historical 32.62 tokens/s to 12.84 tokens/s on a long-lived native process. The same answer and draft acceptance were preserved. Restarting the owned idle service with identical configuration returned 29.84 tokens/s on that short request and 23.32 tokens/s on a request with 59,537 input tokens. The source of the process slowdown is undetermined.

In a controlled eight, seven, eight CPU feed-forward placement sequence, the near-limit request decoded at 23.91, 24.99, and 25.30 tokens/s. All six short and near-limit answers matched and accepted 121 of 122 draft tokens. The repeated eight-block baseline won the comparison and remains the fixed profile. In the protected science task, 127 desktop requests and 31 compactions matched native timing. Its median decode was 24.68 tokens/s and its largest input was 40,968 tokens. None of its 1,887 host samples had CPU and RAM jointly at or above 95%.

The preceding citation audit pair and the staged bounded retrieval measurements remain documented in the prior evidence ledger. The release carries the desktop fixes on the verified model profile and existing defaults. [Prior source-audit evidence](2026-11-30-desktop-follow-up.md)

## Reproduce the two controls

Run the checkpoint reopen fixture once with its default options and once with `--leave-held`. Run the standard desktop and interruption fixtures. The desktop suite renders a string and an array from a tool, verifies the live error reaches the card, and checks that the event queue continues. [Windows setup, fixtures, and checkpoint instructions](../../docs/reproducibility.md)
