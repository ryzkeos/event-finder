import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { TextField } from '../components/ui/fields';
import { error_message, field_errors } from '../api/client';
import { use_auth } from '../state/auth';

const ROUTES = [
  { name: 'Night Market', minutes: '12 min', color: 'var(--line-1)', delay: '0s', path: 'M70 210 L150 210 L210 150 L320 150', pin_x: 222, pin_y: 126 },
  { name: 'Open Mic', minutes: '8 min', color: 'var(--line-5)', delay: '1.2s', path: 'M70 210 L70 120 L140 60 L220 60', pin_x: 150, pin_y: 36 },
  { name: 'Fun Run', minutes: '19 min', color: 'var(--line-6)', delay: '2.4s', path: 'M150 210 L150 262 L290 262 L330 222', pin_x: 196, pin_y: 284 }
];

const STOPS = [
  { x: 150, y: 210, color: 'var(--line-1)' },
  { x: 210, y: 150, color: 'var(--line-1)' },
  { x: 70, y: 120, color: 'var(--line-5)' },
  { x: 140, y: 60, color: 'var(--line-5)' },
  { x: 150, y: 262, color: 'var(--line-6)' }
];

export function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const { user, login, signup } = use_auth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  const [name, set_name] = useState('');
  const [email, set_email] = useState('');
  const [password, set_password] = useState('');
  const [busy, set_busy] = useState(false);
  const [form_error, set_form_error] = useState('');
  const [errors, set_errors] = useState<Record<string, string>>({});
  const is_signup = mode === 'signup';

  if (user) return <Navigate to={from} replace />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const next: Record<string, string> = {};
    if (is_signup && name.trim().length < 2) next.name = 'Enter Your Name.';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = 'Enter a Valid Email Address.';
    if (!password) next.password = 'Enter Your Password.';
    else if (is_signup && password.length < 8) next.password = 'Use at Least 8 Characters.';
    set_errors(next);
    set_form_error('');
    if (Object.keys(next).length > 0) return;

    set_busy(true);
    try {
      if (is_signup) await signup(name.trim(), email.trim(), password);
      else await login(email.trim(), password);
      navigate(from, { replace: true });
    } catch (caught) {
      const fields = field_errors(caught);
      if (Object.keys(fields).length > 0) set_errors(fields);
      else set_form_error(error_message(caught));
    } finally {
      set_busy(false);
    }
  };

  return (
    <div className="auth_layout">
      <aside className="auth_art" aria-hidden="true">
        <div className="auth_art_brand">
          <span className="auth_art_mark" />
          Event Horizon
        </div>

        <svg className="auth_art_map" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid meet">
          <circle className="auth_art_reach" cx="70" cy="210" r="46" />
          <circle className="auth_art_reach auth_art_reach_late" cx="70" cy="210" r="46" />
          {ROUTES.map((route) => (
            <g key={route.name}>
              <path className="auth_art_road" d={route.path} pathLength={100} stroke={route.color} />
              <path className="auth_art_comet" d={route.path} pathLength={100} stroke={route.color} style={{ animationDelay: route.delay, color: route.color }} />
            </g>
          ))}
          {STOPS.map((stop) => (
            <circle key={`${stop.x}-${stop.y}`} className="auth_art_stop" cx={stop.x} cy={stop.y} r="6" stroke={stop.color} />
          ))}
          <circle className="auth_art_you" cx="70" cy="210" r="9" />
          <circle className="auth_art_you_dot" cx="70" cy="210" r="3.5" />
          <text className="auth_art_you_label" x="70" y="238" textAnchor="middle">
            You
          </text>
          {ROUTES.map((route) => {
            const pin_width = 21 + route.name.length * 7 + 16 + route.minutes.length * 6.6 + 10;
            return (
              <g key={`${route.name}-pin`} transform={`translate(${route.pin_x} ${route.pin_y})`}>
                <rect className="auth_art_pin" x="0" y="-11" width={pin_width} height="22" rx="11" stroke={route.color} />
                <circle cx="11" cy="0" r="3.5" fill={route.color} />
                <text className="auth_art_pin_text" x="21" y="3.8">
                  {route.name}
                </text>
                <text className="auth_art_pin_time" x={pin_width - 10} y="3.8" textAnchor="end" fill={route.color}>
                  {route.minutes}
                </text>
              </g>
            );
          })}
        </svg>

        <div className="auth_art_copy">
          <p className="auth_art_text">Find Events You Can Reach in Time.</p>
          <p className="auth_art_sub">Every Event Is a Stop on a Map of Your Town.</p>
          <ul className="auth_art_chips">
            <li>Travel Times</li>
            <li>Plans</li>
            <li>Alerts</li>
          </ul>
        </div>
      </aside>

      <main className="auth_panel">
        <form className="auth_form stack" onSubmit={submit} noValidate>
          <h1>{is_signup ? 'Create Your Account' : 'Sign In to Event Horizon'}</h1>
          {form_error ? (
            <p className="form_error" role="alert">
              {form_error}
            </p>
          ) : null}
          {is_signup ? <TextField label="Name" value={name} onChange={(event) => set_name(event.target.value)} error={errors.name} autoComplete="name" /> : null}
          <TextField label="Email" type="email" value={email} onChange={(event) => set_email(event.target.value)} error={errors.email} autoComplete="email" />
          <TextField
            label="Password"
            type="password"
            value={password}
            onChange={(event) => set_password(event.target.value)}
            error={errors.password}
            hint={is_signup ? 'At Least 8 Characters.' : undefined}
            autoComplete={is_signup ? 'new-password' : 'current-password'}
          />
          <Button type="submit" variant="primary" loading={busy}>
            {is_signup ? 'Create Account' : 'Sign In'}
          </Button>
          <p className="muted">
            {is_signup ? 'Already Have an Account? ' : 'New Here? '}
            <Link to={is_signup ? '/login' : '/signup'} state={location.state}>
              {is_signup ? 'Sign In' : 'Create an Account'}
            </Link>
          </p>
        </form>
      </main>
    </div>
  );
}
