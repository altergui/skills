---
"@vocdoni/skills": minor
---

agentic-dev 0.4.0 adds a `model-router` agent that resolves the four model roles (auditor, strong, standard, fast) from the models and agents available when a delivery starts, with a reason and a fallback for each, and re-routes a role when its model fails, times out or returns empty reports. `scripts/model-inventory.sh` lists gateway models, what each alias resolves to and the installed agent files, and `references/model-catalog.md` records which model families may fill which role. An npx install gets the skill, the script and the catalog; the agent is Claude Code plugin-only.
