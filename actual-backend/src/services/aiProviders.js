const MODEL_TIMEOUT_MS = Number(process.env.MODEL_TIMEOUT_MS || 60000);

// --- Gemini key queue -------------------------------------------------
// 3 keys rotate like a queue. A key that comes back rate-limited (429) is
// moved to the back of the queue and the next key is tried immediately.
const geminiKeyQueue = [
  process.env.GEMINI_API_KEY_1,
  process.env.GEMINI_API_KEY_2,
  process.env.GEMINI_API_KEY_3
].filter(Boolean);

function rotateGeminiKeyToBack() {
  const key = geminiKeyQueue.shift();
  geminiKeyQueue.push(key);
}

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function buildRecordText(record) {
  return {
    id: record.id,
    title: record.title || 'N/A',
    authors: record.authors || 'N/A',
    published: record.published_date || 'N/A',
    doi: record.doi || 'N/A',
    abstract: record.abstract || 'N/A'
  };
}

function buildBatchPrompt(systemPrompt, records) {
  return [
    { role: 'system', content: systemPrompt },
    {
      role: 'user',
      content: `Classify each record independently. Return only a JSON array of decisions, in the same order as the records below. Use exactly one string per record: "Include", "Exclude", or "Uncertain". Do not include explanations or record IDs.\n\nRecords:\n${JSON.stringify(records.map(buildRecordText))}`
    }
  ];
}

function normalizeDecision(value) {
  const normalized = String(value || '').trim().toLowerCase();
  if (normalized === 'include') return 'Include';
  if (normalized === 'exclude') return 'Exclude';
  if (normalized === 'uncertain') return 'Uncertain';
  return null;
}

function parseBatchDecisions(text, records) {
  const cleaned = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const start = cleaned.indexOf('[');
  const end = cleaned.lastIndexOf(']');
  if (start < 0 || end < start) throw new Error('Model returned invalid batch JSON');
  let parsed;
  try { parsed = JSON.parse(cleaned.slice(start, end + 1)); }
  catch { throw new Error('Model returned invalid batch JSON'); }
  if (!Array.isArray(parsed)) throw new Error('Model returned invalid batch JSON');

  const decisions = new Map();
  if (parsed.length === records.length && parsed.every(item => typeof item === 'string')) {
    parsed.forEach((item, index) => {
      const decision = normalizeDecision(item);
      if (decision) decisions.set(records[index].id, decision);
    });
  } else {
    // Accept the earlier id-tagged response format for compatibility.
    const expectedIds = new Set(records.map(record => record.id));
    for (const item of parsed) {
      if (!expectedIds.has(item?.id)) continue;
      const decision = normalizeDecision(item.decision);
      if (decision) decisions.set(item.id, decision);
    }
  }
  if (decisions.size !== records.length) throw new Error('Model returned an incomplete batch; retrying');
  return decisions;
}

function parseDecision(text) {
  const t = (text || '').trim().toLowerCase();
  if (t.startsWith('include')) return 'Include';
  if (t.startsWith('exclude')) return 'Exclude';
  if (t.startsWith('uncertain')) return 'Uncertain';
  if (t.includes('include')) return 'Include';
  if (t.includes('exclude')) return 'Exclude';
  return 'Uncertain';
}

// --- OpenRouter ---------------------------------------------------------
async function callOpenRouterBatch(model, systemPrompt, records) {
  const res = await withTimeout(
    fetch(`${process.env.OPENROUTER_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ model, messages: buildBatchPrompt(systemPrompt, records), max_tokens: 96 })
    }),
    MODEL_TIMEOUT_MS,
    `openrouter:${model}`
  );

  if (res.status === 429) {
    const err = new Error(`openrouter rate limited: ${model}`);
    err.rateLimited = true;
    err.statusCode = res.status;
    throw err;
  }
  if (!res.ok) {
    const err = new Error(`openrouter error ${res.status}: ${await res.text()}`);
    err.statusCode = res.status;
    throw err;
  }

  const json = await res.json();
  const text = json.choices?.[0]?.message?.content || '';
  return { decisions: parseBatchDecisions(text, records), raw: text };
}

// --- Gemini (rotates across up to 3 keys) -------------------------------
async function callGeminiBatch(model, systemPrompt, records, attemptsLeft = geminiKeyQueue.length) {
  if (geminiKeyQueue.length === 0) throw new Error('No Gemini API keys configured');
  if (attemptsLeft <= 0) throw new Error('All Gemini keys are currently rate limited');

  const key = geminiKeyQueue[0];
  const prompt = buildBatchPrompt(systemPrompt, records)
    .map(m => `${m.role.toUpperCase()}: ${m.content}`)
    .join('\n\n');

  try {
    const res = await withTimeout(
      fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
        }
      ),
      MODEL_TIMEOUT_MS,
      `gemini:${model}`
    );

    if (res.status === 429) {
      rotateGeminiKeyToBack();
      return callGeminiBatch(model, systemPrompt, records, attemptsLeft - 1);
    }
    if (!res.ok) {
      const err = new Error(`gemini error ${res.status}: ${await res.text()}`);
      err.statusCode = res.status;
      throw err;
    }

    const json = await res.json();
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text || '';
    return { decisions: parseBatchDecisions(text, records), raw: text };
  } catch (e) {
    if (e.message?.includes('timed out')) {
      rotateGeminiKeyToBack();
      if (attemptsLeft > 1) return callGeminiBatch(model, systemPrompt, records, attemptsLeft - 1);
    }
    throw e;
  }
}

// --- Unified dispatch -----------------------------------------------------
// provider: 'openrouter' | 'gemini'
async function callModelBatch(provider, model, systemPrompt, records) {
  if (provider === 'gemini') return callGeminiBatch(model, systemPrompt, records);
  return callOpenRouterBatch(model, systemPrompt, records);
}

async function listOpenRouterModels() {
  const res = await fetch(`${process.env.OPENROUTER_BASE_URL}/models`, {
    headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}` }
  });
  if (!res.ok) throw new Error('Failed to fetch OpenRouter models');
  const json = await res.json();
  return (json.data || []).map(m => ({ id: m.id, name: m.name || m.id }));
}

// Keep the picker on the current Flash model confirmed by the Gemini API.
function listGeminiFreeModels() {
  return [{ id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash · free tier' }];
}

module.exports = {
  callModelBatch,
  callOpenRouterBatch,
  callGeminiBatch,
  listOpenRouterModels,
  listGeminiFreeModels,
  parseDecision
};
