import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { BrandMark } from '../ui/brand_mark';
import { Icon, type IconName } from '../ui/icon';
import { Button, IconButton } from '../ui/button';
import { Popover } from '../ui/popover';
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
  const [menu_anchor, set_menu_anchor] = useState<HTMLButtonElement | null>(null);
  const [menu_open, set_menu_open] = useState(false);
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
          <BrandMark />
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
              <IconButton ref={set_menu_anchor} icon="chevron_down" label="Account Menu" aria-haspopup="dialog" aria-expanded={menu_open} onClick={() => set_menu_open(!menu_open)} />
              <Popover open={menu_open} anchor={menu_anchor} on_close={() => set_menu_open(false)} label="Account">
                <div className="account_menu">
                  <div className="account_info">
                    <span className="account_avatar" aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</span>
                    <span className="account_text">
                      <strong title={user.name}>{user.name}</strong>
                      <span className="muted" title={user.email}>{user.email}</span>
                      <span className="muted">{user.role.charAt(0).toUpperCase() + user.role.slice(1)}</span>
                    </span>
                  </div>
                  <div className="account_actions">
                    <Button icon="home" data-autofocus onClick={() => { set_menu_open(false); navigate('/'); }}>Home</Button>
                    <Button icon="user" onClick={() => { set_menu_open(false); navigate('/profile'); }}>Profile</Button>
                    <Button icon="logout" onClick={() => { set_menu_open(false); void sign_out(); }}>Logout</Button>
                  </div>
                </div>
              </Popover>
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
