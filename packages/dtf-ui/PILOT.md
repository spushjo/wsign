# Built before sign-off

REF-7 says no component is built until the client signs the snapshot. On 2026-12-23 the person directing this work allowed an exception: first for a pilot of Button (CMP-01), then for every component and screen in `SPEC.md`.

- This is not a sign-off, and not a deviation under ACC-3. `reference/SIGNOFF.md` still doesn't exist, and REF-7 is still open.
- If the client signs a different snapshot, run `npm run generate`, then check everything against it again.
