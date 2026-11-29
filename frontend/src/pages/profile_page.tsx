import { use_auth } from '../state/auth';

export function ProfilePage() {
  const { user } = use_auth();
  if (!user) return null;
  return (
    <div className="page">
      <div className="page_head">
        <h1>Profile</h1>
      </div>
      <section className="card profile_card">
        <span className="account_avatar account_avatar_large" aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</span>
        <dl className="profile_facts">
          <div>
            <dt>Name</dt>
            <dd>{user.name}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{user.email}</dd>
          </div>
          <div>
            <dt>Role</dt>
            <dd>{user.role.charAt(0).toUpperCase() + user.role.slice(1)}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
