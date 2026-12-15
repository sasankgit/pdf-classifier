import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppShell from '../components/AppShell.jsx';
import StorageMeter from '../components/StorageMeter.jsx';
import { api } from '../api/client.js';

export default function Home() {
  const navigate = useNavigate();
  const fileInput = useRef();
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);

  async function handleFiles(e) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    setUploadResult(null);
    try { setUploadResult(await api.uploadFiles(files)); }
    catch (err) { setUploadResult({ error: err.message }); }
    finally { setUploading(false); if (fileInput.current) fileInput.current.value = ''; }
  }

  return (
    <AppShell>
      <section className="mb-8 max-w-2xl">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#668a70]">Research workspace</p>
        <h1 className="text-3xl font-semibold tracking-tight text-[#23372c] sm:text-[2.5rem]">Bring your papers together.</h1>
        <p className="mt-3 text-base leading-7 text-[#758279]">Upload PDFs, organize a reading batch, and review model assisted screening in one place.</p>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(280px,0.8fr)]">
        <section className="rounded-2xl border border-[#e5ebe4] bg-white p-6 shadow-[0_8px_24px_rgba(35,55,44,0.035)] sm:p-8">
          <div className="mb-6">
            <h2 className="text-lg font-semibold text-[#2b4033]">Upload a batch</h2>
            <p className="mt-1 text-sm text-[#849087]">Choose multiple PDF files or a ZIP archive containing PDFs.</p>
          </div>
          <button type="button" onClick={() => fileInput.current?.click()} disabled={uploading} className="group flex min-h-56 w-full flex-col items-center justify-center rounded-xl border border-dashed border-[#bfd2c2] bg-[#f8fbf7] px-5 py-8 text-center transition hover:border-[#83a98c] hover:bg-[#f3f8f2] disabled:opacity-60">
            <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e6f0e6] text-[#4c805b] transition group-hover:scale-105">
              <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6" aria-hidden="true"><path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 14.5v3.75A1.75 1.75 0 0 0 6.75 20h10.5A1.75 1.75 0 0 0 19 18.25V14.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </span>
            <span className="text-sm font-semibold text-[#365c40]">{uploading ? 'Uploading and processing…' : 'Select files to upload'}</span>
            <span className="mt-1 text-sm text-[#89958c]">PDF or ZIP · multiple files supported</span>
            <span className="mt-5 rounded-lg border border-[#dce6dc] bg-white px-3.5 py-2 text-sm font-medium text-[#55705b] shadow-sm">Browse files</span>
          </button>
          <input ref={fileInput} type="file" multiple accept=".pdf,.zip,application/pdf,application/zip" onChange={handleFiles} className="sr-only" aria-label="Choose PDF or ZIP files" />

          {uploadResult && !uploadResult.error && <div className="mt-6 rounded-xl border border-[#e4ebe3] bg-[#fbfcfa] p-4 text-sm">
            <p className="font-medium text-[#395d43]">Added {uploadResult.accepted} of {uploadResult.total} files to your library.</p>
            <ul className="mt-3 max-h-48 space-y-2 overflow-y-auto">
              {uploadResult.results.map((r, i) => <li key={`${r.name}-${i}`} className="flex justify-between gap-4 border-t border-[#edf0eb] pt-2"><span className="truncate text-[#66756b]">{r.name}</span><span className={`shrink-0 ${r.status === 'accepted' ? 'text-[#4f8059]' : 'text-[#ad8550]'}`}>{r.status}{r.reason ? ` · ${r.reason}` : ''}</span></li>)}
            </ul>
          </div>}
          {uploadResult?.error && <p role="alert" className="mt-5 rounded-lg bg-[#fff4f1] px-4 py-3 text-sm text-[#a15445]">{uploadResult.error}</p>}
        </section>

        <aside className="space-y-5">
          <section className="rounded-2xl border border-[#e5ebe4] bg-white p-6 shadow-[0_8px_24px_rgba(35,55,44,0.035)]">
            <div className="mb-4 flex items-start justify-between"><div><h2 className="text-base font-semibold text-[#2b4033]">Storage</h2><p className="mt-1 text-sm text-[#89948c]">Your workspace capacity</p></div><span className="rounded-lg bg-[#eff5ef] px-2.5 py-1 text-xs font-medium text-[#56775c]">PDF archive</span></div>
            <StorageMeter />
          </section>
          <section className="rounded-2xl border border-[#e5ebe4] bg-[#eef5ed] p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#64816a]">Next step</p>
            <h2 className="mt-2 text-lg font-semibold text-[#2d4935]">Ready to screen?</h2>
            <p className="mt-2 text-sm leading-6 text-[#6f8372]">Pick an upload batch, choose the models, and follow results as they come in.</p>
            <button onClick={() => navigate('/classification')} className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#477852] px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-[#3b6847]">Open classification <span aria-hidden="true">→</span></button>
          </section>
          <button onClick={() => navigate('/dashboard')} className="flex w-full items-center justify-between rounded-xl border border-[#e5ebe4] bg-white px-5 py-4 text-left transition hover:border-[#cbd9cb]">
            <span><span className="block text-sm font-semibold text-[#3b5041]">Browse your library</span><span className="mt-1 block text-xs text-[#8a958d]">View, filter, and manage PDF records</span></span><span className="text-lg text-[#79927e]" aria-hidden="true">↗</span>
          </button>
        </aside>
      </div>
    </AppShell>
  );
}
