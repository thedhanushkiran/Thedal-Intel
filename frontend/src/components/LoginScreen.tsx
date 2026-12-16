import { FormEvent, useState } from 'react';
import cyberCrimeWingLogo from '../assets/images/tamilnadu-cyber-crime-wing.jpg';
import { login, SessionUser } from '../services/api';
import { Icon } from './Icon';

interface LoginScreenProps {
  initialError?: string | null;
  onLogin: (user: SessionUser) => void;
}

export function LoginScreen({ initialError, onLogin }: LoginScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      onLogin(await login(email, password));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-light-surface flex items-center justify-center p-gutter-md">
      <section className="w-full max-w-md rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl shadow-lg motion-enter">
        <div className="mb-gutter-lg flex items-center gap-gutter-md">
          <img
            src={cyberCrimeWingLogo}
            alt="Tamil Nadu Cyber Crime Wing logo"
            className="h-12 w-12 rounded-full border border-light-outline-variant bg-white object-contain"
          />
          <div>
            <h1 className="font-headline text-headline-md text-light-on-surface">
              Thedal Intelligence
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Tamil Nadu Cyber Crime Wing
            </p>
          </div>
        </div>

        <h2 className="mb-1 font-headline text-headline-sm text-light-on-surface">Sign in</h2>
        <p className="mb-gutter-lg font-body text-body-sm text-light-on-surface-variant">
          Use the account provided by your administrator.
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-lg text-light-on-surface">Email address</span>
            <input
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-2 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-lg text-light-on-surface">Password</span>
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface px-gutter-sm py-2 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none focus:ring-1 focus:ring-light-primary"
            />
          </label>

          {error && (
            <p role="alert" className="rounded bg-light-error-container px-gutter-sm py-2 text-light-on-error-container font-body text-body-sm">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-1 rounded bg-light-primary px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-primary transition-[transform,background-color,box-shadow] duration-state-change hover:-translate-y-px hover:bg-light-primary-container hover:shadow-md active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </section>
    </main>
  );
}
