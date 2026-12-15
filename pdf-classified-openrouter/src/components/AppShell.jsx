import { NavLink } from 'react-router-dom';

const navItems = [
  { to: '/', label: 'Upload', end: true },
  { to: '/classification', label: 'Classification' },
  { to: '/dashboard', label: 'Library' },
];

export default function AppShell({ children }) {
  return (
    <div className="min-h-screen bg-[#f7f9f6] text-[#24352e]">
      <header className="border-b border-[#e7ece6] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-5 px-5 py-4 sm:px-8">
          <NavLink to="/" className="flex min-w-0 items-center gap-3 no-underline">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e8f2e9] text-[#3b7452]">
              <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true"><path d="M7 3.75h6.5L19 9.25v10A1.75 1.75 0 0 1 17.25 21h-10A1.75 1.75 0 0 1 5.5 19.25V5.5A1.75 1.75 0 0 1 7.25 3.75Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/><path d="M13 4v5.5h5.5M8.5 14h7M8.5 17h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>
            </span>
            <span className="truncate text-[15px] font-semibold tracking-tight text-[#254332]">Papertrail <span className="font-normal text-[#829087]">/ PDF review</span></span>
          </NavLink>
          <nav className="flex items-center gap-1 rounded-xl bg-[#f5f7f4] p-1" aria-label="Main navigation">
            {navItems.map(({ to, label, end }) => (
              <NavLink key={to} to={to} end={end} className={({ isActive }) => `rounded-lg px-3 py-2 text-sm font-medium transition-colors sm:px-4 ${isActive ? 'bg-white text-[#326547] shadow-sm ring-1 ring-[#e8ede7]' : 'text-[#718078] hover:text-[#315b40]'}`}>
                {label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-10">{children}</main>
      <footer className="mx-auto max-w-7xl px-5 pb-8 text-xs text-[#9aa59d] sm:px-8">A quieter way to review your research library.</footer>
    </div>
  );
}
