import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { ROLE_LABEL } from './ui.jsx';

const Mark = () => (
  <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
    <path d="M16 4a12 12 0 1 0 12 12" fill="none" stroke="#9AD7A6" strokeWidth="3.5" strokeLinecap="round" />
    <path d="M22 3l6 1-1 6" fill="none" stroke="#F2B544" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="16" cy="16" r="4" fill="#F2B544" />
  </svg>
);

export default function Layout() {
  const { user, logout } = useAuth();
  const nav = [
    { to: '/', label: 'Dashboard', end: true },
    { to: '/listings', label: 'Food listings' },
    user.role === 'FOOD_PROVIDER' && { to: '/donations/new', label: 'Add donation' },
    { to: '/requests', label: 'Requests' },
    user.role !== 'CHARITY' && { to: '/predictions', label: 'AI predictions' },
  ].filter(Boolean);

  return (
    <div className="shell">
      <aside className="side">
        <div className="brand"><Mark /><span>FoodLoop</span></div>
        <nav aria-label="Main">
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => (isActive ? 'active' : '')}>{n.label}</NavLink>
          ))}
        </nav>
        <div className="who">
          <strong>{user.fullName}</strong>
          <span>{ROLE_LABEL[user.role]}</span>
          <button className="btn ghost light" onClick={logout}>Sign out</button>
        </div>
      </aside>
      <main className="main"><Outlet /></main>
    </div>
  );
}
