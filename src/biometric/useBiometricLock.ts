import { useCallback, useEffect, useRef, useState } from 'react'
import { App } from '@capacitor/app'
import { Capacitor, type PluginListenerHandle } from '@capacitor/core'
import {
  AndroidBiometryStrength,
  BiometricAuth,
  BiometryError,
  BiometryErrorType,
  BiometryType,
} from '@aparajita/capacitor-biometric-auth'

export type LockStatus =
  | 'checking' // finding out what the device supports
  | 'locked' // waiting for the user to unlock
  | 'authenticating' // the system prompt is open
  | 'unlocked'
  | 'unavailable' // no biometry and no screen lock: nothing to unlock with

// Lock again when the app comes back after being in the background this long.
const RELOCK_AFTER_MS = 30_000

// ColorOS / Realme UI cancels a BiometricPrompt opened before the activity
// window has focus, so wait a moment after launch or resume before prompting.
const PROMPT_DELAY_MS = 350

// Errors that just mean the prompt was dismissed: don't show them as failures.
const DISMISSED = new Set<BiometryErrorType>([
  BiometryErrorType.userCancel,
  BiometryErrorType.appCancel,
  BiometryErrorType.systemCancel,
])

// In `npm run dev` in a browser there is no real biometry, so simulate an
// enrolled fingerprint and a secured device. The plugin shows confirm()
// dialogs in place of the system prompt.
async function simulateOnWeb(): Promise<void> {
  if (Capacitor.isNativePlatform() || !import.meta.env.DEV) return
  await BiometricAuth.setBiometryType(BiometryType.fingerprintAuthentication)
  await BiometricAuth.setBiometryIsEnrolled(true)
  await BiometricAuth.setDeviceIsSecure(true)
}

// A production web build has no biometry to use, so it never locks.
const canLock = Capacitor.isNativePlatform() || import.meta.env.DEV

/**
 * `enabled` is whether there is anything to protect (someone is signed in).
 * The app locks on launch only if it starts enabled: signing in has just
 * proved who the user is, so it doesn't prompt again straight after.
 */
export function useBiometricLock(enabled = true) {
  const startsLocked = enabled && canLock
  const [status, setStatus] = useState<LockStatus>(
    startsLocked ? 'checking' : 'unlocked',
  )
  const [error, setError] = useState<string | null>(null)

  // Signing out clears the lock, so signing back in doesn't land on it.
  const [prevEnabled, setPrevEnabled] = useState(enabled)
  if (enabled !== prevEnabled) {
    setPrevEnabled(enabled)
    if (!enabled) {
      setStatus('unlocked')
      setError(null)
    }
  }

  const statusRef = useRef<LockStatus>(status)
  const enabledRef = useRef(enabled)
  const startsLockedRef = useRef(startsLocked)
  const authenticatingRef = useRef(false)
  const backgroundedAtRef = useRef<number | null>(null)

  useEffect(() => {
    statusRef.current = status
  }, [status])

  useEffect(() => {
    enabledRef.current = enabled
  }, [enabled])

  const unlock = useCallback(async () => {
    if (authenticatingRef.current) return
    authenticatingRef.current = true
    setStatus('authenticating')
    setError(null)

    try {
      const info = await BiometricAuth.checkBiometry()
      // Ask for strong biometry when the device has it; otherwise accept weak
      // (e.g. face unlock) rather than skipping straight to the PIN.
      const strength = info.strongBiometryIsAvailable
        ? AndroidBiometryStrength.strong
        : AndroidBiometryStrength.weak
      const options = {
        reason: 'Unlock SquadUp',
        cancelTitle: 'Cancel',
        androidTitle: 'Unlock SquadUp',
        androidSubtitle: 'Use your fingerprint or screen lock',
        androidConfirmationRequired: false,
        androidBiometryStrength: strength,
      }

      try {
        // Fall back to PIN / pattern / password, so users without enrolled
        // biometry (or after too many failed tries) aren't locked out.
        await BiometricAuth.authenticate({ ...options, allowDeviceCredential: true })
      } catch (first) {
        const userEnded =
          first instanceof BiometryError &&
          (DISMISSED.has(first.code) ||
            first.code === BiometryErrorType.authenticationFailed)
        // ColorOS / Realme UI can reject biometry combined with the device
        // credential. If biometry itself is available, try it on its own.
        if (userEnded || !info.isAvailable) throw first
        await BiometricAuth.authenticate({ ...options, allowDeviceCredential: false })
      }
      setStatus('unlocked')
    } catch (e) {
      setStatus('locked')
      if (e instanceof BiometryError && DISMISSED.has(e.code)) return
      setError(e instanceof Error ? e.message : 'Authentication failed')
    } finally {
      authenticatingRef.current = false
    }
  }, [])

  // On launch: see what the device supports, then prompt straight away.
  useEffect(() => {
    if (!startsLockedRef.current) return
    let cancelled = false
    let timer: number | undefined

    void (async () => {
      try {
        await simulateOnWeb()
        const info = await BiometricAuth.checkBiometry()
        if (cancelled) return

        if (!info.isAvailable && !info.deviceIsSecure) {
          setStatus('unavailable')
          setError(info.reason || null)
          return
        }
        setStatus('locked')
        timer = window.setTimeout(() => void unlock(), PROMPT_DELAY_MS)
      } catch (e) {
        if (cancelled) return
        setStatus('unavailable')
        setError(e instanceof Error ? e.message : null)
      }
    })()

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [unlock])

  // Lock again when the app returns from the background.
  useEffect(() => {
    let handle: PluginListenerHandle | undefined
    let removed = false

    void App.addListener('appStateChange', ({ isActive }) => {
      // The PIN / pattern screen is a separate activity, so the app goes
      // inactive while it's open. That isn't the user leaving the app.
      if (authenticatingRef.current) return

      if (!isActive) {
        backgroundedAtRef.current = Date.now()
        return
      }

      const leftAt = backgroundedAtRef.current
      backgroundedAtRef.current = null
      if (
        enabledRef.current &&
        canLock &&
        leftAt !== null &&
        Date.now() - leftAt >= RELOCK_AFTER_MS &&
        statusRef.current === 'unlocked'
      ) {
        setStatus('locked')
        window.setTimeout(() => void unlock(), PROMPT_DELAY_MS)
      }
    }).then((h) => {
      if (removed) void h.remove()
      else handle = h
    })

    return () => {
      removed = true
      void handle?.remove()
    }
  }, [unlock])

  // Only offered when the device has no way to authenticate.
  const skip = useCallback(() => setStatus('unlocked'), [])

  // Lock straight away, e.g. from the Profile page's "Test biometric lock".
  const lockNow = useCallback(() => {
    if (!canLock) return
    setStatus('locked')
    void unlock()
  }, [unlock])

  return { status, error, unlock, skip, lockNow }
}
