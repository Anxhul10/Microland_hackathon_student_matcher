import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, Camera, KeyRound, QrCode } from 'lucide-react'
import { api } from '../api.ts'
import { isNative, scanQR } from '../native.ts'
import { PageHeader } from '../components/ui.tsx'

export default function Join() {
  const nav = useNavigate()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function join(c: string) {
    setErr('')
    setBusy(true)
    try {
      const p = await api.join(c.trim())
      nav(`/project/${p.id}`)
    } catch (error) {
      setErr((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function scan() {
    setErr('')
    try {
      const c = await scanQR()
      if (c) await join(c)
    } catch (error) {
      setErr((error as Error).message)
    }
  }

  return (
    <>
      <PageHeader title="Join a Team" subtitle="Scan a teammate's QR or enter their invite code" />

      <article className="card center" style={{ padding: '24px 16px' }}>
        <div className="empty-icon" style={{ margin: '0 auto' }}><QrCode size={24} /></div>
        <h3>{isNative ? 'Scan project QR code' : 'Quick join with invite code'}</h3>
        <p className="muted">Open a project on a teammate's screen to get its QR code.</p>
        <button type="button" className="btn full" onClick={() => void scan()} disabled={busy}>
          <Camera size={18} /> {isNative ? 'Open QR scanner' : 'Enter code prompt'}
        </button>
      </article>

      <form className="card" onSubmit={(e) => { e.preventDefault(); void join(code) }}>
        <div className="field">
          <label className="field-label" htmlFor="join-code">Or enter invite code</label>
          <div className="input-wrap">
            <span className="input-icon"><KeyRound size={17} /></span>
            <input
              id="join-code"
              name="code"
              className="has-icon"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="e.g. ogZ91ulW"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </div>
        </div>
        <button className="btn ghost full" type="submit" disabled={busy || !code.trim()}>
          {busy ? 'Joining...' : 'Join project'}
        </button>
      </form>

      {err && <div className="error-banner" role="alert"><AlertCircle size={16} />{err}</div>}
    </>
  )
}
