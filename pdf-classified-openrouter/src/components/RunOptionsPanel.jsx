import { useEffect, useState } from 'react';
import { api } from '../api/client.js';

const PRESETS = [
  { id: 'standard', label: 'Standard (Claude + ChatGPT + Gemini)' },
  { id: '2_model_pick', label: '2 Model Pick' },
  { id: '3_model_pick', label: '3 Model Pick' },
  { id: 'single_model_pick', label: 'Single Model Pick' },
  { id: 'auto_fallback_chain', label: 'Auto Fallback Chain' }
];

function ModelPicker({ label, value, onChange, openrouterModels, geminiModels }) {
  const provider = value?.provider || 'openrouter';
  const model = value?.model || '';

  return (
    <div className="space-y-2.5 rounded-xl border border-[#e5ebe4] bg-[#fbfcfa] p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-[#74877a]">{label}</p>
      <select
        className="w-full rounded-lg border border-[#dfe7df] bg-white px-3 py-2 text-sm text-[#536458] outline-none focus:border-[#85a88a]"
        value={provider}
        onChange={(e) => onChange({ provider: e.target.value, model: '' })}
      >
        <option value="openrouter">OpenRouter</option>
        <option value="gemini">Gemini (free)</option>
      </select>
      <select
        className="w-full rounded-lg border border-[#dfe7df] bg-white px-3 py-2 text-sm text-[#536458] outline-none focus:border-[#85a88a]"
        value={model}
        onChange={(e) => onChange({ provider, model: e.target.value })}
      >
        <option value="">Select model…</option>
        {(provider === 'openrouter' ? openrouterModels : geminiModels).map((m) => (
          <option key={m.id} value={m.id}>{m.name}</option>
        ))}
      </select>
    </div>
  );
}

export default function RunOptionsPanel({ onStart, onClose }) {
  const [preset, setPreset] = useState('standard');
  const [chainLength, setChainLength] = useState(3);
  const [models, setModels] = useState([]);
  const [openrouterModels, setOpenrouterModels] = useState([]);
  const [geminiModels, setGeminiModels] = useState([]);

  useEffect(() => {
    api.getOpenRouterModels().then(setOpenrouterModels).catch(() => setOpenrouterModels([]));
    api.getGeminiModels().then(setGeminiModels).catch(() => setGeminiModels([]));
  }, []);

  const pickerCount =
    preset === '2_model_pick' ? 2 :
    preset === '3_model_pick' ? 3 :
    preset === 'single_model_pick' ? 1 :
    preset === 'auto_fallback_chain' ? chainLength : 0;

  function updateModel(idx, val) {
    const next = [...models];
    next[idx] = val;
    setModels(next);
  }

  function handleStart() {
    if (preset === 'standard') {
      onStart(preset, {});
      return;
    }
    const chosen = models.slice(0, pickerCount).filter(m => m?.model);
    if (chosen.length < pickerCount) {
      alert('Please select a model for every column.');
      return;
    }
    if (preset === 'auto_fallback_chain') {
      onStart(preset, { chain: chosen });
    } else {
      onStart(preset, { models: chosen.map((m, i) => ({ ...m, label: `model_${i + 1}` })) });
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#23372c]/35 p-4 backdrop-blur-[2px]">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#e6ece5] bg-white p-6 shadow-[0_24px_80px_rgba(25,45,32,0.2)] sm:p-7">
        <div className="flex justify-between items-center mb-4">
          <div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#78927d]">Run setup</p><h2 className="mt-1 text-xl font-semibold text-[#2b4033]">Classification models</h2></div>
          <button onClick={onClose} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-lg text-[#87948a] transition hover:bg-[#f1f5f0] hover:text-[#405547]">✕</button>
        </div>

        <label className="mb-2 block text-sm font-medium text-[#536458]">Screening approach</label>
        <select
          className="mb-5 w-full rounded-lg border border-[#dfe7df] bg-white px-3 py-2.5 text-sm text-[#536458] outline-none focus:border-[#85a88a]"
          value={preset}
          onChange={(e) => { setPreset(e.target.value); setModels([]); }}
        >
          {PRESETS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>

        {preset === 'standard' && (
          <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {['Claude (via OpenRouter)', 'ChatGPT (via OpenRouter)', 'Gemini (API key rotation)'].map(l => (
              <div key={l} className="rounded-xl border border-[#e5ebe4] bg-[#f8faf7] p-3 text-center text-sm text-[#647568]">{l}</div>
            ))}
          </div>
        )}

        {preset === 'auto_fallback_chain' && (
          <div className="mb-3">
            <label className="mb-2 block text-sm font-medium text-[#536458]">Chain length</label>
            <select
              className="w-full rounded-lg border border-[#dfe7df] bg-white px-3 py-2.5 text-sm text-[#536458] outline-none focus:border-[#85a88a]"
              value={chainLength}
              onChange={(e) => setChainLength(Number(e.target.value))}
            >
              <option value={3}>3 models</option>
              <option value={2}>2 models</option>
              <option value={1}>1 model</option>
            </select>
          </div>
        )}

        {pickerCount > 0 && (
          <div className={`grid gap-3 mb-4 ${pickerCount === 1 ? 'grid-cols-1' : pickerCount === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
            {Array.from({ length: pickerCount }).map((_, i) => (
              <ModelPicker
                key={i}
                label={preset === 'auto_fallback_chain' ? `Chain step ${i + 1}` : `Column ${i + 1}`}
                value={models[i]}
                onChange={(v) => updateModel(i, v)}
                openrouterModels={openrouterModels}
                geminiModels={geminiModels}
              />
            ))}
          </div>
        )}

        <button
          onClick={handleStart}
          className="w-full rounded-lg bg-[#477852] py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#3b6847]"
        >
          Start Run
        </button>
      </div>
    </div>
  );
}
