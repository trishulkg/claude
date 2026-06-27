# Project instructions — `react`

These instructions **override** the global `~/.claude/CLAUDE.md` where they conflict.
On any conflict, follow this file.

## Git workflow (overrides global "Worktrees" rule)

- **Do NOT use git worktrees in this repo, and do NOT create a `./w/` directory.**
  The global rule that "all development happens in worktrees under `./w/`" does **not**
  apply here.
- **Work directly in this `react` checkout** on a **feature branch**.
- Branch names use **hyphens, not slashes** (e.g. `ai-carousel-generator`).

## Git safety (still in force, from global)

- ❌ Never commit or merge directly to `main`/`master` — always work on a feature branch.
- ❌ Never `git push --force` / `--force-with-lease`.
- ❌ Never merge PRs autonomously (a human does this via the GitHub UI).
- ✅ Prefer merge commits over rebase.
- ✅ Do not add a `Co-Authored-By` trailer to commit messages.
