const STATUS_OPTIONS = ['include', 'exclude', 'unsure', 'pending'];

function formatBytes(bytes) {
  const mb = bytes / (1024 * 1024);
  return mb < 1024 ? `${mb.toFixed(1)} MB` : `${(mb / 1024).toFixed(2)} GB`;
}

const STATUS_COLORS = {
  include: 'bg-[#e8f2e8] text-[#47734e]',
  exclude: 'bg-[#f8ebe7] text-[#a25f4e]',
  unsure: 'bg-[#f7f1e4] text-[#987744]',
  pending: 'bg-[#eef1ed] text-[#6e7b70]'
};

export default function RecordsTable({ records, isAuthed, onRequestAuth, onStatusChange, onDelete }) {
  function handleStatusSelect(record, status) {
    if (!isAuthed) return onRequestAuth();
    onStatusChange(record.id, status);
  }

  function handleDelete(record) {
    if (!isAuthed) return onRequestAuth();
    if (confirm(`Delete "${record.file_name}" permanently? This also removes it from storage.`)) {
      onDelete(record.id);
    }
  }

  return (
    <div className="overflow-x-auto bg-white">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-[#edf0eb] bg-[#fbfcfa] text-left text-xs font-medium uppercase tracking-wide text-[#89968c]">
            <th className="px-4 py-3">File</th>
            <th className="px-4 py-3">Title</th>
            <th className="px-4 py-3">DOI</th>
            <th className="px-4 py-3">Size</th>
            <th className="px-4 py-3">Uploaded</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3"></th>
          </tr>
        </thead>
        <tbody>
          {records.map((r) => (
            <tr key={r.id} className="border-b border-[#f0f2ef] last:border-0 hover:bg-[#fbfcfa]">
              <td className="max-w-[200px] truncate px-4 py-3 text-[#455a4b]" title={r.file_name}>{r.file_name}</td>
              <td className="max-w-[280px] truncate px-4 py-3 text-[#69776d]" title={r.title}>{r.title || '—'}</td>
              <td className="px-4 py-3 text-[#78857b]">{r.doi || '—'}</td>
              <td className="whitespace-nowrap px-4 py-3 text-[#78857b]">{formatBytes(r.compressed_size_bytes)}</td>
              <td className="whitespace-nowrap px-4 py-3 text-[#78857b]">{new Date(r.uploaded_at).toLocaleDateString()}</td>
              <td className="px-4 py-3">
                <select
                  value={r.status}
                  onChange={(e) => handleStatusSelect(r, e.target.value)}
                  className={`rounded-full border-0 px-2.5 py-1.5 text-xs font-medium outline-none disabled:cursor-default ${STATUS_COLORS[r.status]}`}
                >
                  {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </td>
              <td className="px-4 py-3">
                <button onClick={() => handleDelete(r)} className="text-xs font-medium text-[#a46a59] transition hover:text-[#854a3c]">Delete</button>
              </td>
            </tr>
          ))}
          {records.length === 0 && (
            <tr><td colSpan={7} className="py-12 text-center text-[#929d94]">No records found.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
