import { useEffect, useState } from 'react';
import BulkList from '../components/BulkList.jsx';
import RunOptionsPanel from '../components/RunOptionsPanel.jsx';
import LiveRunView from '../components/LiveRunView.jsx';
import AppShell from '../components/AppShell.jsx';
import { api } from '../api/client.js';

export default function Classification() {
  const [bulks, setBulks] = useState([]);
  const [selectedBulk, setSelectedBulk] = useState(null);
  const [showPanel, setShowPanel] = useState(false);
  const [runId, setRunId] = useState(null);

  useEffect(() => { api.getBulks().then(setBulks).catch(() => {}); }, []);

  async function handleStart(preset, config) {
    setShowPanel(false);
    const { runId: nextRunId } = await api.startClassification({ bulkId: selectedBulk.id, preset, config });
    setRunId(nextRunId);
  }

  return <AppShell>
    <section className="mb-8">
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#668a70]">Screening workspace</p>
      <h1 className="text-3xl font-semibold tracking-tight text-[#23372c] sm:text-[2.5rem]">Classification</h1>
      <p className="mt-3 max-w-2xl text-base leading-7 text-[#758279]">Choose a PDF batch and set up a screening run. Results stream into the workspace while models process each paper.</p>
    </section>

    <div className="grid items-start gap-6 lg:grid-cols-[minmax(290px,0.82fr)_minmax(0,1.7fr)]">
      <section className="rounded-2xl border border-[#e5ebe4] bg-white p-5 shadow-[0_8px_24px_rgba(35,55,44,0.035)] sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="text-base font-semibold text-[#2b4033]">Upload batches</h2><p className="mt-1 text-sm text-[#89948c]">Select one to screen</p></div><span className="rounded-full bg-[#f0f5ef] px-2.5 py-1 text-xs font-medium text-[#64816a]">{bulks.length}</span></div>
        <BulkList bulks={bulks} selectedId={selectedBulk?.id} onSelect={(b) => { setSelectedBulk(b); setRunId(null); }} />
      </section>

      <section className="min-h-[330px] rounded-2xl border border-[#e5ebe4] bg-white p-5 shadow-[0_8px_24px_rgba(35,55,44,0.035)] sm:p-7">
        {selectedBulk ? <>
          <div className="flex flex-col justify-between gap-5 border-b border-[#edf0eb] pb-6 sm:flex-row sm:items-center">
            <div><p className="text-xs font-semibold uppercase tracking-[0.13em] text-[#78927d]">Selected batch</p><h2 className="mt-2 text-xl font-semibold text-[#2b4033]">{selectedBulk.label || `${selectedBulk.file_count} PDF${selectedBulk.file_count === 1 ? '' : 's'}`}</h2><p className="mt-1 text-sm text-[#89948c]">{selectedBulk.file_count} accepted · uploaded {new Date(selectedBulk.uploaded_at).toLocaleString()}</p></div>
            <button onClick={() => setShowPanel(true)} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#477852] px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-[#3b6847]">Set up a run <span aria-hidden="true">→</span></button>
          </div>
          {runId ? <div className="pt-6"><LiveRunView runId={runId} /></div> : <div className="flex min-h-48 flex-col items-center justify-center py-8 text-center"><span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#eff5ef] text-[#64856b]"><svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true"><path d="M7 4.75h10A2.25 2.25 0 0 1 19.25 7v10A2.25 2.25 0 0 1 17 19.25H7A2.25 2.25 0 0 1 4.75 17V7A2.25 2.25 0 0 1 7 4.75Z" stroke="currentColor" strokeWidth="1.5"/><path d="m8 15 2.5-3 2 2 1.5-2 2 3H8Z" fill="currentColor"/></svg></span><p className="mt-3 text-sm font-medium text-[#52685a]">Your run results will appear here</p><p className="mt-1 text-sm text-[#96a098]">Set up a run to begin screening this batch.</p></div>}
        </> : <div className="flex min-h-[280px] flex-col items-center justify-center text-center"><span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#f1f4f0] text-[#8a9a8c]"><svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true"><path d="M5 6.75A1.75 1.75 0 0 1 6.75 5h10.5A1.75 1.75 0 0 1 19 6.75v10.5A1.75 1.75 0 0 1 17.25 19H6.75A1.75 1.75 0 0 1 5 17.25V6.75Z" stroke="currentColor" strokeWidth="1.5"/><path d="M8 9h8M8 12h8M8 15h5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg></span><h2 className="mt-4 text-base font-semibold text-[#405547]">Choose an upload batch</h2><p className="mt-1 max-w-sm text-sm leading-6 text-[#909b92]">Your recent batches are listed on the left. Select one to configure a classification run.</p></div>}
      </section>
    </div>
    {showPanel && <RunOptionsPanel onStart={handleStart} onClose={() => setShowPanel(false)} />}
  </AppShell>;
}
