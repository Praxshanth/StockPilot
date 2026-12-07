// LLM integration layer. Supports Anthropic (Claude) and OpenAI via plain HTTPS; returns parsed JSON.
// When no API key is configured the agent runs on its deterministic rules engine instead.
const TIMEOUT_MS = Number(process.env.LLM_TIMEOUT_MS || 60000);

export function llmProvider() {
  if (process.env.LLM_PROVIDER === 'rules') return null;
  if (process.env.ANTHROPIC_API_KEY) return { name: 'anthropic', model: process.env.ANTHROPIC_MODEL || 'claude-opus-5-5' };
  if (process.env.OPENAI_API_KEY) return { name: 'openai', model: process.env.OPENAI_MODEL || 'gpt-4.1-mini' };
  return null;
}

export function modeLabel() {
  const p = llmProvider();
  return p ? `llm:${p.name}/${p.model}` : 'rules';
}

export async function completeJSON({ system, user, maxTokens = 2000 }) {
  const p = llmProvider();
  if (!p) throw new Error('No LLM provider configured');
  let text;

  if (p.name === 'anthropic') {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({ model: p.model, max_tokens: maxTokens, system, messages: [{ role: 'user', content: user }] }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`Anthropic API ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const data = await res.json();
    text = data.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  } else {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({
        model: p.model,
        max_tokens: maxTokens,
        response_format: { type: 'json_object' },
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`OpenAI API ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const data = await res.json();
    text = data.choices[0].message.content;
  }
  return parseJSON(text);
}

function parseJSON(text) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('LLM response contained no JSON object');
  return JSON.parse(text.slice(start, end + 1));
}
