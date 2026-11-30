# Vocdoni Skills

Curated [Agent Skills][skills-docs] from [Vocdoni][vocdoni], packaged as a **Claude Code plugin marketplace** and also installable via `npx` for any client that reads a skills directory (Cursor, Cline, Zed, …) or via the **Claude API**.

```sh
# Claude Code — add the marketplace, then install what you want
claude plugin marketplace add vocdoni/skills

# Building on Vocdoni? These are for you:
claude plugin install vocdoni-sdk@vocdoni
claude plugin install davinci-sdk@vocdoni
claude plugin install vocdoni-integrator-sdk@vocdoni

# Internal tooling we use at Vocdoni:
claude plugin install vocdoni-go@vocdoni
claude plugin install vocdoni-internal-oauth@vocdoni
claude plugin install vocdoni-ui-style@vocdoni
claude plugin install agentic-dev@vocdoni
claude plugin install vocdoni-comments@vocdoni
claude plugin install vocdoni-contributing@vocdoni
claude plugin install pi-subagent@vocdoni   # MCP server + agents — needs Pi (see its README)

# Or grab everything in one shot (skill plugins only; pi-subagent is Claude Code-only)
npx @vocdoni/skills install

# Later, to upgrade (see "Upgrade" below)
claude plugin marketplace update vocdoni
claude plugin update agentic-dev@vocdoni   # repeat per installed plugin
```

---

## Skills for integrators

SDK references for anyone building voting on Vocdoni — clients, partners, and third-party developers.

### 🗳️ `vocdoni-sdk` — Vocdoni voting SDK

| Skill                      | What it covers                                                                                          |
| -------------------------- | ------------------------------------------------------------------------------------------------------- |
| `vocdoni-sdk`              | Exhaustive [`@vocdoni/sdk`][sdk] reference — client, accounts, census, all election variants, anonymous (ZK), CSP, Census3 — plus runnable recipes. |
| `vocdoni-ballot-protocol`  | The on-chain data model the SDK serialises into: ballot encoding, results matrix, parameter semantics. |

### 🔐 `davinci-sdk` — Vocdoni Davinci (zk voting) SDK

| Skill         | What it covers                                                                                          |
| ------------- | ------------------------------------------------------------------------------------------------------- |
| `davinci-sdk` | The [`@vocdoni/davinci-sdk`][davinci-sdk] facade — create a process, cast encrypted (ElGamal + zk-SNARK) votes, every census type (Merkle/dynamic/CSP/on-chain), ballot-mode configuration, lifecycle, and results — plus protocol grounding and runnable recipes. |

### 🧩 `vocdoni-integrator-sdk` — Vocdoni Integrator SDK

| Skill            | What it covers                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------------- |
| `vocdoni-integrator-sdk` | The [Integrator SDK][integrator-sdk] packages — `@vocdoni/api-client`, `@vocdoni/api-voting`, `@vocdoni/react-providers`, `@vocdoni/react-components`: CSP auth flow, vote relay, ballot building, and React integration, with runnable recipes. |

This is a **remote plugin**: the skill lives in the [vocdoni-integrator-sdk repo][integrator-sdk] and is cloned (or pulled) on demand by the npx CLI — pass `--offline` to skip fetching and use the cached clone.

