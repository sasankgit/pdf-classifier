const BASE = import.meta.env.VITE_API_BASE || 'http://localhost:4000/api';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed: ${res.status}`);
  }
  return res.json();
}

export const api = {
  getStorageUsage: () => request('/bulks/storage/usage'),
  getBulks: () => request('/bulks'),
  getBulkRecords: (bulkId) => request(`/bulks/${bulkId}/records`),

  uploadFiles: async (files) => {
    const form = new FormData();
    for (const f of files) form.append('files', f);
    const res = await fetch(`${BASE}/upload`, { method: 'POST', body: form });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Upload failed');
    return res.json();
  },

  getOpenRouterModels: () => request('/models/openrouter'),
  getGeminiModels: () => request('/models/gemini'),

  startClassification: (payload) => request('/classify/start', { method: 'POST', body: JSON.stringify(payload) }),
  cancelClassification: (runId) => request(`/classify/cancel/${runId}`, { method: 'POST' }),
  streamUrl: (runId) => `${BASE}/classify/stream/${runId}`,

  verifyPassword: (password) => request('/auth/verify', { method: 'POST', body: JSON.stringify({ password }) }),

  getRecords: (params, token) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/dashboard/records?${qs}`, { headers: token ? { 'x-dashboard-session': token } : {} });
  },
  updateRecordStatus: (id, status, token) =>
    request(`/dashboard/records/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
      headers: { 'x-dashboard-session': token }
    }),
  deleteRecord: (id, token) =>
    request(`/dashboard/records/${id}`, { method: 'DELETE', headers: { 'x-dashboard-session': token } }),

  exportXlsxUrl: () => `${BASE}/dashboard/export.xlsx`
};
