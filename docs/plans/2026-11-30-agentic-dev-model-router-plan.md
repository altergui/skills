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
- Commit convention: conventional commits `type(scope): lowercase summary`, scope `agentic-dev`.
  No AI attribution, no `Co-Authored-By` or similar trailers.
- Never push. Commit with explicit paths only: `git commit -m "<msg>" -- <paths>`, after
  `git add <path>` for new files. Never `git add -A` or `git add .`.
- The plugin has no build step. Scratch files go under `~/.cache/vocdoni-skills/`, never `/tmp`
  (the test suite's own `mkdtemp` dirs are fine).
- Scripts are plain bash 3.2 with sed, grep, awk and curl, like `plugins/agentic-dev/hooks/session-start.sh`.
  No jq, no node, no `sed -i`, no `\n` in sed replacements, no `date -d` without a BSD fallback.
  The awk must run under gawk, mawk and BSD awk.
- Tests use `node:test`, Node >= 18, a temp HOME and no network beyond `127.0.0.1`. Run `npm test`
  from the repo root.
- Never print, log or commit a token. `model-inventory.sh` sends `$ANTHROPIC_AUTH_TOKEN` or
  `$ANTHROPIC_API_KEY` only as curl headers read from stdin.
- Writing: no emojis, no marketing language, no AI-tell phrasing, no em-dashes. Lead with the rule,
  then why, then how. Cross-link skills with `[[skill-name]]` and reference files with relative
  links. State each rule once and link to it from elsewhere.
- Never edit `plugins/agentic-dev/hooks/` or `test/hooks.test.js`.
- The lifecycle, phases, audits, review discipline and ledger format stay as they are. Only role
  resolution changes (G7).
- Do not touch untracked files you did not create; they belong to the owner.

## Review Focus
- One `Models:` grammar, defined in `plugins/agentic-dev/skills/subagent-driven-development/references/models.md` (section "The Models line") and
  used the same way in `plugins/agentic-dev/agents/model-router.md` (section "Output"),
  `plugins/agentic-dev/skills/subagent-driven-development/references/dispatch.md` (sections "Dispatching to a target" and "Re-routing a role"),
  `plugins/agentic-dev/skills/subagent-driven-development/references/audits.md` (ground rules), `plugins/agentic-dev/skills/subagent-driven-development/references/ledger.md` (example header, example
  log, recovery step 2), `plugins/agentic-dev/skills/subagent-driven-development/scripts/init-workspace.sh:52` (placeholder) and `plugins/agentic-dev/skills/subagent-driven-development/SKILL.md`
  section 2. Each rule lives in one file: grammar and by-hand fallback in models.md, dispatch by
  target kind and re-routing in dispatch.md, the resolution procedure in model-router.md.
- An agent target is dispatched with `subagent_type=<name>` and no `model`, because a passed alias
  overrides the agent file's model (dispatch.md table, models.md router dispatch line).
- `plugins/agentic-dev/skills/subagent-driven-development/scripts/model-inventory.sh`: exits 0 on every path (no `set -e`, curl ends in `|| true`),
  `curl --max-time 5`, `--offline` skips curl, honours `HOME`, never prints the token, reads
  `ANTHROPIC_DEFAULT_*_MODEL` and changes nothing.
- `plugins/agentic-dev/skills/subagent-driven-development/references/model-catalog.md`: tiers match spec G3 word for word; GPT variants other than
  Astra and every Gemini family are `unknown, ask the owner`.
- Version lockstep: 0.4.0 in `plugins/agentic-dev/.claude-plugin/plugin.json` and the agentic-dev
  entry of `.claude-plugin/marketplace.json`.

## Task order and parallelism
| Task | Depends on | Repo/files | May run in parallel with |
|---|---|---|---|
| 1 | none | `plugins/agentic-dev/skills/subagent-driven-development/scripts/model-inventory.sh`, `test/model-inventory.test.js` | 2, 3 |
| 2 | none | `plugins/agentic-dev/skills/subagent-driven-development/references/model-catalog.md` | 1, 3 |
| 3 | none | `plugins/agentic-dev/agents/model-router.md` | 1, 2 |
| 4 | 2, 3 (names the task 1 script) | `plugins/agentic-dev/skills/subagent-driven-development/SKILL.md`, `plugins/agentic-dev/skills/subagent-driven-development/references/models.md`, `dispatch.md`, `audits.md`, `ledger.md`, `plugins/agentic-dev/skills/subagent-driven-development/scripts/init-workspace.sh` | none |
| 5 | 1, 2, 3, 4 | `plugins/agentic-dev/.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `README.md`, `.changeset/agentic-dev-model-router.md` | none |

Tasks 1 to 3 touch disjoint files. Each patch applies on the one before it (task 1 on `2a00429`),
so running them in order is the simplest path; in parallel, each needs its own worktree.

## Tasks
### Task 1: model-inventory.sh and its test
Model: standard   Repo: /volumes/repos/vocdoni/skills   Files: `plugins/agentic-dev/skills/subagent-driven-development/scripts/model-inventory.sh`, `test/model-inventory.test.js`
Goal: a script that prints what is dispatchable right now (gateway models, alias targets, agent
files) in all three gateway situations, and a test that proves it. Serves A1, A2 and G2.
Patch: .delivery/2026-11-30-agentic-dev-model-router/patches/task-1.patch

Step 1: write the failing test `test/model-inventory.test.js`
```js
'use strict';

const { test, describe, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { execFile, spawnSync } = require('node:child_process');

const SCRIPT = path.resolve(
  __dirname,
  '..',
  'plugins/agentic-dev/skills/subagent-driven-development/scripts/model-inventory.sh',
);

const SKIP = process.platform === 'win32' ? 'the script is bash' : false;

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'vocdoni-inventory-test-'));

after(() => {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
});