Building the voting UI itself? [`vocdoni-ui-style`](#-vocdoni-ui-style--vocdoni-look-and-feel) (listed under the team skills) carries the product look of the Vocdoni app, including the white-label accent for an organization's own color.

---

## Skills for the Vocdoni team

Tooling we use internally for our own development workflow. Nothing stops you from installing these, but they target how *we* work rather than the Vocdoni platform.

### 🐹 `vocdoni-go` — Go engineering

| Skill                | What it covers                                                            |
| -------------------- | ------------------------------------------------------------------------- |
| `go-best-practices`  | Rob Pike's *Go Proverbs* — idiomatic & architectural defaults.            |
| `go-code-quality`    | Production checklist: domain types, error contracts, context, goroutines. |
| `go-modern`          | Version-aware modern Go syntax. Reads `go.mod` to pick the right target.  |

### 🔑 `vocdoni-internal-oauth` — staff sign-in for internal tools

| Skill                    | What it covers |
| ------------------------ | -------------- |
| `vocdoni-internal-oauth` | Add Google sign-in for `@vocdoni.org` accounts to an existing internal web tool through the central OpenID Connect provider at `oauth.vocdoni.org`: register the tool as a client in [vocdoni/oauth][oauth], wire the Go kit (`vocauth`) or the Node/TypeScript kit (`@vocdoni/oauth`, Express and Fetch-API frameworks), use any OIDC library or oauth2-proxy for other stacks, develop locally against the dev provider, migrate away from a shared password, rotate cookie keys and troubleshoot. |

### 🎨 `vocdoni-ui-style` — Vocdoni look and feel

| Skill              | What it covers |
| ------------------ | -------------- |
| `vocdoni-ui-style` | Build UIs that look and behave like Vocdoni's products, in its two visual modes: **editorial** (vocdoni.io: cream surfaces, warm ink, Fraunces serif headings, green accent, yellow eyebrow dot) for marketing, landing and docs pages, and **product** (vocdoni-app: white, Inter at light weights, monochrome or white-label accent) for dashboards, voting pages and admin tools. Ships tokens for Tailwind v4 + shadcn/ui, Chakra UI v3 and plain CSS, React components, logo files, reference screenshots, runnable HTML examples (landing, voting flow, dashboard, sign-in, vote builder, transactional email), worked React recipes, step-by-step UX flows for voting, vote building and onboarding, specs for docs sites and result PDFs, copy rules, and a brand style checker (`scripts/check-style.mjs`). |

### 🧭 `agentic-dev` — subagent-driven development with independent audits

| Skill                  | What it covers |
| ---------------------- | -------------- |
| `subagent-driven-development` | How the main session runs any multi-step change that will be merged: size the work (spike / bounded / architectural), write and audit a spec, have a plan drafted and pre-flight audited, dispatch one subagent per task with a strict prompt contract, review every diff, run a whole-branch gate audit, then merge and release only on the owner's OK. An auditor model, the strongest one available, is the independent auditor and consultant; a ledger in `.delivery/` survives context compaction. The skill names model roles rather than models: `references/models.md` maps them to today's defaults, moves to newer versions as they ship, and picks a model with similar strengths when a default is unavailable. Ships audit and dispatch prompts, spec and plan templates, and `init-workspace.sh` / `task-brief.sh`. |

The plugin also installs a **SessionStart hook** so the model loads the skill on its own for feature, refactor, protocol, migration, multi-repo, deploy and benchmark work, and resumes any unfinished `.delivery/` ledger in the current repo. The hook is Claude Code-only; an npx install gets the skill, which still triggers from its description.

A **`model-router` agent** resolves the skill's four model roles from what can be dispatched right now (gateway models, alias targets and agent files, listed by `scripts/model-inventory.sh`), classifies each model with `references/model-catalog.md`, and gives every role a fallback. The router is a Claude Code plugin agent; an npx install gets the skill, the scripts and the catalog but not the agent, and resolves the roles by hand.

### 💬 `vocdoni-comments` — code comments

| Skill      | What it covers |
| ---------- | -------------- |
| `comments` | How to write code comments (doc, inline, JSDoc): 1-3 lines per block that say the why or a constraint the code can't show, without restating code, narrating history or repeating documented flows, and with claims that match the code. `trim.md` shortens existing comments, either the blocks a branch added (`/comments trim`) or every long block in a project or folder (`/comments trim project [path]`; a plugin install namespaces them as `/vocdoni-comments:comments trim`), keeping anything only the comment said and reporting where each dropped piece lives. |

The plugin also installs **SessionStart and SubagentStart hooks** that inject the `comments` body into every Claude Code session and into each subagent it starts, except read-only ones (`Explore`, `Plan`, `claude-code-guide`, `statusline-setup`) and forks, which already carry the session's copy. Subagents do not receive a session's SessionStart context, so without the second hook a delegated worker never sees the rules. The rules hold when comments are written as one step of a coding task and the skill's description never matches. The hook reads `skills/comments/SKILL.md` directly, so the skill is the only place to edit. `trim.md` still loads with the skill. The hook is Claude Code-only; an npx install gets the skill, which still triggers from its description.

### 📝 `vocdoni-contributing` — what the agent posts on the git host

| Skill          | What it covers |
| -------------- | -------------- |
| `contributing` | The rules for everything the agent writes on GitHub or GitLab: an opening line naming the model and the user it acts for, no `Co-authored-by` trailer, every PR linked to an issue (found, or opened before the PR), an epic's PRs stacked on each other with `gh stack` and merged in one go, length limits and structure for PR/MR descriptions and issues, findings of about three sentences in reviews (nits marked "Nit:"), review threads it addresses answered and resolved, and reviews posted as reviews marked "Approve" or "Request changes". |

The plugin also installs **SessionStart and SubagentStart hooks** that inject the same `contributing` body into every Claude Code session and into each subagent it starts, except read-only ones (`Explore`, `Plan`, `claude-code-guide`, `statusline-setup`) and forks, which already carry the session's copy. A subagent is told to leave the tracking issue and the PR to the session that delegated to it. Subagents do not receive a session's SessionStart context, so without the second hook a delegated worker never sees the rules. The rules hold even when a PR is one step of a larger task and the skill's description never matches. The hook reads `skills/contributing/SKILL.md` directly, so the skill is the only place to edit. The hook is Claude Code-only; an npx install gets the skill, which still triggers from its description.

The plugin declares `vocdoni-comments` as a dependency: installing `vocdoni-contributing` in Claude Code also installs and enables `vocdoni-comments` at the same scope, and `vocdoni-comments` cannot be disabled while `vocdoni-contributing` is enabled. Updating from a version before 0.5.0 installs it too (Claude Code 2.1.319 or later), but does not re-enable a `vocdoni-comments` you had disabled: `vocdoni-contributing` then fails to load until you run `claude plugin enable vocdoni-comments@vocdoni`, or `claude plugin install vocdoni-comments@vocdoni` if the update could not fetch it. An npx install does not follow dependencies.

### 🤖 `pi-subagent` — delegate to Pi subagents

Delegate work to **named [Pi][pi] subagents** — reusable personas, each with its own model and tools (including MCP tools) — and to bounded one-off coding tasks. Unlike the skill plugins above, this one bundles a local **MCP server** that launches Pi (`pi --mode rpc`), isolates code edits in a detached **git worktree**, and hands back a summary plus a diff to review. Changes are never applied automatically.

From Claude: *"use pi-agent **web-scout** to research Vocdoni"* → a sourced summary produced by Pi.

| Provides | What it is |
| -------------------------------------------------- | ------------------------------------------------------------------------ |
| `pi_run_agent`, `pi_list_agents`                   | Run / list named `.md` subagents (persona + model + tools, incl. MCP).   |
| `pi_run_task`, `pi_get_status`, `pi_get_result`, … | Bounded coding tasks with worktree isolation and reviewable diffs.       |

Requires [Pi][pi] (and, for MCP-backed agents, the [`pi-mcp-adapter`](https://github.com/nicobailon/pi-mcp-adapter)). **See the [`pi-subagent` README](./plugins/claude-pi-subagent/plugins/pi-subagent/README.md)** for setup, creating and configuring subagents, real examples, and the full tool reference.

More plugins (`vocdoni-typescript`, `vocdoni-solidity`, …) will land under `plugins/` over time.

---

## Install

### Claude Code

```sh
# Add this repo as a marketplace
claude plugin marketplace add vocdoni/skills

# Install all current plugins
claude plugin install vocdoni-sdk@vocdoni
claude plugin install davinci-sdk@vocdoni
claude plugin install vocdoni-integrator-sdk@vocdoni
claude plugin install vocdoni-go@vocdoni
claude plugin install vocdoni-internal-oauth@vocdoni
claude plugin install vocdoni-ui-style@vocdoni
claude plugin install agentic-dev@vocdoni
claude plugin install vocdoni-comments@vocdoni
claude plugin install vocdoni-contributing@vocdoni
claude plugin install pi-subagent@vocdoni   # see plugins/claude-pi-subagent/plugins/pi-subagent/README.md
```

Iterating locally? Point the marketplace at a checkout instead:

```sh
claude plugin marketplace add /path/to/skills
```

To have a repo's contributors use the plugins, commit this as the repo's `.claude/settings.json`. Once a contributor trusts the folder, Claude Code registers the marketplace and marks these plugins as enabled, but it does not download them:

```json
{
  "extraKnownMarketplaces": {
    "vocdoni": { "source": { "source": "github", "repo": "vocdoni/skills" } }
  },
  "enabledPlugins": {
    "vocdoni-comments@vocdoni": true,
    "vocdoni-contributing@vocdoni": true
  }
}
```

Each contributor still installs them once per clone:

```sh
claude plugin install vocdoni-comments@vocdoni --scope project
claude plugin install vocdoni-contributing@vocdoni --scope project
```

Use `--scope user` instead to cover every project on the machine. Until a plugin is installed it does not load at session start, so neither its skill nor its hook is there: `/reload-plugins` loads it for the current session only, and the `/plugin` **Errors** tab can list it as enabled but not installed.

### npx (any client that reads a skills directory)

Installs into `~/.claude/skills/` by default (where Claude Code looks at user scope).

```sh
# All plugins at once
npx @vocdoni/skills install

# A whole plugin (short form: 'go' → 'vocdoni-go', 'sdk' → 'vocdoni-sdk')
npx @vocdoni/skills install --plugin go
npx @vocdoni/skills install --plugin sdk
npx @vocdoni/skills install --plugin integrator-sdk   # remote plugin, cloned on demand
npx @vocdoni/skills install --plugin davinci-sdk      # full name (no vocdoni- prefix)
npx @vocdoni/skills install --plugin agentic-dev        # skill only; the SessionStart hook is Claude Code plugin-only
npx @vocdoni/skills install --plugin ui-style           # 'ui-style' → 'vocdoni-ui-style'
npx @vocdoni/skills install --plugin comments           # 'comments' → 'vocdoni-comments'; skill only, the hooks are Claude Code plugin-only
npx @vocdoni/skills install --plugin contributing       # 'contributing' → 'vocdoni-contributing'; skill only, the hooks are Claude Code plugin-only

# A single skill, looked up across plugins
npx @vocdoni/skills install go-modern

# Project-local, as a symlink for live updates while authoring
npx @vocdoni/skills install --plugin sdk --dest ./.claude/skills --symlink
```

Other commands: `list`, `uninstall`, plus `--force`, `--dry-run`. Full help:

```sh
npx @vocdoni/skills --help
```

### Manual / Claude API

Skills are plain directories at `plugins/<plugin>/skills/<skill>/`.

- **Manual**: copy or symlink into `~/.claude/skills/` (user) or `<project>/.claude/skills/` (project), or whatever your client reads.
- **Claude API**: upload `SKILL.md` and its supporting files via the [Skills API][skills-api].

---

## Upgrade

### Claude Code

Third-party marketplaces such as this one do not auto-update by default, so installed plugins stay at the version you installed until you upgrade them:

```sh
# Refresh the marketplace listing
claude plugin marketplace update vocdoni

# Update each plugin you installed
claude plugin update vocdoni-sdk@vocdoni
claude plugin update davinci-sdk@vocdoni
claude plugin update vocdoni-integrator-sdk@vocdoni
claude plugin update vocdoni-go@vocdoni
claude plugin update vocdoni-internal-oauth@vocdoni
claude plugin update vocdoni-ui-style@vocdoni
claude plugin update agentic-dev@vocdoni
claude plugin update vocdoni-comments@vocdoni
claude plugin update vocdoni-contributing@vocdoni
claude plugin update pi-subagent@vocdoni
```

Updates apply to new sessions; in a running session, run `/reload-plugins`. Run `claude plugin list` to see which plugins and versions you have.

From inside a session you can do the same with `/plugin`: on the **Marketplaces** tab, select `vocdoni` and choose **Update marketplace** to update every plugin you installed from it, or **Enable auto-update** to have Claude Code update them in the background at the start of each session.

A plugin only updates when its `version` changes, so an unreleased change on `main` does not reach installed users until the plugin is released (see [Releasing](./CONTRIBUTING.md#releasing)).

#### A skill or hook is not loading

- `claude plugin list` must show the plugin, enabled, at the version in this repo: adding the marketplace installs nothing, and each plugin is installed on its own.
- A plugin enabled only by a repo's `.claude/settings.json` is not downloaded; install it as shown under [Install](#claude-code).
- Type `/` in a session and look for `/vocdoni-comments:comments` and `/vocdoni-contributing:contributing`. The `/plugin` **Errors** tab says why a plugin failed to load.

### npx

Re-run the install against the latest package. `--force` overwrites the skill directories that are already there:

```sh
npx @vocdoni/skills@latest install --force                        # everything
npx @vocdoni/skills@latest install --plugin agentic-dev --force   # one plugin
```

Pin `@latest`, or npx may reuse an older cached copy of the CLI. Remote plugins such as `vocdoni-integrator-sdk` are re-fetched on every run unless you pass `--offline`.

Installed with `--symlink` from a checkout? `git pull` in that checkout is enough; the links already point at the updated files.

### Manual

Copy the skill directories again over the old ones, or `git pull` if you symlinked them.

---

## Layout

```
.
├── .claude-plugin/marketplace.json     # Marketplace manifest
├── plugins/
│   ├── vocdoni-go/
│   │   ├── .claude-plugin/plugin.json
│   │   └── skills/<skill>/SKILL.md
│   ├── vocdoni-sdk/
│   │   └── …
│   ├── davinci-sdk/
│   │   └── …
│   ├── vocdoni-internal-oauth/
│   │   └── …
│   ├── vocdoni-ui-style/              # skill + tokens, components, logos, examples
│   │   └── …
│   ├── agentic-dev/                    # skill + SessionStart hook (hooks/)
│   │   └── …
│   ├── vocdoni-comments/               # skill + session/subagent hooks (hooks/)
│   │   └── …
│   ├── vocdoni-contributing/           # skill + session/subagent hooks (hooks/)
│   │   └── …
│   └── claude-pi-subagent/             # nested marketplace (pi-agent-tools)
│       └── plugins/pi-subagent/        # MCP server plugin + agents — see its README
├── bin/install.js                      # npx CLI (zero deps, Node ≥ 18)
├── test/                               # node:test suites for the CLI and the plugin hooks
├── package.json                        # Published as @vocdoni/skills
├── README.md
├── CONTRIBUTING.md                     # Authoring guide
└── LICENSE                             # AGPL-3.0-or-later
```

`vocdoni-integrator-sdk` has no directory here — it is a remote plugin whose `source` in `marketplace.json` points at [vocdoni/vocdoni-integrator-sdk][integrator-sdk].

---

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for the skill format, naming rules, and the steps to add a new skill or plugin.

## License

[AGPL-3.0-or-later](./LICENSE).

[skills-docs]: https://docs.claude.com/en/docs/claude-code/skills
[skills-api]: https://docs.claude.com/en/docs/agents-and-tools/agent-skills/overview
[sdk]: https://github.com/vocdoni/vocdoni-sdk
[davinci-sdk]: https://github.com/vocdoni/davinci-sdk
[integrator-sdk]: https://github.com/vocdoni/vocdoni-integrator-sdk
[oauth]: https://github.com/vocdoni/oauth
[vocdoni]: https://vocdoni.io
[pi]: https://www.npmjs.com/package/@earendil-works/pi-coding-agent
