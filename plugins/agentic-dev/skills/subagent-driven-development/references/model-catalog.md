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
| GPT Astra | `claude-gpt-<n>[.<n>]-astra` | auditor; implements only cryptography or core algorithms | context, latency, cost and tool use unknown; `claude-gpt-6-astra` listed by the gateway but returned 404 model_not_found on dispatch | 6.2 > 6 | tiers owner 2026-11-30; 404 observed 2026-11-30 |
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
