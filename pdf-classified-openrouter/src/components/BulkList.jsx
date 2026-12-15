export default function BulkList({ bulks, selectedId, onSelect }) {
  return (
    <div className="space-y-2.5">
      {bulks.map((b) => (
        <button
          key={b.id}
          onClick={() => onSelect(b)}
          className={`w-full rounded-xl border p-4 text-left transition ${
            selectedId === b.id
              ? 'border-[#9bbca0] bg-[#f1f7f0] shadow-[inset_3px_0_0_#5e8c67]'
              : 'border-[#e7ece6] bg-white hover:border-[#c8d8c9] hover:bg-[#fbfcfa]'
          }`}
        >
          <div className="flex justify-between items-center">
            <span className="font-medium text-[#3d5344]">
              {b.file_count} PDF{b.file_count === 1 ? '' : 's'}
            </span>
            <span className="text-xs text-[#96a097]">
              {new Date(b.uploaded_at).toLocaleDateString()}
            </span>
          </div>
          {b.submitted_count !== b.file_count && (
            <p className="mt-2 text-xs text-[#a07e4d]">
              {b.submitted_count - b.file_count} skipped as duplicates
            </p>
          )}
        </button>
      ))}
      {bulks.length === 0 && <p className="rounded-lg bg-[#f7f9f6] px-4 py-5 text-center text-sm text-[#8c988f]">No uploads yet.</p>}
    </div>
  );
}
