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
