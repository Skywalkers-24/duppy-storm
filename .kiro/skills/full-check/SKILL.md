---
name: full-check
description: Run every Duppy Storm check in Docker (oxlint with jsx-a11y, Vitest unit and fast-check property tests, tsc and the production build, Playwright with axe-core) and report pass or fail with numbers. Use before a commit, after a big change, or when asked to "run everything" or "check the build".
---

# Full check

Everything runs in Docker. Put `/Applications/Docker.app/Contents/Resources/bin` on `PATH`; if `docker info` fails, run `open -a Docker` and wait. Never run node, npm, npx or python on the host.

Run in this order and stop at the first failure:

1. `make lint`: oxlint, including the jsx-a11y rules. Expect `0 warnings and 0 errors`.
2. `make test`: unit and property tests. Report files and tests passed. If a property fails, fast-check prints a minimal counterexample: quote it, fix the code (not the property, unless the property is wrong), then keep the counterexample as a plain unit test.
3. `make build`: `tsc` type-checks the app, the Vite config and the `api/` functions, then the PWA build. Report the precache size.
4. `make e2e`: Playwright (Pixel 7 and two desktop sizes) plus axe-core WCAG 2.2 AA audits in four languages. Report passed, failed and flaky. Screenshots land in `e2e-artifacts/`; failure screenshots in `e2e-artifacts/results/`. Open a failure screenshot before changing code: several past failures were wrong tests, not wrong code.
5. `sh scripts/hooks/secret-guard.sh < /dev/null`: exit 0 means no secrets.

Finish with one short paragraph: what passed, what failed and why, what you changed. Add one line to the Running log in `docs/KIRO_WRITEUP.md` only if something notable happened (a real bug caught).
