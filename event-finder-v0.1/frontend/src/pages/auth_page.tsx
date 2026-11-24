import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { TextField } from '../components/ui/fields';
import { error_message, field_errors } from '../api/client';
import { use_auth } from '../state/auth';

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
        <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice">
          <g fill="none" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round">
            <path d="M-10 220 L90 220 L150 160 L260 160 L320 90 L420 90" stroke="var(--line-1)" />
            <path d="M40 -10 L40 80 L120 160 L120 310" stroke="var(--line-5)" />
            <path d="M-10 60 L200 60 L260 160 L260 310" stroke="var(--line-6)" />
            <path d="M420 230 L330 230 L260 160" stroke="var(--line-3)" />
          </g>
          <g fill="var(--color-bg)" strokeWidth="5">
            <circle cx="120" cy="160" r="12" stroke="var(--color-text)" />
            <circle cx="260" cy="160" r="12" stroke="var(--color-text)" />
            <circle cx="90" cy="220" r="9" stroke="var(--line-1)" />
            <circle cx="320" cy="90" r="9" stroke="var(--line-1)" />
            <circle cx="40" cy="80" r="9" stroke="var(--line-5)" />
            <circle cx="200" cy="60" r="9" stroke="var(--line-6)" />
            <circle cx="330" cy="230" r="9" stroke="var(--line-3)" />
          </g>
        </svg>
        <p className="auth_art_text">Events Are Stops on a Map of Your Town. See Which Ones You Can Reach in Time.</p>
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
