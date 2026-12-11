# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. Note all three in `docs/STATUS.md`, where later changes can read them, in one section named "Review findings (date)" like the earlier ones. Say "none" for one that is empty, and "unknown" for one the commits and notes don't record. Don't guess.
2. A mistake has happened twice if it is also in an earlier review in `docs/STATUS.md` or an earlier change's `corrections.md`. Match them by cause, not by wording. Name each earlier entry in the new section, so the person can check the match. For each one, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. If none can, say why in the new section. When you add a check, run `npm run check` before step 3. If a rule for it is already there, reword that rule so it would have caught this case.
3. Remove anything out of date. Read the top of `docs/STATUS.md` and its "Still open" list, and keep the past reviews, which step 2 reads. Make the test counts and coverage at the top match the last `npm run check`, and compare "Left for you" and "Still open" with what the code and the live project show now.
4. Improve this file, so that the next round makes a better change. Keep this as the last step.
