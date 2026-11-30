# November 30 desktop follow-up

The published changes cover composer layout, first-plan review, the optional Chrome adapter and bounded retry guidance. The larger task measurements below come from separately staged or installed desktop runs. They describe results on one workstation with 63.8 GiB of system RAM, an Intel Core i7-12700K and an RTX 5060 Ti 16 GB. The package's released model and profile remain as described in the [setup and reproduction guide](../../docs/reproducibility.md).

## Desktop

Pi now reserves a full-width status row and keeps its height during progress animation. The installed layout retake returned the exact requested heading, table and final marker from a native chat in 59 seconds. A separate 11m 48s chat exercised scrolling away from new turns, jumping to the latest output, Markdown, tool errors and the live and last speed labels. It rendered the answer but added a prefix to the exact final marker and left an intermediate draft. These are distinct display and task outcomes.

The normal launcher can pass an origin and positive window ID to its optional Chrome adapter. The window scope is kept in the Chrome server registration. In one live signed-in check, Pi observed the requested control but added an unrequested checkpoint and verifier to the plan and wrote three scratch files. The retake accepted one draft, read the enabled control once, returned the exact expected line and kept the workspace empty. It took 177.214 seconds versus 308.315 seconds on the first run. In a separate local desktop action, Pi used fresh control readback, corrected an append, saved the exact 41 bytes and verified an unchanged control file. Production OAuth still needs an authorized account consent and authenticated read.

Initial review preserves declared checkpoint and verifier paths. The new reviewer filters additional paths to those explicitly named in the user request. In the caller's workspace, a read-only step can use its recorded tool result. The retry guard binds an output-cap refusal to the same call ID and tool name before suggesting smaller writes. In two long installed trials, Pi recovered from refused oversized write requests through smaller writes. Both tasks still missed their full acceptance gates. The nested read guard preserves successful result text so a caller can continue parsing it while repeated calls remain bounded.

## Context and runtime measurements

| Same 14-input citation audit | Staged warm | Staged fresh cold | Staged bounded retrieval |
| --- | ---: | ---: | ---: |
| Full task seconds | 956.08 | 2,117.66 | 1,935.97 |
| Native prefill seconds | 408.81 | 1,550.08 | 1,068.30 |
| First input tokens | 56,421 | 56,425 | 7,317 |
| GUI model requests | 17 | 16 | 25 |
| Median decode at 58,500+ input | 20.06 | 19.77 | No requests |
| Delivered report words | 346 | 351 | 333 |
| Six factual topics and citations | Pass | Pass | Pass |

The three visible runs used the same original prompt and frozen files, source checkout, dense Qwen 27B IQ4_XS, matching vision projector, one optimized 64,000-token slot and a Windows CUDA build of llama.cpp b12541. The warm and cold arms held launcher, tool routes, chronology and citation checks constant apart from initial warmup. The first main request reused 55,912 of 56,421 tokens in the warm arm and zero in the cold arm. Warm prefill includes 130.41 seconds of warmup. The first stopped cold attempt is a separate failure. All three settled naturally and passed source coverage and chronology. The same 10,559-byte recovery verifier was read in full.

The bounded candidate kept warmup off and reduced eight marked, byte-matched inline snapshots to 20 ranked ranges totaling 214 exact lines. The original user message in storage stayed byte-identical. Full workspace reads remained available. The candidate spent more decode time and less prefill, and elapsed time fell 8.6% relative to the cold control. The staged candidate needs a held-out repository workload.

At 61,972 input tokens, the two-draft, four-draft and two-draft native runs decoded at 20.85, 21.74 and 22.09 tokens/s. Both controls produced the same 619-token answer and the four-draft run produced 622 tokens with a changed answer. All three had an unrelated factual limitation in this replay. The established two-draft profile stays in use. The sustained near-64k 40 tokens/s and joint 95% utilization targets remain open.

## Long-running and matched tasks

The protected second work block resumed the original prompt, retained the earlier transcript and sealed files, and recorded another checkpoint after a real hold. The verified lower bound across the first two blocks was 41m 55.77s of productive work. The second block independently missed some validation requirements. The three-block, 48-hour and two-productive-hour qualification remains open.

In the strict archive comparison, Pi previously finished naturally in 41m 50.487s with all 32 sources. A matched Hermes baseline finished in 19m 45.575s and delivered 31 of 32. The earlier original-profile Meridian arms and the completed OpenCode arm all passed 49 of 49 mechanical checks but missed detailed evidence coverage. Wall times were 6m 42.459s for Pi, 8m 39.205s for OpenCode and 11m 22.511s for Hermes.

Fresh default desktop trials of the science tasks reached 85.81% and 32.76% by their respective 110-minute cutoffs. The first preserved 44 inputs and passed all booking checks but lacked required documents and runtime controls. The second preserved 21 inputs, produced invalid evidence and calculation outputs and made no required live source call. Field Kit's incremental Android tool produced the first full APK in 20m 39s. Pi repaired an initial launch crash. The exact APK at the 45-minute cutoff rebuilt reproducibly and passed independent tests for seven invalid inputs, checkout, persistence, returns and navigation on Android API 35. It lacked the requested verification notes by the deadline and failed the full timed acceptance.

## Listening and media

Two new visible Pi chats used the same prompt once each, neutral file names, an independent frozen grade and no archive lookup. The meetings case used two [AMI](https://groups.inf.ed.ac.uk/ami/corpus/) clips new to a Pi chat and a [NOTSOFAR-1](https://github.com/microsoft/NOTSOFAR1-Challenge) missing-word replay. The clean clip had 12.5% ordered word error. The overlapping clip had 35.5% word recall and 57.9% precision and the report left overlap unresolved. The replay again missed a required word. The corrected grade masked unknown words only after binding their timed raw result to the delivered transcript. All three source rates and PCM measurements matched.

The stereo case was a new arrangement of existing [LibriSpeech](https://www.openslr.org/12) and [ESC-50](https://github.com/karolpiczak/ESC-50) recordings and an exact digital-silence control. Both speech channels passed ordered word error at 20% and 0%. Pi reported distinct overlapping speech estimates, separate clock and rain candidates, and no words or sounds on digital silence. One right-channel estimate ran 415 ms past the known speech bound, and the report omitted rain mixed under speech. Both trial reports described classifier labels as candidates. Meetings and stereo took 35m 22s and 23m 23s, with median native decode of 23.39 and 23.14 tokens/s.

An isolated visual and waveform method detected three blinded timing shifts on one segment of a private 30-second animation cut. That measures timing for that segment. Continuous audiovisual perception and the follow-up production trial remain unqualified. The next image-conditioned motion shot passed file validation but stayed below its required free physical RAM at admission, so the model did not render it.
