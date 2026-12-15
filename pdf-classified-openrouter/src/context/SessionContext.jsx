import { createContext, useContext, useState } from 'react';

// sessionStorage clears when the tab/browser session ends, which matches
// "lasts the entire session" without needing a backend session cookie.
const SessionContext = createContext(null);

export function SessionProvider({ children }) {
  const [token, setToken] = useState(() => sessionStorage.getItem('dashboard_token'));

  const login = (newToken) => {
    sessionStorage.setItem('dashboard_token', newToken);
    setToken(newToken);
  };

  const logout = () => {
    sessionStorage.removeItem('dashboard_token');
    setToken(null);
  };

  return (
    <SessionContext.Provider value={{ token, login, logout, isAuthed: !!token }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  return useContext(SessionContext);
}
