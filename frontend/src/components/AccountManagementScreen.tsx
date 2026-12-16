import { FormEvent, useEffect, useState } from 'react';
import { createUser, listUsers, SessionUser } from '../services/api';

const roleLabels: Record<SessionUser['role'], string> = {
  admin: 'Administrator',
  analyst: 'Analyst',
  intern: 'CyberSecurity Intern',
};

interface AccountManagementScreenProps {
  currentUser: SessionUser;
}

export function AccountManagementScreen({ currentUser }: AccountManagementScreenProps) {
  const [users, setUsers] = useState<SessionUser[]>([]);
  const [loading, setLoading] = useState(currentUser.role === 'admin');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<SessionUser['role']>('analyst');
  const [submitting, setSubmitting] = useState(false);

  const refreshUsers = async () => {
    setLoading(true);
    try {
      setUsers(await listUsers());
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load accounts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentUser.role === 'admin') void refreshUsers();
  }, [currentUser.role]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await createUser({ full_name: fullName, email, password, role });
      setFullName('');
      setEmail('');
      setPassword('');
      setRole('analyst');
      setNotice('Account created successfully.');
      await refreshUsers();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="flex flex-col gap-gutter-md rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg shadow-sm">
      <div>
        <h2 className="font-headline text-headline-sm text-light-on-surface">User accounts</h2>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          {currentUser.role === 'admin'
            ? 'Create and review administrator-managed accounts.'
            : 'Accounts are created by an administrator. Contact your administrator to request access.'}
        </p>
      </div>

      {currentUser.role === 'admin' && (
        <>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-lg text-light-on-surface">Full name</span>
              <input
                required
                maxLength={120}
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-2 font-body text-body-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-lg text-light-on-surface">Email</span>
              <input
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-2 font-body text-body-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-lg text-light-on-surface">Initial password</span>
              <input
                type="password"
                required
                minLength={12}
                maxLength={128}
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-2 font-body text-body-sm"
              />
              <span className="font-body text-body-sm text-light-on-surface-variant">At least 12 characters.</span>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-lg text-light-on-surface">Role</span>
              <select
                value={role}
                onChange={(event) => setRole(event.target.value as SessionUser['role'])}
                className="rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-2 font-body text-body-sm"
              >
                <option value="analyst">Analyst</option>
                <option value="intern">CyberSecurity Intern</option>
                <option value="admin">Administrator</option>
              </select>
            </label>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={submitting}
                className="rounded bg-light-primary px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-primary hover:bg-light-primary-container disabled:opacity-60"
              >
                {submitting ? 'Creating account…' : 'Create account'}
              </button>
            </div>
          </form>

          {error && <p role="alert" className="font-body text-body-sm text-light-error">{error}</p>}
          {notice && <p role="status" className="font-body text-body-sm text-success">{notice}</p>}

          <div className="overflow-x-auto rounded border border-light-outline-variant">
            {loading ? (
              <p className="p-gutter-md font-body text-body-sm text-light-on-surface-variant">Loading accounts…</p>
            ) : (
              <table className="w-full text-left">
                <thead className="bg-light-surface-container-low">
                  <tr>
                    <th className="px-gutter-md py-gutter-sm font-label text-label-lg">Name</th>
                    <th className="px-gutter-md py-gutter-sm font-label text-label-lg">Email</th>
                    <th className="px-gutter-md py-gutter-sm font-label text-label-lg">Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {users.map((user) => (
                    <tr key={user.id}>
                      <td className="px-gutter-md py-gutter-sm font-body text-body-sm">{user.full_name}</td>
                      <td className="px-gutter-md py-gutter-sm font-body text-body-sm">{user.email}</td>
                      <td className="px-gutter-md py-gutter-sm font-body text-body-sm">{roleLabels[user.role]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </section>
  );
}
