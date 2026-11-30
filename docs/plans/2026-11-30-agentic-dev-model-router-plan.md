# agentic-dev model router: implementation plan

Spec: inline below
Class: bounded
Repos and branches: /volumes/repos/vocdoni/skills → feat/agentic-dev-model-router (base b3e0221)

### Spec (inline)

**Problem.** `references/models.md` resolves the four model roles (auditor, strong, standard, fast) to Anthropic
defaults only. The gateway the team uses exposes about 60 models from several providers (Claude, GPT, GLM, Gemini,
a local Qwen), but the skill has no way to see them, no knowledge of their strengths, and no rule for what to do
when a model is slow, down or removed. The owner wants the skill to adapt to the models available at the time of a
delivery and to spread work over more providers, without changing how the lifecycle, audits and reviews work.

**Goals.**
- G1. A `model-router` subagent shipped by the plugin resolves the four roles once per delivery (phase 1) and again
  on demand (a dispatch fails, a model is slow or gone, the owner asks), from a live inventory plus a curated catalog.
- G2. A `scripts/model-inventory.sh` script prints what is dispatchable right now: gateway models (live, else the
  cache, else only the four aliases), what each alias resolves to, and the loaded agent files with their `model:`.
- G3. A `references/model-catalog.md` records model families by provider with the tier each may fill, traits
  (context, latency, cost band, tool-use reliability), how versions order inside a family, and the evidence.
  Seeded with the owner's tiers: Fable and GPT Astra as auditor-tier (review, feedback, and implementation only of
  cryptography or core algorithms); Opus as strong (plans, complex implementation); Sonnet, Haiku, the GLM family
  and Qwen as standard or fast workers for planned or mechanical tasks.
- G4. Resilience: every role on the `Models:` line carries a fallback; a failed, timed-out or missing model is
  re-routed and logged without stopping the delivery; an unknown model ID is never used silently.
- G5. Dispatch rules cover agent-file targets: a target that is a custom agent is called with no `model`
  parameter, because a caller alias overrides the file's model.
- G6. Spreading work across providers is a tie-breaker between candidates of equal tier, never a reason to drop a tier.
- G7. The lifecycle, phases, audits, review discipline and ledger stay as they are; only role resolution changes.

**Non-goals.** Per-task routing by an LLM (dispatch.md already maps task → role). Generating or rewriting agent
files (a later `sync-agents` step). Changing the SessionStart hook. Benchmarking models.

**Verified facts the design rests on (2026-11-30, this environment).**
- The Agent tool's `model` parameter is a hard enum: `sonnet|opus|haiku|fable`. Any full model ID is rejected.
- Agent definition files (`~/.claude/agents/*.md`, `<repo>/.claude/agents/*.md`, plugin `agents/*.md`) accept any
  gateway model ID in `model:`. Plugin agents are named `<plugin>:<agent>`.
- A caller-passed `model` alias overrides the agent file's `model:`.
- Agent files added during a session were not picked up in this environment; targets must exist at session start.
- `GET $ANTHROPIC_BASE_URL/v1/models?limit=1000` (headers `Authorization: Bearer`, `x-api-key`,
  `anthropic-version`) returns `{"data":[{"id","display_name","created_at"}]}`; no capability data. Claude Code
  caches it at `~/.claude/cache/gateway-models.json` as `{"baseUrl","fetchedAt","models":[{"id","display_name"}]}`
  when `CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY=1`.
- Aliases resolve through `ANTHROPIC_DEFAULT_{FABLE,OPUS,SONNET,HAIKU}_MODEL`; today `fable` → Fable 5.1 while
  Fable 5.2 is on the gateway, so an alias can lag the gateway.
- Observed latency: a one-line reply took ~170 s on `glm-worker` (GLM 5.3 via gateway) vs ~6 s on Haiku.

**Acceptance criteria.**
- A1. `bash scripts/model-inventory.sh` exits 0 and prints a useful inventory in all three situations: gateway
  reachable, gateway unreachable but cache present, no gateway configured (aliases only). Network wait ≤ 5 s.
  Plain bash 3.2 + POSIX tools (sed, grep, awk, curl), no jq, no node, like the existing hook script.
- A2. `test/model-inventory.test.js` (node:test, temp HOME, no network) covers the three situations and the agent
  scan, and `npm test` from the repo root is green.
- A3. `plugins/agentic-dev/agents/model-router.md` exists: read-only tools, a frontmatter `model` alias, and a body
  that takes the inventory, the catalog and the delivery context and returns one `Models:` line in the documented
  format plus one reason and one fallback per role.
- A4. `references/models.md`, `references/dispatch.md`, `references/ledger.md`, `scripts/init-workspace.sh` and
  `SKILL.md` describe the same `Models:` line format, the router procedure, the re-route rule and the
  no-`model`-for-agent-targets rule, each once, cross-linked rather than repeated.
- A5. Plugin version bumped to 0.4.0 in `plugins/agentic-dev/.claude-plugin/plugin.json` and
  `.claude-plugin/marketplace.json`; `README.md` agentic-dev section mentions the router; a changeset exists.
- A6. `npm run lint -- --offline`, `node .github/scripts/check-release.mjs` and `npm test` pass; existing hook tests
  unchanged.
- A7. Repo conventions: no emojis, no AI-tell phrasing, lead with the rule, `[[skill]]` cross-links, conventional
  commits with no attribution trailers.

## Global Constraints
(to be completed by the plan drafter)
