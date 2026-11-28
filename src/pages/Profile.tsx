import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Check, Fingerprint, Inbox, LogOut, Monitor, Moon, Sun } from 'lucide-react'
import { api } from '../api.ts'
import { isNative } from '../native.ts'
import { THEME_CHANGE_EVENT, getTheme, setTheme } from '../theme.ts'
import type { ThemeChoice } from '../theme.ts'
import type { InboxMessage, UserProfile } from '../types.ts'
import { Avatar, EmptyState, PageHeader, SkeletonList } from '../components/ui.tsx'

export default function Profile({ onLogout, onLock }: { onLogout: () => void; onLock?: () => void }) {
  const [me, setMe] = useState<UserProfile | null>(null)
  const [skills, setSkills] = useState('')
  const [msgs, setMsgs] = useState<InboxMessage[]>([])
  const [theme, setT] = useState<'system' | 'light' | 'dark'>(getTheme() || 'system')
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => {
    const sync = () => setT(getTheme() || 'system')
    window.addEventListener(THEME_CHANGE_EVENT, sync)
    return () => window.removeEventListener(THEME_CHANGE_EVENT, sync)
  }, [])

  useEffect(() => {
    let active = true
    api.me()
      .then((u) => {
        if (!active) return
        setMe(u)
        setSkills(u.skills.join(', '))
      })
      .catch((error: Error) => {
        if (active) setErr(error.message)
      })
    api.messages()
      .then((m) => { if (active) setMsgs(m) })
      .catch(() => {})
    return () => { active = false }
  }, [])

  if (!me) {
    return (
      <>
        <PageHeader
          title="Profile"
          right={<button type="button" className="btn ghost small" onClick={onLogout}><LogOut size={15} /> Sign out</button>}
        />
        {err ? <div className="error-banner" role="alert">{err}</div> : <SkeletonList count={2} />}
      </>
    )
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!me) return
    setSaving(true)
    try {
      const u = await api.updateMe({
        name: me.name,
        bio: me.bio,
        availability: me.availability,
        college: me.college,
        skills: skills.split(',').map((s) => s.trim()).filter(Boolean),
      })
      setMe(u)
      setSaved(true)
      setTimeout(() => setSaved(false), 1600)
    } finally {
      setSaving(false)
    }
  }

  const pick = (t: 'system' | 'light' | 'dark') => {
    setT(t)
    setTheme((t === 'system' ? null : t) as ThemeChoice)
  }

  return (
    <>
      <PageHeader
        title="Profile"
        subtitle={me.email}
        right={
          <button type="button" className="btn ghost small" onClick={onLogout}>
            <LogOut size={15} /> Sign out
          </button>
        }
      />

      <article className="card">
        <div className="row-start">
          <Avatar name={me.name} size={48} />
          <div>
            <h3>{me.name}</h3>
            <span className="badge primary" style={{ marginTop: 4 }}>{me.availability || 'Flexible availability'}</span>
          </div>
        </div>
      </article>

      <form className="card" onSubmit={(e) => void save(e)}>
        <h3>Edit details</h3>
        <div className="field">
          <label className="field-label" htmlFor="prof-name">Name</label>
          <input id="prof-name" name="name" value={me.name} onChange={(e) => setMe({ ...me, name: e.target.value })} required />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="prof-bio">Bio</label>
          <textarea id="prof-bio" name="bio" rows={2} value={me.bio} onChange={(e) => setMe({ ...me, bio: e.target.value })} />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="prof-skills">Skills</label>
          <input id="prof-skills" name="skills" value={skills} onChange={(e) => setSkills(e.target.value)} placeholder="React, Flask, Figma" />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="prof-avail">Availability</label>
          <input id="prof-avail" name="availability" value={me.availability} onChange={(e) => setMe({ ...me, availability: e.target.value })} placeholder="Weekends" />
        </div>
        <button className="btn full" type="submit" disabled={saving}>
          {saved ? <><Check size={17} /> Saved</> : saving ? 'Saving...' : 'Save changes'}
        </button>
      </form>

      <div className="section-head"><span className="section-label">Appearance</span></div>
      <div className="segmented" role="group" aria-label="Color theme">
        <button type="button" className={theme === 'system' ? 'on' : ''} onClick={() => pick('system')}>
          <Monitor size={15} /> System
        </button>
        <button type="button" className={theme === 'light' ? 'on' : ''} onClick={() => pick('light')}>
          <Sun size={15} /> Light
        </button>
        <button type="button" className={theme === 'dark' ? 'on' : ''} onClick={() => pick('dark')}>
          <Moon size={15} /> Dark
        </button>
      </div>

      {isNative && onLock && (
        <button type="button" className="btn soft full" onClick={onLock}>
          <Fingerprint size={17} /> Test biometric lock
        </button>
      )}

      <div className="section-head">
        <span className="section-label">Inbox ({msgs.length})</span>
      </div>
      {msgs.map((m) => (
        <article key={m.id} className="card">
          <div className="row-start">
            <Avatar name={m.from.name} size={34} />
            <b>{m.from.name}</b>
          </div>
          <p className="muted">{m.body}</p>
        </article>
      ))}
      {!msgs.length && <EmptyState icon={Inbox} title="Inbox is empty" hint="Messages from teammates will appear here." />}
    </>
  )
}
