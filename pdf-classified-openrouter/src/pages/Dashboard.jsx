import { useEffect, useState } from 'react';
import RecordsTable from '../components/RecordsTable.jsx';
import PasswordGate from '../components/PasswordGate.jsx';
import AppShell from '../components/AppShell.jsx';
import { api } from '../api/client.js';
import { useSession } from '../context/SessionContext.jsx';

export default function Dashboard() {
  const { token, isAuthed } = useSession();
  const [records, setRecords] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(25);
  const [sortBy, setSortBy] = useState('upload_date');
  const [dir, setDir] = useState('desc');
  const [statusFilter, setStatusFilter] = useState('');
  const [showGate, setShowGate] = useState(false);

  async function load() {
    const params = { sortBy, dir, page, pageSize };
    if (statusFilter) params.status = statusFilter;
    const result = await api.getRecords(params, token);
    setRecords(result.records);
    setTotal(result.total);
  }
  useEffect(() => { load().catch(() => {}); }, [sortBy, dir, statusFilter, page]);
  async function handleStatusChange(id, status) { await api.updateRecordStatus(id, status, token); load(); }
  async function handleDelete(id) { await api.deleteRecord(id, token); load(); }
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const selectClass = 'rounded-lg border border-[#dfe7df] bg-white px-3 py-2.5 text-sm text-[#526458] outline-none transition focus:border-[#85a88a] focus:ring-2 focus:ring-[#e4efe4]';

  return <AppShell>
    <section className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
      <div><p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#668a70]">Your workspace</p><h1 className="text-3xl font-semibold tracking-tight text-[#23372c] sm:text-[2.5rem]">PDF library</h1><p className="mt-3 max-w-2xl text-base leading-7 text-[#758279]">Browse uploaded papers, keep screening decisions up to date, and export your review data.</p></div>
      <a href={api.exportXlsxUrl()} className="inline-flex items-center justify-center gap-2 self-start rounded-lg border border-[#d9e5d9] bg-white px-4 py-2.5 text-sm font-medium text-[#42684c] shadow-sm transition hover:bg-[#f3f8f2] sm:self-auto"><svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" aria-hidden="true"><path d="M12 4v11m0 0 4-4m-4 4-4-4M5 17.5v1A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>Download XLSX</a>
    </section>

    <section className="overflow-hidden rounded-2xl border border-[#e5ebe4] bg-white shadow-[0_8px_24px_rgba(35,55,44,0.035)]">
      <div className="flex flex-col justify-between gap-4 border-b border-[#edf0eb] p-5 sm:flex-row sm:items-center sm:px-6">
        <div><h2 className="font-semibold text-[#2b4033]">All records</h2><p className="mt-1 text-sm text-[#89948c]">{total} paper{total === 1 ? '' : 's'} in your library</p></div>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Sort records" value={sortBy} onChange={(e) => setSortBy(e.target.value)} className={selectClass}><option value="upload_date">Upload date</option><option value="size">File size</option><option value="classification">Classification</option></select>
          <select aria-label="Sort direction" value={dir} onChange={(e) => setDir(e.target.value)} className={selectClass}><option value="desc">Newest first</option><option value="asc">Oldest first</option></select>
          <select aria-label="Filter by status" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className={selectClass}><option value="">All statuses</option><option value="include">Include</option><option value="exclude">Exclude</option><option value="unsure">Unsure</option><option value="pending">Pending</option></select>
          {!isAuthed && <button onClick={() => setShowGate(true)} className="rounded-lg bg-[#477852] px-3.5 py-2.5 text-sm font-medium text-white transition hover:bg-[#3b6847]">Unlock editing</button>}
        </div>
      </div>
      <RecordsTable records={records} isAuthed={isAuthed} onRequestAuth={() => setShowGate(true)} onStatusChange={handleStatusChange} onDelete={handleDelete} />
      <div className="flex flex-col gap-3 border-t border-[#edf0eb] px-5 py-4 text-sm text-[#87938a] sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <span>Page {page} of {totalPages}</span>
        <div className="flex gap-2">
          <button disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="rounded-lg border border-[#dfe7df] bg-white px-3.5 py-2 font-medium text-[#56685b] transition hover:bg-[#f5f8f4] disabled:opacity-40">Previous</button>
          <button disabled={page >= totalPages} onClick={() => setPage(p => p + 1)} className="rounded-lg border border-[#dfe7df] bg-white px-3.5 py-2 font-medium text-[#56685b] transition hover:bg-[#f5f8f4] disabled:opacity-40">Next</button>
        </div>
      </div>
    </section>
    {showGate && <PasswordGate onClose={() => setShowGate(false)} />}
  </AppShell>;
}
