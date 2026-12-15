import { useEffect, useState } from 'react';
import { api } from '../api/client.js';

function formatBytes(bytes) {
  if (!bytes) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

export default function StorageMeter() {
  const [usage, setUsage] = useState(null);

  useEffect(() => {
    api.getStorageUsage().then(setUsage).catch(() => {});
  }, []);

  if (!usage) return null;

  const pct = Math.min(100, (usage.used / usage.limit) * 100);
  const warn = pct > 85;

  return (
    <div className="w-full">
      <div className="mb-2 flex justify-between gap-3 text-xs text-[#78867b]">
        <span>Storage used</span>
        <span>{formatBytes(usage.used)} / {formatBytes(usage.limit)}</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-[#e9eee8]">
        <div
          className={`h-full rounded-full transition-all ${warn ? 'bg-[#c98562]' : 'bg-[#75a47c]'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
