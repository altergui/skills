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

  test('a gateway that accepts and never answers falls back to the cache within the time limit', async () => {
    const fx = fixture();
    const refused = run([], fx, { ANTHROPIC_BASE_URL: 'http://127.0.0.1:9', ANTHROPIC_AUTH_TOKEN: 'secret-token' });
    assert.match(section(refused.out, 'Gateway models').header, /\(cache dated /);
    assert.ok(!refused.out.includes('secret-token'), 'the token was printed');

    const server = http.createServer(() => {});
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    try {
      const started = Date.now();
      const out = await runAsync([], fx, {
        ANTHROPIC_BASE_URL: `http://127.0.0.1:${server.address().port}`,
        ANTHROPIC_AUTH_TOKEN: 'secret-token',
      });
      const ms = Date.now() - started;
      assert.match(section(out, 'Gateway models').header, /\(cache dated /);
      assert.ok(ms >= 4500 && ms < 7000, `took ${ms} ms`);
      assert.ok(!out.includes('secret-token'), 'the token was printed');
    } finally {
      server.closeAllConnections?.();
      server.close();
    }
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
