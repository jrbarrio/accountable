# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong, and when input or a reply from outside, such as Supabase or the database, is empty, huge, the wrong shape or malformed. A value that a model chooses, such as a tool's arguments, is input from outside too: check that each one is validated before it goes into a path, a query or a comparison.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches the spec and plan.md:** the change does what `docs/spec.md`, the area files in `docs/specs/` that it touches and `plan.md` say, with nothing missing and nothing extra. Take each thing the spec says happens when something fails, find the code and the test that carry it out, and try it with each shape of failure: a refusal the code expects, and also an exception it doesn't, such as a route that raises.
- **Described by the spec:** every piece of behavior in the change has a home in its area's file in `docs/specs/`, or in `docs/spec.md` if it belongs to the whole product. Flag any code that the spec doesn't describe, including each setting or environment variable it reads, even one only the tests set, and what other tabs and states see. Flag any spec file the change affects but leaves out of date, and any area file missing from the index in `docs/spec.md`.
- **Matches STANDARDS.md:** the code follows `docs/STANDARDS.md`, the repo's coding guidelines.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.