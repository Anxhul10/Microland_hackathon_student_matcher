import { useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { AlertCircle, Eye, EyeOff, Lock, Mail, Users } from 'lucide-react'
import { api, setToken } from '../api.ts'

export default function Login({ onAuth }: { onAuth: () => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [f, setF] = useState({ name: '', email: 'demo@squadup.dev', password: 'demo1234', skills: '' })
  const [showPw, setShowPw] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      const res = mode === 'login'
        ? await api.login(f.email, f.password)
        : await api.register({ ...f, skills: f.skills.split(',').map((s) => s.trim()).filter(Boolean) })
      setToken(res.token)
      onAuth()
    } catch (error) {
      setErr((error as Error).message || 'Could not reach the server')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="center-screen">
      <div className="center" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="brand-mark"><Users size={26} /></div>
        <h1>SquadUp</h1>
        <p className="muted">Find builders and ship your next hackathon project.</p>
      </div>

      <div className="segmented" role="tablist" aria-label="Account mode">
        <button type="button" className={mode === 'login' ? 'on' : ''} onClick={() => { setMode('login'); setErr('') }}>
          Sign in
        </button>
        <button type="button" className={mode === 'register' ? 'on' : ''} onClick={() => { setMode('register'); setErr('') }}>
          Create account
        </button>
      </div>

      <form className="card" onSubmit={(e) => void submit(e)} style={{ gap: 14 }}>
        {mode === 'register' && (
          <div className="field">
            <label className="field-label" htmlFor="auth-name">Full name</label>
            <input id="auth-name" name="name" autoComplete="name" placeholder="Alex Rivera" value={f.name} onChange={set('name')} required />
          </div>
        )}

        <div className="field">
          <label className="field-label" htmlFor="auth-email">Email</label>
          <div className="input-wrap">
            <span className="input-icon"><Mail size={17} /></span>
            <input
              id="auth-email"
              name="email"
              type="email"
              className="has-icon"
              autoComplete="username"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="you@university.edu"
              value={f.email}
              onChange={set('email')}
              required
            />
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="auth-pw">Password</label>
          <div className="input-wrap">
            <span className="input-icon"><Lock size={17} /></span>
            <input
              id="auth-pw"
              name="password"
              type={showPw ? 'text' : 'password'}
              className="has-icon has-action"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={f.password}
              onChange={set('password')}
              required
            />
            <button
              type="button"
              className="input-action"
              aria-pressed={showPw}
              aria-label={showPw ? 'Hide password' : 'Show password'}
              onClick={() => setShowPw(!showPw)}
            >
              {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        {mode === 'register' && (
          <div className="field">
            <label className="field-label" htmlFor="auth-skills">Skills</label>
            <input
              id="auth-skills"
              name="skills"
              placeholder="React, Python, Figma"
              value={f.skills}
              onChange={set('skills')}
            />
          </div>
        )}

        {err && <div className="error-banner" role="alert"><AlertCircle size={16} />{err}</div>}

        <button className="btn full" type="submit" disabled={busy}>
          {busy ? 'Please wait...' : mode === 'login' ? 'Sign in' : 'Create account'}
        </button>
      </form>
    </div>
  )
}
