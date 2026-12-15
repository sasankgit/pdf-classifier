import { useState } from 'react';
import { api } from '../api/client.js';
import { useSession } from '../context/SessionContext.jsx';

export default function PasswordGate({ onClose }) {
  const { login } = useSession();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    try {
      const { token } = await api.verifyPassword(password);
      login(token);
      onClose();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#23372c]/35 p-4 backdrop-blur-[2px]">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-[#e5ebe4] bg-white p-6 shadow-[0_24px_80px_rgba(25,45,32,0.2)]">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#78927d]">Workspace access</p>
        <h3 className="mb-4 mt-1 text-lg font-semibold text-[#2b4033]">Unlock editing</h3>
        <input
          type="password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mb-2 w-full rounded-lg border border-[#dfe7df] px-3 py-2.5 text-sm outline-none focus:border-[#85a88a] focus:ring-2 focus:ring-[#e4efe4]"
          placeholder="Password"
        />
        {error && <p role="alert" className="mb-3 text-sm text-[#a15445]">{error}</p>}
        <div className="flex gap-2">
          <button type="submit" className="flex-1 rounded-lg bg-[#477852] py-2.5 text-sm font-medium text-white transition hover:bg-[#3b6847]">Unlock</button>
          <button type="button" onClick={onClose} className="flex-1 rounded-lg bg-[#f2f5f1] py-2.5 text-sm font-medium text-[#5a6b5e] transition hover:bg-[#e9eee8]">Cancel</button>
        </div>
      </form>
    </div>
  );
}
