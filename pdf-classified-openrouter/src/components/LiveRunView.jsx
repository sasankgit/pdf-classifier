import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';

export default function LiveRunView({ runId, onDone }) {
  const [events, setEvents] = useState([]);
  const [rows, setRows] = useState({}); // recordId -> { fileName, columns: {label: decision}, status }
  const [runStatus, setRunStatus] = useState('running');
  const esRef = useRef(null);

  useEffect(() => {
    const es = new EventSource(api.streamUrl(runId));
    esRef.current = es;

    es.onmessage = (e) => {
      const evt = JSON.parse(e.data);
      setEvents((prev) => [evt, ...prev].slice(0, 200));

      if (evt.type === 'classification') {
        setRows((prev) => {
          const row = prev[evt.recordId] || { fileName: evt.fileName, columns: {} };
          return { ...prev, [evt.recordId]: { ...row, columns: { ...row.columns, [evt.column]: evt.decision } } };
        });
      }
      if (evt.type === 'record_done') {
        setRows((prev) => ({
          ...prev,
          [evt.recordId]: { ...(prev[evt.recordId] || { columns: {} }), status: evt.status }
        }));
      }
      if (evt.type === 'run_completed' || evt.type === 'run_cancelled' || evt.type === 'run_error') {
        setRunStatus(evt.type === 'run_completed' ? 'completed' : evt.type === 'run_cancelled' ? 'cancelled' : 'failed');
        onDone?.();
      }
    };

    return () => es.close();
  }, [runId]);

  async function handleCancel() {
    await api.cancelClassification(runId);
  }

  const rowList = Object.entries(rows);

  return (
    <div className="overflow-hidden rounded-xl border border-[#e7ece6] bg-white">
      <div className="mb-0 flex items-center justify-between gap-4 border-b border-[#edf0eb] px-4 py-4 sm:px-5">
        <div><p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#7f9182]">Live results</p><h3 className="mt-1 font-semibold text-[#344a39]">Screening progress</h3></div>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${runStatus === 'running' ? 'bg-[#edf5ed] text-[#4d7955]' : 'bg-[#f1f4f0] text-[#6e7c71]'}`}>{runStatus}</span>
          {runStatus === 'running' && (
          <button onClick={handleCancel} className="rounded-lg border border-[#ecd9d3] bg-[#fff8f5] px-3 py-1.5 text-sm text-[#a46150] transition hover:bg-[#fff0eb]">
            Cancel run
          </button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[#edf0eb] bg-[#fbfcfa] text-left text-xs font-medium uppercase tracking-wide text-[#89968c]">
              <th className="px-4 py-3 pr-4 sm:px-5">File</th>
              <th className="px-4 py-3 pr-4 sm:px-5">Model decisions</th>
              <th className="px-4 py-3 pr-4 sm:px-5">Final status</th>
            </tr>
          </thead>
          <tbody>
            {rowList.map(([recordId, row]) => (
              <tr key={recordId} className="border-b border-[#f0f2ef] last:border-0 hover:bg-[#fbfcfa]">
                <td className="max-w-56 truncate px-4 py-3 pr-4 text-[#526458] sm:px-5" title={row.fileName}>{row.fileName}</td>
                <td className="px-4 py-3 pr-4 sm:px-5">
                  <div className="flex gap-2 flex-wrap">
                    {Object.entries(row.columns).map(([label, decision]) => (
                      <span key={label} className="rounded-full bg-[#f0f4ef] px-2.5 py-1 text-xs text-[#66786a]">
                        {label}: {decision}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-3 pr-4 font-medium capitalize text-[#53775b] sm:px-5">{row.status || 'In progress'}</td>
              </tr>
            ))}
            {rowList.length === 0 && (
              <tr><td colSpan={3} className="py-10 text-center text-[#929d94]">Waiting for the first results…</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
