import { Capacitor } from '@capacitor/core'

declare global {
  interface Window {
    SquadUpNative?: {
      isPushReady?: () => boolean
    }
  }
}

export const isNative = Capacitor.isNativePlatform()

export async function biometricUnlock(): Promise<boolean> {
  if (!isNative) return true
  try {
    const { BiometricAuth } = await import('@aparajita/capacitor-biometric-auth')
    const info = await BiometricAuth.checkBiometry()
    if (!info.isAvailable) return true
    await BiometricAuth.authenticate({
      reason: 'Unlock SquadUp',
      allowDeviceCredential: true,
      androidTitle: 'SquadUp',
    })
    return true
  } catch {
    return false
  }
}

export async function scanQR(): Promise<string | null> {
  if (!isNative) return window.prompt('Enter join code (QR scanning works in the mobile app):')
  const { BarcodeScanner } = await import('@capacitor-mlkit/barcode-scanning')
  const perm = await BarcodeScanner.requestPermissions()
  if (perm.camera !== 'granted' && perm.camera !== 'limited') throw new Error('Camera permission denied')
  const { barcodes } = await BarcodeScanner.scan()
  return barcodes[0]?.rawValue ?? null
}

export async function registerPush(onToken: (token: string) => void): Promise<void> {
  if (!isNative) return
  if (window.SquadUpNative?.isPushReady?.() !== true) {
    console.info('Push skipped: google-services.json not configured')
    return
  }
  try {
    const { PushNotifications } = await import('@capacitor/push-notifications')
    const perm = await PushNotifications.requestPermissions()
    if (perm.receive !== 'granted') return
    await PushNotifications.addListener('registration', (t) => onToken(t.value))
    await PushNotifications.register()
  } catch (e) {
    console.warn('Push setup skipped:', e)
  }
}
