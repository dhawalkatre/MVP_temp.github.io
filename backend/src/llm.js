import { llmSystemPrompt } from './schemas.js';

const providers = {
  openai: {
    url: 'https://api.openai.com/v1/chat/completions',
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
    body: (model, prompt) => ({ model, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: llmSystemPrompt }, { role: 'user', content: prompt }] }),
    pick: (json) => json.choices?.[0]?.message?.content
  },
  anthropic: {
    url: 'https://api.anthropic.com/v1/messages',
    headers: (key) => ({ 'x-api-key': key, 'anthropic-version': '2023-06-01' }),
    body: (model, prompt) => ({ model, max_tokens: 700, system: llmSystemPrompt, messages: [{ role: 'user', content: prompt }] }),
    pick: (json) => json.content?.[0]?.text
  }
};

export async function generateSuggestionsWithLLM({ part, technique, fallback }) {
  const provider = process.env.LLM_PROVIDER;
  const apiKey = process.env.LLM_API_KEY;
  if (!provider || !apiKey || !providers[provider]) return null;

  const model = process.env.LLM_MODEL || (provider === 'openai' ? 'gpt-4o-mini' : 'claude-3-5-haiku-latest');
  const prompt = `Part:${JSON.stringify(part)} Technique:${technique} Fallback:${JSON.stringify(fallback)} Return strict JSON schema.`;
  try {
    const cfg = providers[provider];
    const res = await fetch(cfg.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...cfg.headers(apiKey) },
      body: JSON.stringify(cfg.body(model, prompt))
    });
    if (!res.ok) return null;
    const text = cfg.pick(await res.json());
    return JSON.parse(text);
  } catch {
    return null;
  }
}
