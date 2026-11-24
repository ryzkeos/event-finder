import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Icon, type IconName } from '../ui/icon';
import { IconButton } from '../ui/button';
import { use_auth } from '../../state/auth';
import { use_theme } from '../../state/theme';
import { use_unread } from '../../state/unread';
import { use_toast } from '../../state/toast';

interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
  badge?: number;
}

function nav_items(is_admin: boolean, unread: number): NavItem[] {
  const items: NavItem[] = [
    { to: '/', label: 'Explore', icon: 'map', end: true },
    { to: '/plans', label: 'My Plans', icon: 'calendar' },
    { to: '/trip', label: 'Trip', icon: 'route' },
    { to: '/places', label: 'Places', icon: 'pin' },
    { to: '/alerts', label: 'Alerts', icon: 'bell', badge: unread },
  ];
  if (is_admin) items.push({ to: '/admin', label: 'Admin', icon: 'shield' });
  return items;
}

function Badge({ count }: { count?: number }) {
  if (!count) return null;
  return (
    <span className="nav_badge" aria-label={`${count} unread`}>
      {count > 9 ? '9+' : count}
    </span>
  );
}

export function AppShell() {
  const { user, logout } = use_auth();
  const { theme, toggle } = use_theme();
  const { count } = use_unread();
  const toast = use_toast();
  const navigate = useNavigate();
  const items = nav_items(user?.role === 'admin', count);

  const sign_out = async () => {
    try {
      await logout();
      navigate('/login');
    } catch {
      toast.error('Could Not Sign Out. Try Again.');
    }
  };

  return (
    <div className="shell">
      <header className="top_bar">
        <NavLink to="/" className="brand" aria-label="Event Horizon Home">
          <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <circle cx="16" cy="16" r="10" fill="none" stroke="var(--line-1)" strokeWidth="3" />
            <path d="M2 16 H30" stroke="var(--color-text)" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="16" cy="16" r="3" fill="var(--color-bg)" stroke="var(--line-3)" strokeWidth="2" />
          </svg>
          <span>Event Horizon</span>
        </NavLink>

        <nav className="top_nav" aria-label="Main">
          {items.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className="top_link">
              <Icon name={item.icon} />
              <span>{item.label}</span>
              <Badge count={item.badge} />
            </NavLink>
          ))}
        </nav>

        <div className="top_actions">
          <IconButton icon={theme === 'dark' ? 'sun' : 'moon'} label={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'} onClick={toggle} />
          {user ? (
            <>
              <span className="user_name" title={user.email}>
                {user.name}
              </span>
              <IconButton icon="logout" label="Sign Out" onClick={sign_out} />
            </>
          ) : null}
        </div>
      </header>

      <main className="shell_main" id="main">
        <Outlet />
      </main>

      <nav className="bottom_nav" aria-label="Main">
        {items.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className="bottom_link">
            <span className="bottom_icon">
              <Icon name={item.icon} />
              <Badge count={item.badge} />
            </span>
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
