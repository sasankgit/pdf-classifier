import { Routes, Route } from 'react-router-dom';
import Home from './pages/Home.jsx';
import Classification from './pages/Classification.jsx';
import Dashboard from './pages/Dashboard.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/classification" element={<Classification />} />
      <Route path="/dashboard" element={<Dashboard />} />
    </Routes>
  );
}
