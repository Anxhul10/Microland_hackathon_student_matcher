import type { LockStatus } from './useBiometricLock'
import './LockScreen.css'

type Props = {
  status: Exclude<LockStatus, 'unlocked'>
  error: string | null
  onUnlock: () => void
  onSkip: () => void
  // Lets someone who can't unlock leave by signing out instead.
  onSignOut?: () => void
}

export function LockScreen({
  status,
  error,
  onUnlock,
  onSkip,
  onSignOut,
}: Props) {
  const busy = status === 'checking' || status === 'authenticating'

  return (
    <main className="lock-screen">
      <svg
        className="lock-icon"
        viewBox="0 0 24 24"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="4" y="10" width="16" height="11" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
        <circle cx="12" cy="15.5" r="1.5" />
      </svg>

      {status === 'unavailable' ? (
        <>
          <h2>App lock isn't set up</h2>
          <p>
            Add a fingerprint or a screen lock in your device settings to
            protect this app.
          </p>
          {error && <p className="lock-error">{error}</p>}
          <button type="button" className="lock-button" onClick={onSkip}>
            Continue
          </button>
        </>
      ) : (
        <>
          <h2>Locked</h2>
          <p>
            {status === 'checking'
              ? 'Checking device security…'
              : 'Unlock with your fingerprint or screen lock.'}
          </p>
          {error && (
            <p className="lock-error" role="alert">
              {error}
            </p>
          )}
          <button
            type="button"
            className="lock-button"
            onClick={onUnlock}
            disabled={busy}
          >
            {status === 'authenticating' ? 'Waiting…' : 'Unlock'}
          </button>
          {onSignOut && (
            <button
              type="button"
              className="lock-button lock-button-ghost"
              onClick={onSignOut}
              disabled={status === 'authenticating'}
            >
              Sign out
            </button>
          )}
        </>
      )}
    </main>
  )
}
