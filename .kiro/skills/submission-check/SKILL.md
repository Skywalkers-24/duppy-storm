---
name: submission-check
description: Audit the Duppy Storm repo against the Kiroween 2026 submission rules before submitting on Devpost (public repo, MIT license, .kiro at root and not ignored, no secrets, working Pages build, write-up with no TODO left, video and post rules). Use when asked if the project is ready to submit.
---

# Kiroween 2026 submission audit

Read `.kiro/steering/kiroween-submission.md` first; it holds the rules and dates. Then check each item and answer with a table: item, pass or fail, evidence (a command output or a file line).

1. **`.kiro/` is committed and not ignored**: `git ls-files .kiro | wc -l` is above 0 and `git check-ignore .kiro/steering/product.md` prints nothing.
2. **License**: `LICENSE` is MIT and at the root.
3. **No secrets**: `sh scripts/hooks/secret-guard.sh < /dev/null` exits 0, and `git log -p | grep -E "sk-[A-Za-z0-9]{20,}"` finds nothing.
4. **Checks pass**: run the `full-check` skill.
5. **Pages build works under the sub-path**: in Docker, `BASE_PATH=/duppy-storm/ npm run build`, then confirm `dist/index.html` references `/duppy-storm/` for scripts, icons and the preloaded image.
6. **Write-up**: `grep -n "TODO" docs/KIRO_WRITEUP.md` prints nothing. Every Kiro feature it claims exists in `.kiro/` (count specs, steering files, hooks, agents, skills and MCP servers, and compare).
7. **README**: the run instructions work for a stranger (`make image && make dev`), the features match the app (three games), and the test counts match the last run.
8. **Things only a person can do** (list them, never fake them): repo public with MIT shown in About; app URL opens on a phone and in a private window; video under 3:00, public on YouTube, shows a phone; blog post published and says it is for Kiroween 2026; social post starts with `#KiroweenHackathon26` and is written by the author; Devpost category set to Costume Contest.

Never claim an item passes without evidence. Never push or change repo visibility.
