// Claude API access for employee dialogue (optional). The player's own API key stays in this browser only
// (localStorage, never in saves or settings exports) and requests go straight from the browser to Anthropic with the
// official SDK (loaded on first use, so players without a key never download it).
export const AI_MODELS = [
  { id: "claude-haiku-5-5", ko: "Claude Haiku 5.5 — 기본 · 빠르고 저렴" },
  { id: "claude-sonnet-5-6", ko: "Claude Sonnet 5.6 — 더 섬세함 · 약 20배 비용" },
  { id: "claude-opus-5-6", ko: "Claude Opus 5.6 — 가장 똑똑함 · 약 40배 비용 · 느림" },
];
export const AI_DEFAULT_MODEL = "claude-haiku-5-5";
const KEY = "lcfan.aikey";

export function getAiKey() { try { return localStorage.getItem(KEY) || ""; } catch { return ""; } }
export function setAiKey(k) { try { if (k) localStorage.setItem(KEY, k.trim()); else localStorage.removeItem(KEY); } catch { /* storage off */ } client = null; }

let client = null, clientKey = "", sdk = null;
async function getClient() {
  const key = getAiKey(); if (!key) return null;
  if (client && clientKey === key) return client;
  sdk = sdk || (await import("@anthropic-ai/sdk"));
  // browser use: the key is the player's own, typed into this page and kept on this device
  client = new sdk.default({ apiKey: key, dangerouslyAllowBrowser: true, maxRetries: 1, timeout: 15000 });
  clientKey = key;
  return client;
}

// one structured request: returns the parsed object, or { error } (auth / rate / other), or null (no usable output)
export async function askJson({ model = AI_DEFAULT_MODEL, system, user, schema, maxTokens = 400 }) {
  if (globalThis.__aiMock) return globalThis.__aiMock({ model, system, user, schema, maxTokens });   // tests stand in for the API
  let c;
  try { c = await getClient(); } catch { return { error: "load" }; }
  if (!c) return { error: "nokey" };
  const { jsonSchemaOutputFormat } = await import("@anthropic-ai/sdk/helpers/json-schema");
  const params = {
    model, max_tokens: maxTokens, system,
    cache_control: { type: "ephemeral" },   // the long, fixed system prompt is reused by every request
    messages: [{ role: "user", content: user }],
    output_config: { format: jsonSchemaOutputFormat(schema), effort: "low" },   // short lines: low effort is plenty
  };
  if (model.startsWith("claude-haiku")) params.thinking = { type: "disabled" };   // Haiku 5.5 may skip thinking at effort ≤ high (faster replies)
  try {
    const r = await c.messages.parse(params);
    if (r.stop_reason !== "end_turn") return null;   // refusal, cut off, schema failure → built-in lines instead
    return r.parsed_output ?? null;
  } catch (e) {
    const A = sdk?.default;
    if (A && e instanceof A.AuthenticationError) return { error: "auth" };
    if (A && e instanceof A.PermissionDeniedError) return { error: "auth" };
    if (A && e instanceof A.RateLimitError) return { error: "rate" };
    if (A && e instanceof A.NotFoundError) return { error: "model" };
    return { error: "other" };
  }
}
