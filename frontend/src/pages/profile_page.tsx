import { useRef, useState, type FormEvent } from 'react';
import { ApiError, api, error_message, field_errors } from '../api/client';
import type { User } from '../api/types';
import { Avatar } from '../components/ui/avatar';
import { Button } from '../components/ui/button';
import { TextField } from '../components/ui/fields';
import { photo_to_data_url } from '../lib/image';
import { use_auth } from '../state/auth';
import { use_toast } from '../state/toast';

const role_text = (role: string) => role.charAt(0).toUpperCase() + role.slice(1);

function PhotoCard({ user }: { user: User }) {
  const { update_user } = use_auth();
  const toast = use_toast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, set_busy] = useState(false);

  const save = async (avatar: string | null) => {
    set_busy(true);
    try {
      const response = await api.patch<{ user: User }>('/auth/me', { avatar });
      update_user(response.user);
      toast.success(avatar ? 'Photo Updated' : 'Photo Removed');
    } catch (error) {
      toast.error(error_message(error));
    } finally {
      set_busy(false);
    }
  };

  const choose = async (file: File | undefined) => {
    if (!file) return;
    try {
      await save(await photo_to_data_url(file));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'This Image Could Not Be Used.');
    }
  };

  return (
    <section className="profile_card profile_photo">
      <Avatar name={user.name} src={user.avatar} size="large" />
      <dl className="profile_details">
        <div>
          <dt>Full Name</dt>
          <dd title={user.name}>{user.name}</dd>
        </div>
        <div>
          <dt>Role</dt>
          <dd>{role_text(user.role)}</dd>
        </div>
        <div>
          <dt>Email</dt>
          <dd title={user.email}>{user.email}</dd>
        </div>
        <div>
          <dt>Phone</dt>
          <dd>{user.phone || 'Not set'}</dd>
        </div>
      </dl>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr_only"
        tabIndex={-1}
        aria-label="Choose a Profile Photo"
        onChange={(event) => {
          void choose(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      <div className="profile_buttons">
        <Button icon="upload" loading={busy} onClick={() => input.current?.click()}>
          {user.avatar ? 'Change Photo' : 'Add Photo'}
        </Button>
        {user.avatar ? (
          <Button icon="trash" disabled={busy} onClick={() => void save(null)}>
            Remove
          </Button>
        ) : null}
      </div>
    </section>
  );
}

function InfoForm({ user }: { user: User }) {
  const { update_user } = use_auth();
  const toast = use_toast();
  const [name, set_name] = useState(user.name);
  const [email, set_email] = useState(user.email);
  const [phone, set_phone] = useState(user.phone ?? '');
  const [errors, set_errors] = useState<Record<string, string>>({});
  const [busy, set_busy] = useState(false);
  const changed = name.trim() !== user.name || email.trim().toLowerCase() !== user.email || phone.trim() !== (user.phone ?? '');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    set_errors({});
    if (!name.trim()) {
      set_errors({ name: 'Enter Your Name.' });
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      set_errors({ email: 'Enter a Valid Email Address.' });
      return;
    }
    set_busy(true);
    try {
      const response = await api.patch<{ user: User }>('/auth/me', { name, email, phone });
      update_user(response.user);
      toast.success('Profile Saved');
    } catch (error) {
      const fields = field_errors(error);
      if (error instanceof ApiError && error.code === 'email_taken') fields.email = 'This Email Is Already Used.';
      set_errors(fields);
      if (Object.keys(fields).length === 0) toast.error(error_message(error));
    } finally {
      set_busy(false);
    }
  };

  return (
    <form className="profile_card profile_form" onSubmit={submit} noValidate>
      <h2>Information</h2>
      <TextField label="Full Name" value={name} onChange={(event) => set_name(event.target.value)} error={errors.name} autoComplete="name" maxLength={80} />
      <TextField label="Email" type="email" value={email} onChange={(event) => set_email(event.target.value)} error={errors.email} autoComplete="email" />
      <TextField label="Phone" type="tel" value={phone} onChange={(event) => set_phone(event.target.value)} error={errors.phone} autoComplete="tel" maxLength={30} />
      <div className="profile_form_actions">
        <Button type="submit" variant="primary" loading={busy} disabled={!changed}>
          Save Changes
        </Button>
        <Button
          disabled={!changed || busy}
          onClick={() => {
            set_name(user.name);
            set_email(user.email);
            set_phone(user.phone ?? '');
            set_errors({});
          }}
        >
          Reset
        </Button>
      </div>
    </form>
  );
}

function PasswordForm() {
  const toast = use_toast();
  const [current, set_current] = useState('');
  const [next, set_next] = useState('');
  const [again, set_again] = useState('');
  const [errors, set_errors] = useState<Record<string, string>>({});
  const [busy, set_busy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const found: Record<string, string> = {};
    if (!current) found.current_password = 'Enter Your Current Password.';
    if (next.length < 8) found.new_password = 'Use at Least 8 Characters.';
    if (again !== next) found.again = 'Passwords Do Not Match.';
    set_errors(found);
    if (Object.keys(found).length > 0) return;
    set_busy(true);
    try {
      await api.post('/auth/me/password', { current_password: current, new_password: next });
      set_current('');
      set_next('');
      set_again('');
      toast.success('Password Updated');
    } catch (error) {
      const fields = field_errors(error);
      if (error instanceof ApiError && error.code === 'invalid_credentials') fields.current_password = 'Current Password Is Wrong.';
      set_errors(fields);
      if (Object.keys(fields).length === 0) toast.error(error_message(error));
    } finally {
      set_busy(false);
    }
  };

  return (
    <form className="profile_card profile_form" onSubmit={submit} noValidate>
      <h2>Password</h2>
      <TextField label="Current Password" type="password" value={current} onChange={(event) => set_current(event.target.value)} error={errors.current_password} autoComplete="current-password" />
      <TextField label="New Password" type="password" value={next} onChange={(event) => set_next(event.target.value)} error={errors.new_password} autoComplete="new-password" />
      <TextField label="Repeat New Password" type="password" value={again} onChange={(event) => set_again(event.target.value)} error={errors.again} autoComplete="new-password" />
      <div className="profile_form_actions">
        <Button type="submit" variant="primary" loading={busy} disabled={!current && !next && !again}>
          Update Password
        </Button>
      </div>
    </form>
  );
}

export function ProfilePage() {
  const { user } = use_auth();
  if (!user) return null;
  return (
    <div className="page">
      <div className="page_head">
        <h1>Profile</h1>
      </div>
      <div className="profile_grid">
        <PhotoCard user={user} />
        <div className="profile_forms">
          <InfoForm key={`${user.name}|${user.email}|${user.phone ?? ''}`} user={user} />
          <PasswordForm />
        </div>
      </div>
    </div>
  );
}