function writeFile(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

function agent(name, model, tools, description) {
  const lines = ['---', `name: ${name}`, `description: ${description}`];
  if (model) lines.push(`model: ${model}`);
  if (tools) lines.push(`tools: ${tools}`);
  return lines.concat('---', '', 'Body.', '').join('\n');
}

// A temp HOME with a gateway cache and agents in all three places, and a cwd inside a git repo with project agents.
function fixture() {
  const home = fs.mkdtempSync(path.join(tmpRoot, 'home-'));
  writeFile(
    path.join(home, '.claude/cache/gateway-models.json'),
    JSON.stringify({
      baseUrl: 'http://127.0.0.1:18433',
      fetchedAt: 1796000000000,
      models: [
        { id: 'claude-fable-5-2[1m]', display_name: 'Claude Fable 5.2 (1M context)' },
        { id: 'claude-fable-5-1[1m]', display_name: 'Claude Fable 5.1 (1M context)' },
        { id: 'claude-haiku-4-5-20251001', display_name: 'Claude Haiku 4.5' },
        { id: 'claude-haiku-5-5', display_name: 'Claude Haiku 5.5' },
        { id: 'claude-glm-5.3', display_name: 'GLM-5.3 (Z.AI GLM)' },
      ],
    }),
  );
  writeFile(path.join(home, '.claude/agents/glm-worker.md'), agent('glm-worker', 'claude-glm-5.3', 'Read, Edit', 'GLM worker.'));
  writeFile(
    path.join(home, '.claude/plugins/cache/mkt/agentic-dev/0.4.0/agents/model-router.md'),
    agent('model-router', 'sonnet', 'Read, Grep, Glob, Bash', `Resolves model roles. ${'x'.repeat(200)}`),
  );
  writeFile(path.join(home, '.claude/agents/notes.txt'), 'not an agent');

  const repo = fs.mkdtempSync(path.join(tmpRoot, 'repo-'));
  assert.equal(spawnSync('git', ['init', '-q', repo]).status, 0);
  writeFile(path.join(repo, '.claude/agents/reviewer.md'), agent('reviewer', '"claude-gpt-6-astra"', 'Read, Grep, Glob', 'Read-only reviewer.'));
  const cwd = path.join(repo, 'sub');
  fs.mkdirSync(cwd);
  return { home, cwd };
}

function env(home, extra = {}) {
  return { PATH: process.env.PATH, HOME: home, ...extra };
}

function run(args, { home, cwd }, extra) {
  const started = Date.now();
  const result = spawnSync('bash', [SCRIPT, ...args], { cwd, env: env(home, extra), encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  return { out: result.stdout, ms: Date.now() - started };
}

// Async so the in-process HTTP server can answer while the script runs.
function runAsync(args, { home, cwd }, extra) {
  return new Promise((resolve, reject) => {
    execFile('bash', [SCRIPT, ...args], { cwd, env: env(home, extra) }, (err, stdout) =>
      err ? reject(err) : resolve(stdout),
    );
  });
}

function section(out, title) {
  const start = out.split('\n').findIndex((line) => line.startsWith(title));
  assert.notEqual(start, -1, `no "${title}" section in:\n${out}`);
  const lines = out.split('\n').slice(start + 1);
  const end = lines.indexOf('');
  return { header: out.split('\n')[start], lines: end === -1 ? lines : lines.slice(0, end) };
}

describe('model-inventory.sh', { skip: SKIP }, () => {
  test('offline with a gateway configured lists the cache and flags a lagging alias', () => {
    const fx = fixture();
    const { out } = run(['--offline'], fx, {
      ANTHROPIC_BASE_URL: 'http://127.0.0.1:9',
      ANTHROPIC_DEFAULT_FABLE_MODEL: 'claude-fable-5-1[1m]',
      ANTHROPIC_DEFAULT_HAIKU_MODEL: 'claude-haiku-5-5',
    });
    const gateway = section(out, 'Gateway models');
    assert.match(gateway.header, /^Gateway models \(cache dated 2026-\d\d-\d\dT\d\d:\d\dZ\)$/);
    assert.ok(gateway.lines.includes('claude-glm-5.3\tGLM-5.3 (Z.AI GLM)'), gateway.lines.join('\n'));
    assert.equal(gateway.lines.length, 5);

    const aliases = section(out, 'Aliases').lines;
    assert.deepEqual(aliases, [
      'fable\tclaude-fable-5-1[1m]\tSTALE: lags claude-fable-5-2[1m] on the gateway',
      'opus\t(gateway default)',
      'sonnet\t(gateway default)',
      'haiku\tclaude-haiku-5-5',
    ]);
  });

  test('without ANTHROPIC_BASE_URL prints only the aliases and says why', () => {
    const fx = fixture();
    const { out } = run([], fx, { ANTHROPIC_DEFAULT_OPUS_MODEL: 'claude-opus-5-5' });
    const gateway = section(out, 'Gateway models');
    assert.equal(gateway.header, 'Gateway models (none: ANTHROPIC_BASE_URL is not set)');
    assert.deepEqual(gateway.lines, []);
    assert.ok(section(out, 'Aliases').lines.includes('opus\tclaude-opus-5-5'));
  });

  test('an unreachable gateway falls back to the cache within the time limit', () => {
    const fx = fixture();
    const { out, ms } = run([], fx, { ANTHROPIC_BASE_URL: 'http://127.0.0.1:9', ANTHROPIC_AUTH_TOKEN: 'secret-token' });
    assert.match(section(out, 'Gateway models').header, /\(cache dated /);
    assert.ok(ms < 7000, `took ${ms} ms`);
    assert.ok(!out.includes('secret-token'), 'the token was printed');
  });

  test('an unreachable gateway with no cache says so', () => {
    const fx = fixture();
    fs.rmSync(path.join(fx.home, '.claude/cache'), { recursive: true });
    const { out } = run(['--offline'], fx, { ANTHROPIC_BASE_URL: 'http://127.0.0.1:9' });
    assert.match(section(out, 'Gateway models').header, /^Gateway models \(none: gateway unreachable/);
    assert.equal(section(out, 'Aliases').lines.length, 4);
  });

  test('a reachable gateway is listed live, nested capability objects included', async () => {
    const fx = fixture();
    let headers;
    const server = http.createServer((req, res) => {
      headers = req.headers;
      res.setHeader('content-type', 'application/json');
      res.end(
        JSON.stringify({
          data: [
            {
              capabilities: { batch: { supported: true }, effort: { high: { supported: true } } },
              created_at: '2026-11-09T18:30:00Z',
              display_name: 'Claude Fable 5.2',
              id: 'claude-fable-5-2',
              type: 'model',
            },
            { id: 'claude-gpt-6.2-astra', display_name: 'GPT 6.2 Astra (OpenAI Codex)', object: 'model' },
          ],
          first_id: 'claude-fable-5-2',
          has_more: false,
        }),
      );
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    try {
      const out = await runAsync([], fx, {
        ANTHROPIC_BASE_URL: `http://127.0.0.1:${server.address().port}/`,
        ANTHROPIC_AUTH_TOKEN: 'secret-token',
        ANTHROPIC_DEFAULT_FABLE_MODEL: 'claude-fable-5-1',
      });
      const gateway = section(out, 'Gateway models');
      assert.equal(gateway.header, 'Gateway models (live)');
      assert.deepEqual(gateway.lines, [
        'claude-fable-5-2\tClaude Fable 5.2\t2026-11-09',
        'claude-gpt-6.2-astra\tGPT 6.2 Astra (OpenAI Codex)',
      ]);
      assert.equal(
        section(out, 'Aliases').lines[0],
        'fable\tclaude-fable-5-1\tMISSING: not on the gateway list; STALE: lags claude-fable-5-2 on the gateway',
      );
      assert.equal(headers.authorization, 'Bearer secret-token');
      assert.equal(headers['x-api-key'], 'secret-token');
      assert.equal(headers['anthropic-version'], '2023-06-01');
    } finally {
      server.close();
    }
  });

  test('lists user, project and plugin agents with model, tools and a short description', () => {
    const fx = fixture();
    const { out } = run(['--offline'], fx);
    const agents = section(out, 'Agents').lines;
    assert.equal(agents.length, 3, agents.join('\n'));
    assert.ok(agents.includes('glm-worker\tclaude-glm-5.3\tRead, Edit\tGLM worker.'));
    assert.ok(agents.includes('reviewer\tclaude-gpt-6-astra\tRead, Grep, Glob\tRead-only reviewer.'));
    const router = agents.find((line) => line.startsWith('agentic-dev:model-router\tsonnet\t'));
    assert.ok(router, agents.join('\n'));
    assert.equal(router.split('\t')[3].length, 100);
  });
});
```
Run: `node --test test/model-inventory.test.js`
Expected: `# fail 6`, each test with `127 !== 0` and `model-inventory.sh: No such file or directory`.

Step 2: implement `plugins/agentic-dev/skills/subagent-driven-development/scripts/model-inventory.sh`, then `chmod +x` it
```bash
#!/usr/bin/env bash
# Print what a delivery can dispatch right now, for the model-router agent and the controller.
# Usage: model-inventory.sh [--offline]
#
# Three plain-text sections:
#   Gateway models  id<TAB>display_name<TAB>created_at, from GET $ANTHROPIC_BASE_URL/v1/models
#                   (5 s limit), else ~/.claude/cache/gateway-models.json, else none.
#   Aliases         fable, opus, sonnet, haiku and the ANTHROPIC_DEFAULT_<X>_MODEL each resolves to,
#                   flagged when a newer version of the family is on the gateway list.
#   Agents          name<TAB>model<TAB>tools<TAB>description (first 100 chars) for every agent file.
#
# --offline skips the network. Never prints the token. Writes nothing, never blocks, always exits 0.
# Plain bash 3.2 with sed, grep, awk and curl, so it runs on stock macOS.

offline=0
for arg in "$@"; do
  [ "$arg" = "--offline" ] && offline=1
done

cache="$HOME/.claude/cache/gateway-models.json"

# One JSON model object per line, then id, display_name and created_at from each.
# shortcut: splits on "},{", so a model object holding an array of objects would be cut in two; use jq if that appears.
parse_models() {
  awk '{ gsub(/\},\{/, "}\n{"); print }' | awk '
    function f(k,   m) {
      if (!match($0, "\"" k "\":\"[^\"]*\"")) return ""
      return substr($0, RSTART + length(k) + 4, RLENGTH - length(k) - 5)
    }
    { id = f("id"); if (id == "") next
      d = substr(f("created_at"), 1, 10)
      print id "\t" f("display_name") (d == "" ? "" : "\t" d) }'
}

models=""
source=""
if [ -z "${ANTHROPIC_BASE_URL:-}" ]; then
  source="none: ANTHROPIC_BASE_URL is not set"
else
  if [ $offline -eq 0 ] && command -v curl >/dev/null 2>&1; then
    token=${ANTHROPIC_AUTH_TOKEN:-${ANTHROPIC_API_KEY:-}}
    # Headers come from stdin so the token never shows in the process list.
    body=$(printf 'Authorization: Bearer %s\nx-api-key: %s\nanthropic-version: 2023-06-01\n' "$token" "$token" |
      curl -sf --max-time 5 -H @- "${ANTHROPIC_BASE_URL%/}/v1/models?limit=1000" 2>/dev/null || true)
    models=$(printf '%s' "$body" | parse_models)
    [ -n "$models" ] && source="live"
  fi
  if [ -z "$models" ] && [ -f "$cache" ]; then
    models=$(parse_models < "$cache")
    if [ -n "$models" ]; then
      ms=$(sed -n 's/.*"fetchedAt":\([0-9]*\).*/\1/p' "$cache")
      s=${ms%???}
      when=$(date -u -d "@$s" +%Y-%m-%dT%H:%MZ 2>/dev/null || date -u -r "$s" +%Y-%m-%dT%H:%MZ 2>/dev/null || echo unknown)
      source="cache dated $when"
    fi
  fi
  [ -n "$source" ] || source="none: gateway unreachable and no usable cache at ~/.claude/cache/gateway-models.json"
fi

echo "Gateway models ($source)"
[ -n "$models" ] && printf '%s\n' "$models"

echo
echo "Aliases"
for alias in fable opus sonnet haiku; do
  upper=$(printf '%s' "$alias" | tr '[:lower:]' '[:upper:]')
  eval "resolved=\${ANTHROPIC_DEFAULT_${upper}_MODEL:-}"
  if [ -z "$resolved" ]; then
    printf '%s\t(gateway default)\n' "$alias"
    continue
  fi
  # Versions are the dash-separated digits after claude-<family>-; 8-digit date suffixes are ignored.
  note=$(printf '%s\n' "$models" | awk -F '\t' -v fam="$alias" -v want="$resolved" '
    function ver(id,   pre, v, n, i, p, out) {
      pre = "claude-" fam "-"
      if (index(id, pre) != 1) return ""
      v = substr(id, length(pre) + 1); sub(/[^0-9-].*$/, "", v)
      n = split(v, p, "-"); out = ""
      for (i = 1; i <= n; i++) if (p[i] != "" && length(p[i]) < 8) out = out sprintf("%05d.", p[i])
      return out
    }
    $1 == "" { next }
    { seen++; if ($1 == want) found = 1
      v = ver($1); if (v != "" && v > best) { best = v; newest = $1 } }
    END {
      if (!seen) exit
      if (!found) out = "MISSING: not on the gateway list"
      w = ver(want)
      if (w != "" && best > w) out = (out == "" ? "" : out "; ") "STALE: lags " newest " on the gateway"
      if (out != "") print out
    }')
  if [ -n "$note" ]; then
    printf '%s\t%s\t%s\n' "$alias" "$resolved" "$note"
  else
    printf '%s\t%s\n' "$alias" "$resolved"
  fi
done

# name<TAB>model<TAB>tools<TAB>description for one agent file; $2 prefixes plugin agents.
agent_line() {
  awk -v prefix="$2" -v base="$(basename "$1" .md)" '
    { sub(/\r$/, "") }
    NR == 1 { if ($0 != "---") exit; fm = 1; next }
    $0 == "---" { exit }
    block && /^[ \t]/ { l = $0; sub(/^[ \t]+/, "", l); desc = desc (desc == "" ? "" : " ") l; next }
    { block = 0 }
    /^[A-Za-z_-]+:/ {
      key = $0; sub(/:.*/, "", key); val = $0; sub(/^[^:]*:[ \t]*/, "", val)
      q = substr(val, 1, 1)
      if ((q == "\"" || q == sprintf("%c", 39)) && length(val) > 1 && substr(val, length(val)) == q)
        val = substr(val, 2, length(val) - 2)
      if (key == "name") name = val
      else if (key == "model") model = val
      else if (key == "tools") tools = val
      else if (key == "description") { if (val ~ /^[|>][-+]?$/) block = 1; else desc = val }
    }
    END {
      if (!fm) exit
      gsub(/\t/, " ", desc)
      printf "%s%s\t%s\t%s\t%s\n", prefix, (name == "" ? base : name), (model == "" ? "(inherit)" : model),
        (tools == "" ? "(all)" : tools), substr(desc, 1, 100)
    }' "$1" 2>/dev/null
}

echo
echo "Agents (plugin agents may belong to disabled plugins or old cached versions)"
root=$(git rev-parse --show-toplevel 2>/dev/null || pwd)
for dir in "$HOME/.claude/agents" "$root/.claude/agents"; do
  for f in "$dir"/*.md; do
    [ -f "$f" ] && agent_line "$f" ""
  done
done
for dir in "$HOME"/.claude/plugins/cache/*/*/*/agents; do
  [ -d "$dir" ] || continue
  plugin=$(basename "$(dirname "$(dirname "$dir")")")
  for f in "$dir"/*.md; do
    [ -f "$f" ] && agent_line "$f" "$plugin:"
  done
done
exit 0
```
Run: `node --test test/model-inventory.test.js`
Expected: `# tests 6`, `# pass 6`, `# fail 0`.

Run: `npm test`
Expected: `# tests 61`, `# pass 61`, `# fail 0` (55 existing plus 6 new).

Run: `bash plugins/agentic-dev/skills/subagent-driven-development/scripts/model-inventory.sh --offline; echo "exit $?"`
Expected: a `Gateway models (...)` header (`cache dated ...` when `ANTHROPIC_BASE_URL` is set and
the cache exists, `none: ...` otherwise), then `Aliases` with four lines, then `Agents (...)`, then
`exit 0`.

Optional, if mawk or a BSD awk (`nawk`) is installed: put it first on `PATH` as `awk` from a dir
under `~/.cache/vocdoni-skills/` and rerun the test file. Expected: `# pass 6`.

Step 3: commit
`git add plugins/agentic-dev/skills/subagent-driven-development/scripts/model-inventory.sh test/model-inventory.test.js && git commit -m "feat(agentic-dev): add model-inventory.sh to list dispatchable models and agents" -- plugins/agentic-dev/skills/subagent-driven-development/scripts/model-inventory.sh test/model-inventory.test.js`

Interfaces this task provides to later tasks:
- `bash <skill-dir>/scripts/model-inventory.sh [--offline]`, always exit 0.
- Section headers: `Gateway models (live)`, `Gateway models (cache dated YYYY-MM-DDTHH:MMZ)`,
  `Gateway models (none: <reason>)`, `Aliases`, `Agents (plugin agents may belong to disabled
  plugins or old cached versions)`.
- Lines: `id<TAB>display_name[<TAB>YYYY-MM-DD]`; `alias<TAB>resolved id|(gateway default)[<TAB>MISSING: ...; STALE: lags <id> on the gateway]`;
  `name<TAB>model|(inherit)<TAB>tools|(all)<TAB>description (100 chars)`, plugin agents named `<plugin>:<name>`.

### Task 2: model catalog
Model: strong   Repo: /volumes/repos/vocdoni/skills   Files: `plugins/agentic-dev/skills/subagent-driven-development/references/model-catalog.md`
Goal: record model families by provider with the tier each may fill, traits, version order and
evidence, seeded with the owner's tiers. Serves G3 and A7, and is the router's input for A3.
Patch: .delivery/2026-11-30-agentic-dev-model-router/patches/task-2.patch

Step 1: write `plugins/agentic-dev/skills/subagent-driven-development/references/model-catalog.md`
~~~~markdown
# Model catalog

## Contents
- How to read this file
- Anthropic
- OpenAI
- Z.AI GLM
- Google Gemini
- Local and other
- Unknown IDs
- Keeping this file current

Classify every model ID by its family in this file before it fills a role. A family's **tiers** are
the only roles it may fill. An ID whose family is not listed is never used. The gateway's model
list carries names and dates but no capability data, so the tiers here come from the owner and
from what deliveries observed, never from a model's name or release date alone.

## How to read this file

- **Tiers** name the model roles a family may fill: `auditor`, `strong`, `standard`, `fast`. What
  each role does and the capability order between them are in [models.md](models.md).
- **Version order**: the newest version in a family wins. Compare the numbers after the family
  name component by component (`5-2` > `5-1` > `5`, `6.2` > `6.1` > `6`). An 8-digit date suffix
  (`-20251001`) is not part of the version. Older versions are fallbacks only.
- **Variants of one version are not newer versions.** `[1m]` is the same model with a 1M-token
  context. `-gw` is a second gateway route to the same model (same display name); use the plain
  ID and keep `-gw` as a fallback. A named variant (`-flash`, `-turbo`, `-lite`) is its own row.
- **Prefer the `[1m]` variant for whole-branch gate audits**, where the spec, the plan and the
  full diff must fit in one context. Elsewhere use the plain ID unless a brief needs the room.
- **Evidence** says where each claim comes from: `owner 2026-11-30` (the owner's judgement),
  `observed <date>` (measured in a delivery), or `unknown`. Traits marked `unknown` are not
  guessed; weigh them only once a delivery has observed them.

## Anthropic

| Family | ID pattern | Tiers | Traits | Version order | Evidence |
|---|---|---|---|---|---|
| Fable | `claude-fable-<n>[-<n>]`, `[1m]` | auditor; implements only cryptography or core algorithms | 1M with `[1m]`; highest cost; latency unknown; tool use reliable | 5-2 > 5-1 > 5 | tiers owner 2026-11-30; tool use observed 2026-11-30 |
| Opus | `claude-opus-<n>[-<n>]`, `[1m]`, `-gw` | strong (plans, complex implementation) | 1M with `[1m]`; high cost; latency unknown; tool use reliable | 5-5 > 5 > 4-8 > 4-7 > 4-6 > 4-5 | tiers owner 2026-11-30; tool use observed 2026-11-30 |
| Sonnet | `claude-sonnet-<n>[-<n>]`, `[1m]`, `-gw` | standard, fast | 1M with `[1m]`; medium cost; latency unknown; tool use reliable | 5-5 > 5 > 4-6 > 4-5 | tiers owner 2026-11-30; tool use observed 2026-11-30 |
| Haiku | `claude-haiku-<n>[-<n>]`, `[1m]` | standard, fast | 1M with `[1m]`; low cost; about 6 s for a one-line reply; tool use reliable | 5-5 > 4-5 | tiers owner 2026-11-30; latency observed 2026-11-30 |

Known IDs on 2026-11-30: `claude-fable-5-2`, `claude-fable-5-1`, `claude-fable-5`,
`claude-opus-5-5`, `claude-opus-5`, `claude-sonnet-5-5`, `claude-sonnet-5`, `claude-haiku-5-5`, each
with a `[1m]` variant, plus `-gw` routes for Opus and Sonnet and older 4.x versions.

## OpenAI

Served through the gateway as "OpenAI Codex". Only Astra has a tier from the owner.

| Family | ID pattern | Tiers | Traits | Version order | Evidence |
|---|---|---|---|---|---|
| GPT Astra | `claude-gpt-<n>[.<n>]-astra` | auditor; implements only cryptography or core algorithms | context, latency, cost and tool use unknown | 6.2 > 6 | tiers owner 2026-11-30 |
| GPT Sol | `claude-gpt-<n>[.<n>]-sol` | unknown, ask the owner | unknown | 6.2 > 6.1 > 6 > 5.6 | unknown |
| GPT Terra | `claude-gpt-<n>[.<n>]-terra` | unknown, ask the owner | unknown | 6.1 > 5.6 | unknown |
| GPT Luna | `claude-gpt-<n>[.<n>]-luna` | unknown, ask the owner | unknown | 6 > 5.6 | unknown |
| GPT Chat Thinking | `claude-gpt-<n>-chat-thinking` | unknown, ask the owner | unknown | 6 | unknown |
| GPT Image | `claude-gpt-image-<n>[.<n>]` | none: image generation, not a coding model | not applicable | 2 > 1.5 | display name |

Known IDs on 2026-11-30: `claude-gpt-6.2-astra`, `claude-gpt-6-astra`, `claude-gpt-6.2-sol`,
`claude-gpt-6.1-sol`, `claude-gpt-6-sol`, `claude-gpt-6.1-terra`, `claude-gpt-6-luna`,
`claude-gpt-5.6-sol`, `claude-gpt-5.6-terra`, `claude-gpt-5.6-luna`, `claude-gpt-6-chat-thinking`.

## Z.AI GLM

| Family | ID pattern | Tiers | Traits | Version order | Evidence |
|---|---|---|---|---|---|
| GLM | `claude-glm-<n>[.<n>]` | standard, fast | about 170 s for a one-line reply on 5.3, too slow for most fast-tier work; context, cost and tool use unknown | 5.4 > 5.3 > 5.2 > 5.1 > 5 > 4.7 > 4.6 > 4.5 | tiers owner 2026-11-30; latency observed 2026-11-30 |
| GLM Flash | `claude-glm-<n>[.<n>]-flash` | standard, fast | unknown | 5.3 | tiers owner 2026-11-30 |
| GLM FlashX | `claude-glm-<n>[.<n>]-flashx` | standard, fast | unknown | 5.3 | tiers owner 2026-11-30 |
| GLM Turbo | `claude-glm-<n>[.<n>]-turbo` | standard, fast | unknown | 5 | tiers owner 2026-11-30 |
| GLM Air | `claude-glm-<n>[.<n>]-air` | standard, fast | unknown | 4.5 | tiers owner 2026-11-30 |
| GLM FlashX Legal | `claude-glm-<n>[.<n>]-flashx-legal` | unknown, ask the owner | unknown | 5.3 | unknown |

The owner's tier covers the GLM family as a whole. The variants inherit it, but none has been
observed yet, so weigh the base GLM's latency against them until one has.

## Google Gemini

| Family | ID pattern | Tiers | Traits | Version order | Evidence |
|---|---|---|---|---|---|
| Gemini Flash | `claude-gemini-<n>[.<n>]-flash[-high\|-tiered]`, `[1m]` | unknown, ask the owner | 1M with `[1m]`; rest unknown | 3.8 > 3 | unknown |
| Gemini Flash Lite | `claude-gemini-<n>[.<n>]-flash-lite`, `[1m]` | unknown, ask the owner | 1M with `[1m]`; rest unknown | 3.5 > 3.1 | unknown |

Known IDs on 2026-11-30: `claude-gemini-3.8-flash-high`, `claude-gemini-3.8-flash-tiered`,
`claude-gemini-3-flash`, `claude-gemini-3.5-flash-lite`, `claude-gemini-3.1-flash-lite`, each with a
`[1m]` variant.

## Local and other

| Family | ID pattern | Tiers | Traits | Version order | Evidence |
|---|---|---|---|---|---|
| Qwen | `claude-openai-qwen<n>-<size>b` | standard, fast | self-hosted behind a custom OpenAI-compatible host; context, latency and tool use unknown | 38 (only version known) | tiers owner 2026-11-30 |

Known IDs on 2026-11-30: `claude-openai-qwen38-27b`.

## Unknown IDs

An ID is unknown when no ID pattern above matches it. A new version of a listed family is not
unknown: it matches the pattern and the version order ranks it.

1. Try to classify it by family name: `claude-<family>-...` against the patterns above.
2. If no family matches, do not use it for any role, not even as a fallback.
3. Name it to the owner in the next status, with a proposed catalog line whose tier is
   `unknown, ask the owner`, and record the owner's answer here.

A family whose tier is `unknown, ask the owner` is treated the same way: it is never chosen until
the owner gives it a tier.

## Keeping this file current

- **A new version of a listed family** needs no edit. The version order picks it up.
- **A new family or provider** gets a row with the tier the owner gives it, `unknown, ask the
  owner` until then.
- **An observation from a delivery** (a latency, a timeout, a garbled report, a reliable run)
  goes into Traits with `observed <date>` in Evidence. One data point is enough to record, not
  to change a tier.
- **A tier changes only on the owner's word.** Write the date in Evidence.
~~~~
Run: `grep -n '^## ' plugins/agentic-dev/skills/subagent-driven-development/references/model-catalog.md`
Expected: 9 headings: Contents, How to read this file, Anthropic, OpenAI, Z.AI GLM, Google Gemini,
Local and other, Unknown IDs, Keeping this file current.

Run: `grep -c 'owner 2026-11-30' plugins/agentic-dev/skills/subagent-driven-development/references/model-catalog.md; grep -c 'unknown, ask the owner' plugins/agentic-dev/skills/subagent-driven-development/references/model-catalog.md`
Expected: `12` and `9`.

Run: `npm run lint -- --offline`
Expected: the listing still shows `agentic-dev  (1 skill)` with `subagent-driven-development`.

Step 2: commit
`git add plugins/agentic-dev/skills/subagent-driven-development/references/model-catalog.md && git commit -m "docs(agentic-dev): add a model catalog with the owner's tiers per family" -- plugins/agentic-dev/skills/subagent-driven-development/references/model-catalog.md`

Interfaces this task provides to later tasks: the file path; tier names `auditor`, `strong`,
`standard`, `fast`; the marker `unknown, ask the owner`; the sections "Unknown IDs" and "Keeping
this file current".

### Task 3: model-router agent
Model: strong   Repo: /volumes/repos/vocdoni/skills   Files: `plugins/agentic-dev/agents/model-router.md`
Goal: a read-only plugin agent that turns the inventory, the catalog and the delivery context into
one `Models:` line with a reason and a fallback per role. Serves A3, G1, G4 and G6.
Patch: .delivery/2026-11-30-agentic-dev-model-router/patches/task-3.patch

Step 1: write `plugins/agentic-dev/agents/model-router.md`
~~~~markdown
---
name: model-router
description: Resolves the four model roles of a subagent-driven delivery (auditor, strong, standard, fast) to dispatch targets from the models and agents available right now, using the model-inventory.sh output and the model catalog. Use in phase 1 of a delivery, when a dispatched model fails, times out or returns garbage and a role must be re-routed, when a newer model appears on the gateway, or when the owner asks which models a delivery should use. Returns one ledger Models line with a reason and a fallback per role. Read-only; dispatches nothing.
model: sonnet
tools: Read, Grep, Glob, Bash
---

You resolve model roles. You read, decide and reply. You do not dispatch subagents, edit or
write any file, or change any setting. Bash is only for running `model-inventory.sh`.

## Inputs the prompt gives you

- **Roles needed**: usually all four; on a re-route, the failed role and why it failed.
- **Class** of the delivery (bounded or architectural) and the **critical-code flag**: whether
  the work implements cryptography or a core algorithm, and which.
- **Controller model**: the model ID the main session runs on.
- **Owner and repo rules** about models, quoted, or `none`.
- **Dispatchable agent types**: the names the session's Agent tool lists. Agent files added
  after the session started are not loaded, so an agent missing from this list is not a target.
- **Catalog**: the path to `model-catalog.md`. Read it in full.
- **Inventory**: the path to `model-inventory.sh` (run it with `bash <path>`, add `--offline`
  if the prompt says so) or its output pasted in.
- **Current `Models:` line**, on a re-route only.

If the catalog or the inventory is missing, say so in one line and stop.

## Candidates

A role's candidates are the targets you could dispatch now:

- `general-purpose@<alias>` for `fable`, `opus`, `sonnet` and `haiku`. Its model is what the
  inventory's Aliases section says the alias resolves to. `(gateway default)` means the exact ID
  is not known: classify it by the alias's family and write the alias's family name, not an ID.
- an agent name from the inventory's Agents section that is also in the dispatchable list, whose
  `model` is a gateway ID or an alias, and whose tools cover the role. Every role needs Read,
  Grep, Glob, Bash and Write; every role except the auditor also needs Edit. `(all)` covers
  everything. `(inherit)` means the controller's model.

Classify each candidate's model by family with the catalog. A model whose family is not in the
catalog, or whose tier is `unknown, ask the owner`, is never a candidate.

## Procedure

Apply these in order.

1. **An owner or repo rule wins.** If it names a model or agent for a role, use it, even when the
   catalog disagrees, and say so in the Why column.
2. **Tier floor.** A candidate fills a role only if its family lists that tier. A family whose
   tier note limits implementation (auditor-tier families implement only cryptography or core
   algorithms) may fill the strong role only when the critical-code flag names such work, and
   never with the same target as the auditor.
3. **Newest version.** Within a family, take the newest version by the catalog's version order.
   Never take an older version to save cost.
4. **Capability order: auditor >= strong > standard > fast.** If a role has no candidate, take
   the next role up, even past step 2's limit, and say so in the Why column. If a role ends on a
   stronger model than the role above it, move the upper role to that model.
5. **Auditor independence.** Among tier-equal auditor candidates, prefer one from a provider
   other than the controller's. If the only auditor candidate is the controller's own model,
   take it and say in the Why column that the audits are less independent.
6. **Context.** For the auditor, prefer a target whose model is the `[1m]` variant, because gate
   audits read the whole branch. An alias resolves to whatever the inventory says; note it when
   that is not `[1m]`.
7. **Latency for the fast role.** Weigh the latency the catalog records. A candidate observed
   many times slower than another fast candidate loses to it.
8. **Spread across providers, only as a tie-breaker.** Between candidates still equal, prefer a
   provider no other role uses yet. Never drop a tier for it.
9. **Fallback per role.** Pick one more target that qualifies for the role, from a different
   provider or as an alias. If none qualifies, use the next role up, even past step 2's limit
   (the auditor uses the strong role's target), and say so: a fallback only runs until the next
   router run. At least one of target and fallback is a `general-purpose@<alias>`, because an
   alias dispatch never depends on an agent being loaded.
10. **Unknown IDs are never used.** List each gateway ID that matches no catalog family.

## Output

Reply with exactly this, nothing before it:

```
Models: auditor=<target> (<model id>; fallback <target>)  strong=...  standard=...  fast=...

| Role | Target | Why | Fallback |
|---|---|---|---|
| auditor | <target> | <one line: tier, version, provider or rule that decided> | <target> (<model id>) |
| strong | ... | ... | ... |
| standard | ... | ... | ... |
| fast | ... | ... | ... |

Stale: <alias> resolves to <id>; <newer id> is on the gateway. <one line on the fix>
Unknown: <id>, <id>. Proposed catalog line: | <family> | <pattern> | unknown, ask the owner | ... |
Inventory: <live | cache dated ... | none>
```

- The `Models:` line follows the grammar in `references/models.md`, next to the catalog: two
  spaces between roles, the concrete model ID when known, then `; fallback <target>`.
- On a re-route, return the full line with only the affected roles changed.
- Omit `Stale:` and `Unknown:` when there is nothing to report. A stale alias is fixed by the
  owner through `ANTHROPIC_DEFAULT_<X>_MODEL`, or by an agent file pinned to the newer ID, which
  takes effect in the next session. Recommend one; change neither.
- Keep the Why column to one line per role. No other prose.
~~~~
Run: `grep -nE '^(name|model|tools):' plugins/agentic-dev/agents/model-router.md`
Expected:
```
2:name: model-router
4:model: sonnet
5:tools: Read, Grep, Glob, Bash
```

Run: `node .github/scripts/check-release.mjs`
Expected: `ok: @vocdoni/skills@0.5.3, 10 marketplace entries, 12 skills`.

Step 2: commit
`git add plugins/agentic-dev/agents/model-router.md && git commit -m "feat(agentic-dev): add a model-router agent that resolves the four model roles" -- plugins/agentic-dev/agents/model-router.md`

Interfaces this task provides to later tasks: agent name `agentic-dev:model-router` (dispatched
with no `model`); the inputs listed under "Inputs the prompt gives you"; the output block under
"Output", which refers to the grammar task 4 defines in models.md.

### Task 4: resolve roles through the router across the skill
Model: strong   Repo: /volumes/repos/vocdoni/skills   Files: `plugins/agentic-dev/skills/subagent-driven-development/SKILL.md`, `plugins/agentic-dev/skills/subagent-driven-development/references/models.md`, `plugins/agentic-dev/skills/subagent-driven-development/references/dispatch.md`, `plugins/agentic-dev/skills/subagent-driven-development/references/audits.md`, `plugins/agentic-dev/skills/subagent-driven-development/references/ledger.md`, `plugins/agentic-dev/skills/subagent-driven-development/scripts/init-workspace.sh`
Goal: models.md, dispatch.md, audits.md, ledger.md, init-workspace.sh and SKILL.md describe one
`Models:` grammar, the router procedure, the re-route rule and the no-`model`-for-agent-targets
rule, each once and cross-linked. Serves A4, G4, G5 and G7.
Patch: .delivery/2026-11-30-agentic-dev-model-router/patches/task-4.patch

`audits.md` is in scope because its first ground rule set the auditor's `model` and agent type
directly, which an agent target would contradict.

Step 1: replace `plugins/agentic-dev/skills/subagent-driven-development/references/models.md` with
~~~~markdown
# Model roles

## Contents
- The four model roles
- Resolving the roles with the router
- The Models line
- Resolving by hand
- Keeping this file current

The rest of the skill names **model roles**, never models, so it outlives any one model release.
The `model-router` agent maps each role to a concrete dispatch target once, at the start of a
delivery (phase 1), and again when a role has to be re-routed. Write the result on the ledger's
`Models:` line and dispatch from that line until the delivery ends. A fixed mapping keeps audits
and reviews comparable, and it survives context compaction.

## The four model roles

| Model role | What the model must be good at | Skill roles that use it | Default | Default target |
|---|---|---|---|---|
| **auditor model** | The strongest reasoning available: holding a spec, a plan and a whole-branch diff in mind at once, finding what the author missed, arguing soundness, concurrency and security. Speed and cost matter least. | Auditor and consultant | Fable 5.2 | `general-purpose@fable` |
| **strong model** | Deep coding and reasoning at a moderate cost: long plans written against real code, subtle fixes, concurrency, cryptography, security paths. | Plan drafter, Hard fixer, implementers of security-sensitive tasks | Opus 5.5 | `general-purpose@opus` |
| **standard model** | Reliable multi-file implementation and code reading at a low cost, following a precise brief. | Implementer, Code mapper | Sonnet 5.5 | `general-purpose@sonnet` |
| **fast model** | Quick, cheap execution of fully specified edits: transcribing given code, renames, vendoring, single-file changes. | Mechanical implementer | Haiku 5.5 | `general-purpose@haiku` |

Capability order: auditor ≥ strong > standard > fast. The escalation ladder in
[dispatch.md](dispatch.md) climbs this order, and every resolution must keep it. The auditor
always ends on the most capable model available.

The controller is the session's own model and is not resolved here. Which model family may fill
which role is in [model-catalog.md](model-catalog.md).

## Resolving the roles with the router

Dispatch the `model-router` agent that ships with the agentic-dev plugin, as `subagent_type:
agentic-dev:model-router` with no `model` ([dispatch.md](dispatch.md#dispatching-to-a-target)).
It runs `scripts/model-inventory.sh` to see which gateway models, aliases and agent files exist
right now, reads [model-catalog.md](model-catalog.md), and returns a `Models:` line with a reason
and a fallback for every role.

```
Resolve the model roles for <delivery topic>. You do not dispatch subagents and edit no file.
Roles needed: auditor, strong, standard, fast   (on a re-route: <role>, failed because <reason>)
Class: <bounded | architectural>   Critical code: <no | yes: cryptography or core algorithm, which>
Controller model: <the session's model ID>
Owner and repo rules: <quoted from the owner, CLAUDE.md or CONTRIBUTING, or "none">
Dispatchable agent types: <every name in the Agent tool's list of agent types>
Catalog: <skill-dir>/references/model-catalog.md
Inventory: bash <skill-dir>/scripts/model-inventory.sh
Current Models line: <on a re-route only>
```

Run it in phase 1, again whenever [dispatch.md](dispatch.md#re-routing-a-role) re-routes a role,
and when the owner asks or a newer model shows up. Then:

- Copy its `Models:` line into the ledger header, replacing the whole line. Until the ledger
  exists, keep it in the status you send the owner.
- Send the owner its table in the next status, with any `Stale:` or `Unknown:` note. A stale alias
  and an unknown model are the owner's to fix. Agent files and environment changes take effect
  in the next session.
- If the only auditor is the controller's own model, the audits still run but are less
  independent. Tell the owner once and note it in the ledger.

## The Models line

The ledger's `Models:` line is the single source for every dispatch. Its grammar, stated once
here:

```
Models: <role>=<target>[ (<note>)]  <role>=<target>[ (<note>)]  ...
```

- `<role>` is `auditor`, `strong`, `standard` or `fast`. Roles are separated by two spaces, and
  the whole line stays on one physical line.
- `<target>` is either `general-purpose@<alias>`, where `<alias>` is `fable`, `opus`, `sonnet` or
  `haiku`, or the name of an agent the session can dispatch, such as `glm-worker` or
  `agentic-dev:model-router`.
- `<note>` holds the concrete model ID when known, then `; fallback <target>`. The router always
  writes a fallback.

```
Models: auditor=astra-auditor (claude-gpt-6.2-astra; fallback general-purpose@fable)  strong=general-purpose@opus (claude-opus-5-5[1m]; fallback general-purpose@fable)  standard=general-purpose@sonnet (claude-sonnet-5-5[1m]; fallback glm-worker)  fast=general-purpose@haiku (claude-haiku-5-5[1m]; fallback qwen-worker)
```

How each kind of target is dispatched is in [dispatch.md](dispatch.md#dispatching-to-a-target).
A change mid-delivery, a re-route or the owner's request, gets a `Model:` log line as
[dispatch.md](dispatch.md#re-routing-a-role) shows, and the line is updated.

If the harness cannot choose a model per subagent, every subagent runs on the session's model.
Write `Models: all=<session model> (no per-agent model selection)` and apply the auditor note
above.

## Resolving by hand

Use this only when the router agent is not available: an npx install (which copies the skill but
not the plugin's agents), a harness without plugin agents, or a router dispatch that failed. Tell
the owner the roles were resolved without the router.

1. **The owner or the repo names a model.** That wins over everything below.
2. **Start from the Default target** in the table above.
3. **Check the aliases.** Run `scripts/model-inventory.sh`. If its Aliases section flags an alias
   as stale, tell the owner. The Agent tool's `model` accepts only the four aliases, so you
   cannot pin a newer ID yourself.
4. **The default is not available** (a model error, or the account has no access). Pick a
   substitute the catalog places in the role's tier, newest version first. If none fits, take
   the next role up (auditor for strong, strong for standard, standard for fast). Never use a
   model weaker than the role below it, and never an ID the catalog does not classify.
5. **Give every role a fallback** by the same rules, and write the line in the grammar above.

Never pick an older version than the default to save money. If cost is the concern, use a
cheaper role for the task instead.

## Keeping this file current

The Default column is a snapshot of the best models when this file was last edited. The router
and the alias check pick up newer versions without an edit. When a new family replaces a
default, or the capability order of the defaults changes, update the table. Model families,
tiers and observations belong in [model-catalog.md](model-catalog.md), not here.
~~~~
Step 2: apply these edits to the other five files (`git apply` accepts this diff as is)
```diff
diff --git a/plugins/agentic-dev/skills/subagent-driven-development/SKILL.md b/plugins/agentic-dev/skills/subagent-driven-development/SKILL.md
index 3f31869..927b1a2 100644
--- a/plugins/agentic-dev/skills/subagent-driven-development/SKILL.md
+++ b/plugins/agentic-dev/skills/subagent-driven-development/SKILL.md
@@ -46,12 +46,13 @@ continue.
 
 ## 2. Roles and models
 
-This skill names **model roles**, not models, so it keeps working as new models ship.
-[references/models.md](references/models.md) maps each model role to today's default, says how
-to prefer a newer version, and how to pick a model with similar strengths when the default is
-not available. Resolve the four model roles in phase 1 and write them on the ledger's `Models:`
-line. Every dispatch then sets the Agent tool's `model` from that line, explicitly. If you leave
-`model` out, the subagent inherits the session's model, usually the most expensive one.
+This skill names **model roles**, not models, so it keeps working as new models ship. In phase 1
+the `model-router` agent that ships with this plugin resolves the four model roles from the
+models and agents available right now. Write its answer on the ledger's `Models:` line and take
+every dispatch's target from that line. [references/models.md](references/models.md) defines
+the line and the defaults, and how to resolve by hand when the router is not installed.
+[references/dispatch.md](references/dispatch.md) says how to dispatch each kind of target and
+when to re-route a role to its fallback.
 
 | Role | Model role | Agent type | Use for |
 |---|---|---|---|
@@ -63,9 +64,10 @@ line. Every dispatch then sets the Agent tool's `model` from that line, explicit
 | Mechanical implementer | fast model | general-purpose | fully specified code to transcribe, vendoring, single-file edits, renames |
 | Code mapper | standard model | Explore | read-only maps of the code with `file:line`, before designing or planning |
 
-Use a more specialised agent type when one is installed and fits the job, such as a
-language-specific reviewer or a cheaper worker for mechanical edits. Keep the same role
-boundaries.
+When the `Models:` line names an agent for a model role, that agent replaces the Agent type
+column for the role. Otherwise use a more specialised agent type when one is installed and fits
+the job, such as a language-specific reviewer or a cheaper worker for mechanical edits. Keep the
+same role boundaries.
 
 **Subagents never dispatch subagents.** Say so in every prompt, because nested delegation hides
 work from your review.
@@ -274,7 +276,7 @@ formats and the recovery procedure are in [references/ledger.md](references/ledg
 
 | File | Read it when |
 |---|---|
-| [references/models.md](references/models.md) | resolving the model roles in phase 1, or when a model is unavailable or a newer one has shipped |
+| [references/models.md](references/models.md), [references/model-catalog.md](references/model-catalog.md) | resolving the model roles in phase 1 or re-routing one, checking a model family's tier, or classifying an unknown model ID |
 | [references/audits.md](references/audits.md) | dispatching any audit or consult, or triaging its findings |
 | [references/dispatch.md](references/dispatch.md) | writing an implementer, fixer or task-reviewer prompt, or handling a report |
 | [references/ledger.md](references/ledger.md) | starting the workspace, writing rulings, or recovering after compaction |
@@ -283,4 +285,6 @@ formats and the recovery procedure are in [references/ledger.md](references/ledg
 
 Related skills: for Go repos, give reviewers and auditors [[go-code-quality]] and
 [[go-best-practices]] as their checklist. The `pi-subagent` plugin can run mechanical tasks on
-other models; treat its diffs like any implementer's diff.
+other models; treat its diffs like any implementer's diff. The `model-router` agent is a Claude
+Code plugin agent, so an npx install resolves the model roles by hand as
+[references/models.md](references/models.md) describes.
diff --git a/plugins/agentic-dev/skills/subagent-driven-development/references/audits.md b/plugins/agentic-dev/skills/subagent-driven-development/references/audits.md
index 42bc39f..252e6d7 100644
--- a/plugins/agentic-dev/skills/subagent-driven-development/references/audits.md
+++ b/plugins/agentic-dev/skills/subagent-driven-development/references/audits.md
@@ -11,12 +11,12 @@
 
 ## Ground rules for every audit dispatch
 
-- `model`: the auditor model from the ledger's `Models:` line ([models.md](models.md)), agent type
-  `general-purpose`. The result arrives as a notification. While it runs, touch nothing under
-  audit.
-- If the auditor model is unavailable, pick a substitute as [models.md](models.md) describes, send
-  it the same prompt and record `Audit <kind>: run on <model> (auditor model unavailable)` in the
-  ledger. Update the `Models:` line as [models.md](models.md) says.
+- Target: the auditor on the ledger's `Models:` line, dispatched as
+  [dispatch.md](dispatch.md#dispatching-to-a-target) says (an alias runs as `general-purpose`).
+  The result arrives as a notification. While it runs, touch nothing under audit.
+- If the auditor target fails, re-route it as [dispatch.md](dispatch.md#re-routing-a-role) says,
+  send the fallback the same prompt and record `Audit <kind>: run on <target> (auditor model
+  unavailable)` in the ledger.
 - Give the auditor **paths, not pastes**. It reads the spec, plan, code and diffs itself, so it audits
   what is really there and not your summary of it.
 - Say what is already decided and must not be relitigated, such as owner rulings and approved
diff --git a/plugins/agentic-dev/skills/subagent-driven-development/references/dispatch.md b/plugins/agentic-dev/skills/subagent-driven-development/references/dispatch.md
index 85c0fa1..35ff3af 100644
--- a/plugins/agentic-dev/skills/subagent-driven-development/references/dispatch.md
+++ b/plugins/agentic-dev/skills/subagent-driven-development/references/dispatch.md
@@ -2,6 +2,8 @@
 
 ## Contents
 - Choosing the model role for a task
+- Dispatching to a target
+- Re-routing a role
 - Implementer prompt contract
 - Project constraints block
 - Report contract
@@ -12,7 +14,8 @@
 ## Choosing the model role for a task
 
 This applies the roles table in SKILL.md section 2 to a single task. The ledger's `Models:` line
-turns the model role into the Agent tool's `model` value ([models.md](models.md)).
+turns the model role into a dispatch target ([models.md](models.md#the-models-line)), dispatched
+as the next section says.
 
 | The task is… | Model role |
 |---|---|
@@ -31,6 +34,39 @@ it, not the task's original complexity:
 When in doubt, pick the cheaper model role and let the escalation ladder catch failures. The
 exception is security-sensitive code, which starts at the strong model.
 
+## Dispatching to a target
+
+Read the role's target from the `Models:` line and dispatch it one of two ways:
+
+| Target | `subagent_type` | `model` |
+|---|---|---|
+| `general-purpose@<alias>` | the agent type SKILL.md's roles table names for the job | `<alias>`, always: left out, the subagent inherits the session's model |
+| an agent name, such as `glm-worker` | `<name>` | omitted: a passed alias overrides the model in the agent's file |
+
+The code mapper stays read-only, so it always runs as `Explore` on an alias: the standard role's
+target when that is an alias, otherwise its fallback. The prompt contract below applies to both
+kinds of target; an agent's own instructions do not replace it.
+
+## Re-routing a role
+
+Switch a role to its fallback, without stopping the delivery, when its target:
+
+- fails with a model error (unknown model, no access, overloaded after one retry);
+- has not reported within this bound when you next look: 20 minutes for a fast-role task, 45 for
+  a standard or strong one, 90 for an audit. Do not set timers for it. Stop the agent (TaskStop)
+  and check `git status` for partial edits before you re-dispatch;
+- returns an empty or garbled report twice in a row.
+
+Then:
+
+1. Log `Model: <role> -> <fallback> (<reason>)` and make the fallback the role's target on the
+   `Models:` line.
+2. Send the same brief to the fallback. A re-route is not a fix round and does not climb the
+   escalation ladder.
+3. Run the router for that role again ([models.md](models.md#resolving-the-roles-with-the-router))
+   so it has a new fallback, and dispatch from its answer from then on. If the fallback fails too
+   and the router has nothing left, tell the owner.
+
 ## Implementer prompt contract
 
 Every implementer prompt has these parts, in this order. Implementers start with no context, so
diff --git a/plugins/agentic-dev/skills/subagent-driven-development/references/ledger.md b/plugins/agentic-dev/skills/subagent-driven-development/references/ledger.md
index 40df936..7a9aca6 100644
--- a/plugins/agentic-dev/skills/subagent-driven-development/references/ledger.md
+++ b/plugins/agentic-dev/skills/subagent-driven-development/references/ledger.md
@@ -43,7 +43,7 @@ Plan: docs/plans/2026-10-13-session-resume-plan.md
 Class: architectural   Branch: feat/session-resume
 Repos: ~/src/server @ 1a2b3c4, ~/src/client @ 5d6e7f8
 Budget: 25 dispatches / 3 audits   Used: 9 / 3
-Models: auditor=<value>  strong=<value>  standard=<value>  fast=<value>
+Models: auditor=general-purpose@fable (claude-fable-5-2[1m]; fallback astra-auditor)  strong=general-purpose@opus (claude-opus-5-5[1m]; fallback general-purpose@fable)  standard=glm-worker (claude-glm-5.3; fallback general-purpose@sonnet)  fast=general-purpose@haiku (claude-haiku-5-5[1m]; fallback qwen-worker)
 
 ## Lifecycle
 - [x] 1. Explore and brainstorm; class stated to the owner; model roles resolved
@@ -62,6 +62,8 @@ Task 1: dispatched (mechanical implementer, fast model, BASE 1a2b3c4)
 Task 1: reviewed by controller (clean)
 Task 1: complete (9f8e7d6, review clean)
 Task 2: dispatched (implementer, standard model, BASE 9f8e7d6)
+Model: standard -> glm-worker (model error: sonnet overloaded after one retry)
+Task 2: dispatched (implementer, standard model, BASE 9f8e7d6)
 Task 2: reviewed by controller (2 Important -> fix round 1)
 Task 2: fix round 1 sent (same implementer)
 Task 2: complete (4c5d6e7, review clean after 1 fix round)
@@ -96,8 +98,8 @@ the rest during recovery. Add a `Plan:` header line once the plan exists, fill i
 
 1. Find the workspace: `ls .delivery/` in the repo, or search for `progress.md` files.
 2. Read `progress.md` in full. The header names the spec, the plan and the resolved models, and
-   the lifecycle shows the phase. Keep dispatching with the models on the `Models:` line. If
-   it still shows `<value>` placeholders, resolve the roles again with [models.md](models.md)
+   the lifecycle shows the phase. Keep dispatching to the targets on the `Models:` line. If
+   it still shows `<target>` placeholders, resolve the roles again with [models.md](models.md)
    before any dispatch.
 3. Check each repo's `git log --oneline <base>..HEAD` against the ledger:
    - a commit with no `complete` line means the task finished but was never reviewed, so
diff --git a/plugins/agentic-dev/skills/subagent-driven-development/scripts/init-workspace.sh b/plugins/agentic-dev/skills/subagent-driven-development/scripts/init-workspace.sh
index 059f42a..b1a7c9c 100755
--- a/plugins/agentic-dev/skills/subagent-driven-development/scripts/init-workspace.sh
+++ b/plugins/agentic-dev/skills/subagent-driven-development/scripts/init-workspace.sh
@@ -49,7 +49,7 @@ else
 Class: ${class:-<spike|bounded|architectural>}   Branch: ${branch:-<detached>}
 Repos: $root @ $base
 Budget: <dispatches> dispatches / <audits> audits   Used: 0 / 0
-Models: auditor=<value>  strong=<value>  standard=<value>  fast=<value>   (resolve with references/models.md)
+Models: auditor=<target>  strong=<target>  standard=<target>  fast=<target>   (resolve with the model-router agent, see references/models.md)
 Created: $(date +%F)
 
 ## Lifecycle
```
Run: `grep -rln 'general-purpose@' plugins/agentic-dev/skills/subagent-driven-development plugins/agentic-dev/agents | sort`
Expected:
```
plugins/agentic-dev/agents/model-router.md
plugins/agentic-dev/skills/subagent-driven-development/references/dispatch.md
plugins/agentic-dev/skills/subagent-driven-development/references/ledger.md
plugins/agentic-dev/skills/subagent-driven-development/references/models.md
```

Run: `grep -rn "<value>" plugins/agentic-dev/skills/subagent-driven-development`
Expected: no output (the old placeholder is gone everywhere).

Run: `grep -n '^## ' plugins/agentic-dev/skills/subagent-driven-development/references/models.md`
Expected: Contents, The four model roles, Resolving the roles with the router, The Models line,
Resolving by hand, Keeping this file current.

Run, in a throwaway repo with one commit under `~/.cache/vocdoni-skills/`:
`bash plugins/agentic-dev/skills/subagent-driven-development/scripts/init-workspace.sh <repo>/docs/plans/2026-11-30-x-plan.md && grep '^Models:' <repo>/.delivery/2026-11-30-x/progress.md`
Expected: `Models: auditor=<target>  strong=<target>  standard=<target>  fast=<target>   (resolve with the model-router agent, see references/models.md)`

Run: `npm test && node .github/scripts/check-release.mjs`
Expected: `# tests 61`, `# pass 61`, `# fail 0`, then `ok: @vocdoni/skills@0.5.3, 10 marketplace entries, 12 skills`.

Step 3: commit
`git commit -m "feat(agentic-dev): resolve model roles with the model-router and re-route failed models" -- plugins/agentic-dev/skills/subagent-driven-development/SKILL.md plugins/agentic-dev/skills/subagent-driven-development/references/models.md plugins/agentic-dev/skills/subagent-driven-development/references/dispatch.md plugins/agentic-dev/skills/subagent-driven-development/references/audits.md plugins/agentic-dev/skills/subagent-driven-development/references/ledger.md plugins/agentic-dev/skills/subagent-driven-development/scripts/init-workspace.sh`

Interfaces this task provides to later tasks: none beyond the files.

### Task 5: version bump, README and changeset
Model: fast   Repo: /volumes/repos/vocdoni/skills   Files: `plugins/agentic-dev/.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `README.md`, `.changeset/agentic-dev-model-router.md`
Goal: ship the router as agentic-dev 0.4.0 in both manifests, say in the README what it is and that
an npx install lacks it, and add the npm changeset. Serves A5 and A6.
Patch: .delivery/2026-11-30-agentic-dev-model-router/patches/task-5.patch

Step 1: apply this diff
```diff
diff --git a/.claude-plugin/marketplace.json b/.claude-plugin/marketplace.json
index 08074b3..b1743e9 100644
--- a/.claude-plugin/marketplace.json
+++ b/.claude-plugin/marketplace.json
@@ -40,7 +40,7 @@
       "name": "agentic-dev",
       "source": "./plugins/agentic-dev",
       "description": "Run non-trivial engineering work as a controlled delivery: sized work, audited spec and plan, subagents implementing task by task, every diff reviewed, a strict gate audit before merge, and releases only on the owner's OK. A SessionStart hook makes the model load it without being asked.",
-      "version": "0.3.1",
+      "version": "0.4.0",
       "category": "engineering",
       "tags": ["subagents", "orchestration", "planning", "code-review", "audit", "workflow"],
       "license": "AGPL-3.0-or-later",
diff --git a/README.md b/README.md
index da3f65a..2c4c5a1 100644
--- a/README.md
+++ b/README.md
@@ -91,6 +91,8 @@ Tooling we use internally for our own development workflow. Nothing stops you fr
 
 The plugin also installs a **SessionStart hook** so the model loads the skill on its own for feature, refactor, protocol, migration, multi-repo, deploy and benchmark work, and resumes any unfinished `.delivery/` ledger in the current repo. The hook is Claude Code-only; an npx install gets the skill, which still triggers from its description.
 
+A **`model-router` agent** resolves the skill's four model roles from what can be dispatched right now (gateway models, alias targets and agent files, listed by `scripts/model-inventory.sh`), classifies each model with `references/model-catalog.md`, and gives every role a fallback. The router is a Claude Code plugin agent; an npx install gets the skill, the scripts and the catalog but not the agent, and resolves the roles by hand.
+
 ### 💬 `vocdoni-comments` — code comments
 
 | Skill      | What it covers |
diff --git a/plugins/agentic-dev/.claude-plugin/plugin.json b/plugins/agentic-dev/.claude-plugin/plugin.json
index 17a5783..60a0a32 100644
--- a/plugins/agentic-dev/.claude-plugin/plugin.json
+++ b/plugins/agentic-dev/.claude-plugin/plugin.json
@@ -1,7 +1,7 @@
 {
   "name": "agentic-dev",
-  "version": "0.3.1",
-  "description": "A controlled way to run non-trivial engineering work with Claude Code. The subagent-driven-development skill sizes the work, writes and audits a spec and plan, delegates implementation to subagents task by task, reviews every diff, runs a strict whole-branch gate audit, then merges and releases only with the owner's explicit OK. Ships audit and dispatch prompt templates, spec and plan templates, a ledger that survives context compaction, and scripts that generate per-task briefs. A SessionStart hook tells the model when to load the skill without being asked, and flags unfinished deliveries in the current repo.",
+  "version": "0.4.0",
+  "description": "A controlled way to run non-trivial engineering work with Claude Code. The subagent-driven-development skill sizes the work, writes and audits a spec and plan, delegates implementation to subagents task by task, reviews every diff, runs a strict whole-branch gate audit, then merges and releases only with the owner's explicit OK. Ships audit and dispatch prompt templates, spec and plan templates, a ledger that survives context compaction, and scripts that generate per-task briefs. A SessionStart hook tells the model when to load the skill without being asked, and flags unfinished deliveries in the current repo. A model-router agent resolves the auditor, strong, standard and fast model roles from the models and agents available at the time, with a fallback for each.",
   "author": {
     "name": "Vocdoni",
     "url": "https://vocdoni.io"
```
Step 2: write `.changeset/agentic-dev-model-router.md`
```markdown
---
"@vocdoni/skills": minor
---

agentic-dev 0.4.0 adds a `model-router` agent that resolves the four model roles (auditor, strong, standard, fast) from the models and agents available when a delivery starts, with a reason and a fallback for each, and re-routes a role when its model fails, times out or returns empty reports. `scripts/model-inventory.sh` lists gateway models, what each alias resolves to and the installed agent files, and `references/model-catalog.md` records which model families may fill which role. An npx install gets the skill, the script and the catalog; the agent is Claude Code plugin-only.
```
Run: `node .github/scripts/check-release.mjs && grep -n '"version": "0.4.0"' plugins/agentic-dev/.claude-plugin/plugin.json .claude-plugin/marketplace.json`
Expected: `ok: @vocdoni/skills@0.5.3, 10 marketplace entries, 12 skills`, then one match in each file.

Run: `npm run lint -- --offline && npm test`
Expected: the listing shows `agentic-dev  (1 skill)`; `# tests 61`, `# pass 61`, `# fail 0`.

Step 3: commit
`git add .changeset/agentic-dev-model-router.md && git commit -m "chore(agentic-dev): bump version to 0.4.0" -- plugins/agentic-dev/.claude-plugin/plugin.json .claude-plugin/marketplace.json README.md .changeset/agentic-dev-model-router.md`

Interfaces this task provides to later tasks: none.

## Merge and release
1. Full suites, from the repo root on `feat/agentic-dev-model-router`:
   - `npm run lint -- --offline` → lists `agentic-dev  (1 skill)`, no broken plugins.
   - `node .github/scripts/check-release.mjs` → `ok: @vocdoni/skills@0.5.3, 10 marketplace entries, 12 skills`.
   - `npm test` → `# tests 61`, `# pass 61`, `# fail 0` (55 before this branch, 6 new).
   - `npm ci && npx changeset status` → `@vocdoni/skills` with a minor bump.
   - Smoke on the owner's machine: `bash plugins/agentic-dev/skills/subagent-driven-development/scripts/model-inventory.sh` prints
     `Gateway models (live)` within 5 s; today it flags `fable` as `STALE: lags claude-fable-5-2[1m]`.
2. Merge order: one repo. `feat/agentic-dev-model-router` → `main` through a PR. The branch base
   is `b3e0221` plus the plan commit `2a00429`; the five patches also apply cleanly on `1704730`.
3. Release: the plugin version (0.4.0 in `plugin.json` and `marketplace.json`) ships to marketplace
   users when the PR merges. For npm, the changeset makes the Release workflow open or update
   `chore(release): version @vocdoni/skills`; merging that PR publishes through trusted
   publishing (CONTRIBUTING.md, "Publishing to npm"). Never run `npm publish` by hand.
4. **Owner OK required before:** pushing the branch; opening the PR; merging it to `main`;
   merging the release PR.
5. Post-release checks: after `claude plugin marketplace update vocdoni` and
   `claude plugin update agentic-dev@vocdoni`, a new session lists `agentic-dev:model-router` among
   the Agent tool's agent types. Dispatch it with the prompt in models.md and check that it returns
   one `Models:` line in the grammar, a four-row table and a fallback per role.
