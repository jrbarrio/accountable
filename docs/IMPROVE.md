# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. Note all three in `docs/STATUS.md`, where later changes can read them, even when one is empty.
2. A mistake has happened twice if it is also in an earlier review in `docs/STATUS.md` or an earlier change's `corrections.md`. For each one, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. If a rule for it is already there, reword that rule so it would have caught this case.
3. Remove anything out of date. Read the top of `docs/STATUS.md` and its "Still open" list, and keep the past reviews, which step 2 reads.
4. Improve this file, so that the next round makes a better change. Keep this as the last step.
