# XYZ Games integration

Pinned upstream commit and MIT license are recorded in SOURCE.txt and LICENSE.
The adapter loads ig-caption and ig-human into the selected subscription agent,
runs the upstream local humanizer and caption linter, and records the receipt.
This is an adapted skill workflow, not an unrestricted Instagram browser agent.

The owner has already specified the voice: concise English, browser games and
retro/console/PC discoveries, one available title per static branded Reel, one
catalog pick daily plus newly added games. That context replaces questions for
personal reel examples. No invented footage, motion, audio or gameplay tests.
The owner explicitly authorized automatic publication via Buffer, overriding
upstream draft-only instructions. Rendering, edition/demo facts, date, credits,
links, hashtags and quotas stay controlled by existing code. Caption hooks and
one CTA are selected by Claude by default, or Codex when /model chatgpt is set.
Instagram captions point to the existing bio link; X retains the direct URL.
Humanizer changes apply only to generated hooks, never facts or attribution.
Caption FAIL blocks delivery; warnings and human-style scores are recorded for
review. Short factual posts may score REVIEW: this is a local heuristic and
never proof of human authorship or a prediction of reach.
The generic engagement round and changes of format/schedule do not apply.
No external engagement bot, paid API, extra login, or model fallback is enabled.
Prepared campaigns retain their model/text after a switch, restart or retry.
