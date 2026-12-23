# Rules

- SPEC.md is the contract with the client. Don't change a threshold, scope item or requirement ID unless the user asks. Cite requirement IDs in commits.
- Don't start component work until `reference/SIGNOFF.md` exists (REF-7).
- After sign-off, never edit `reference/` or re-run `npm run capture`: it replaces the baseline the client signed.
- Match the signed snapshot, not today's dtf.ru. The live site changes with every deploy.
- Copy the site's flaws too, accessibility gaps included. Log those in `docs/A11Y-GAPS.md`; don't fix them.
- When a check fails, fix the component. Don't add masks, loosen the method or write deviations: only the client approver can allow those.
- The site's class names are hashed and change between deploys. Never use them in component code.
- Never commit the test account's login, cookies or browser session.

# Commands

- `/design-sync`: only a person can start it. Ask the studio lead to type it in Claude Code from the repo root.
