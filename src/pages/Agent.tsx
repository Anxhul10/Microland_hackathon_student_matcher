import { useState } from 'react'
import type { FormEvent } from 'react'
import { AlertCircle, CheckCircle2, Search, Send, ShieldCheck, SlidersHorizontal, Users } from 'lucide-react'
import { api } from '../api.ts'
import type { DraftInvite, PlanResponse } from '../types.ts'
import { Avatar, EmptyState, MatchMeter, PageHeader } from '../components/ui.tsx'

const PRESETS = [
  'Build my team for a fintech hack (need React + backend + pitch)',
  'Looking for Python + ML + UI/UX teammates for an education app',
  'Need Flutter + Firebase + Figma builders for a campus sustainability project',
]

const THRESHOLDS = [0, 25, 50, 75]

interface EditableDraft extends DraftInvite {
  on: boolean
}

export default function Agent() {
  const [goal, setGoal] = useState(PRESETS[0])
  const [minPct, setMinPct] = useState(25)
  const [plan, setPlan] = useState<PlanResponse | null>(null)
  const [drafts, setDrafts] = useState<EditableDraft[]>([])
  const [busy, setBusy] = useState(false)
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState<number | null>(null)
  const [err, setErr] = useState('')

  async function run(e?: FormEvent) {
    e?.preventDefault()
    setBusy(true)
    setErr('')
    setPlan(null)
    setDone(null)
    try {
      const p = await api.plan(goal, minPct)
      setPlan(p)
      setDrafts((p.drafts || []).map((d) => ({ ...d, on: true })))
    } catch (error) {
      setErr((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function approve() {
    setSending(true)
    setErr('')
    try {
      const chosen = drafts.filter((d) => d.on)
      const res = await api.approve(
        chosen.map(({ to_user_id, body }) => ({ to_user_id, body })),
        plan?.action_id,
      )
      setDone(res.sent)
      setPlan(null)
    } catch (error) {
      setErr((error as Error).message)
    } finally {
      setSending(false)
    }
  }

  const nameOf = (id: string) => plan?.matches.find((m) => m.user.id === id)?.user.name

  return (
    <>
      <PageHeader title="Team Finder" subtitle="Describe what you need and review every invite" />

      <form className="card" onSubmit={(e) => void run(e)}>
        <div className="field">
          <label className="field-label" htmlFor="finder-goal">Project goal &amp; skills needed</label>
          <textarea
            id="finder-goal"
            name="goal"
            rows={3}
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="Describe your hackathon idea and the skills you're looking for..."
            required
          />
        </div>

        <div className="scroller" role="region" aria-label="Quick goal ideas">
          {PRESETS.map((preset, i) => (
            <button
              key={preset}
              type="button"
              className={`badge ${goal === preset ? 'primary' : ''}`}
              onClick={() => setGoal(preset)}
            >
              {i === 0 ? 'Fintech' : i === 1 ? 'ML + Web' : 'Mobile'}
            </button>
          ))}
        </div>

        <div className="field">
          <div className="row">
            <label className="field-label row-start" htmlFor="finder-threshold">
              <SlidersHorizontal size={14} /> Shortlist match greater than
            </label>
            <span className="badge primary">&gt; {minPct}%</span>
          </div>
          <input
            id="finder-threshold"
            name="min_pct"
            type="range"
            className="range-input"
            min={0}
            max={90}
            step={5}
            value={minPct}
            onChange={(e) => setMinPct(Number(e.target.value))}
          />
          <div className="chips">
            {THRESHOLDS.map((t) => (
              <button
                key={t}
                type="button"
                className={`badge ${minPct === t ? 'on' : ''}`}
                onClick={() => setMinPct(t)}
              >
                {t === 0 ? 'Any (>0%)' : `> ${t}%`}
              </button>
            ))}
          </div>
        </div>

        <div className="row-start muted" style={{ fontSize: '0.8rem' }}>
          <ShieldCheck size={15} /> Nothing is sent until you edit and approve.
        </div>

        <button className="btn full" type="submit" disabled={busy || !goal.trim()}>
          <Search size={17} /> {busy ? 'Searching teammates...' : 'Find teammates'}
        </button>
      </form>

      {err && <div className="error-banner" role="alert"><AlertCircle size={16} />{err}</div>}
      {done !== null && (
        <div className="ok-banner" role="status">
          <CheckCircle2 size={18} /> Sent {done} message{done === 1 ? '' : 's'}.
        </div>
      )}

      {plan && (
        <>
          <div className="section-head">
            <span className="section-label">Skills matched</span>
            <span className="badge">{plan.mode === 'rule-based' ? 'Skill match' : 'Smart match'}</span>
          </div>
          <div className="chips">
            {plan.skills_needed.map((s) => <span key={s} className="badge primary">{s}</span>)}
          </div>

          <div className="section-head">
            <span className="section-label">Shortlisted (&gt; {plan.min_pct ?? minPct}%) · {plan.matches.length}</span>
          </div>

          {!plan.matches.length ? (
            <EmptyState
              icon={Users}
              title={`No teammates above ${plan.min_pct ?? minPct}%`}
              hint="Lower the match threshold or include broader skills and search again."
              action={
                minPct > 0 ? (
                  <button type="button" className="btn soft small" onClick={() => setMinPct(0)}>
                    Reset threshold to Any (&gt;0%)
                  </button>
                ) : null
              }
            />
          ) : (
            <>
              {plan.matches.map((m) => (
                <article key={m.user.id} className="card">
                  <div className="row">
                    <div className="row-start">
                      <Avatar name={m.user.name} size={38} />
                      <div>
                        <h3>{m.user.name}</h3>
                        <span className="muted">{m.user.availability || 'Flexible'}</span>
                      </div>
                    </div>
                    <MatchMeter score={m.score} />
                  </div>
                  <p className="muted">Why: {m.why}</p>
                </article>
              ))}

              {plan.role_split.length > 0 && (
                <>
                  <div className="section-head">
                    <span className="section-label">Suggested role split</span>
                  </div>
                  {plan.role_split.map((r, i) => (
                    <article key={`${r.role}-${i}`} className="card">
                      <div className="row">
                        <h3>{r.role}</h3>
                        <span className="badge primary">{r.who}</span>
                      </div>
                      <p className="muted">{r.tasks}</p>
                    </article>
                  ))}
                </>
              )}

              {drafts.length > 0 && (
                <>
                  <div className="section-head">
                    <span className="section-label">Draft invites (edit, then approve)</span>
                  </div>
                  {drafts.map((d, i) => (
                    <label key={d.to_user_id} className="card choice-card">
                      <div className="row">
                        <div className="row-start">
                          <Avatar name={nameOf(d.to_user_id) || '?'} size={32} />
                          <b>To {nameOf(d.to_user_id)}</b>
                        </div>
                        <input
                          type="checkbox"
                          className="choice-check"
                          checked={d.on}
                          onChange={(e) => setDrafts(drafts.map((x, j) => (j === i ? { ...x, on: e.target.checked } : x)))}
                        />
                      </div>
                      <textarea
                        rows={3}
                        value={d.body}
                        onChange={(e) => setDrafts(drafts.map((x, j) => (j === i ? { ...x, body: e.target.value } : x)))}
                      />
                    </label>
                  ))}
                </>
              )}

              <article className="card">
                <h3>Next steps</h3>
                <ol className="steps-list">
                  {plan.next_steps.map((s, i) => <li key={i}>{s}</li>)}
                </ol>
              </article>

              <div className="row">
                <button
                  type="button"
                  className="btn"
                  style={{ flex: 2 }}
                  onClick={() => void approve()}
                  disabled={sending || !drafts.some((d) => d.on)}
                >
                  <Send size={16} /> {sending ? 'Sending...' : 'Approve & send'}
                </button>
                <button type="button" className="btn ghost" style={{ flex: 1 }} onClick={() => setPlan(null)}>
                  Discard
                </button>
              </div>
            </>
          )}
        </>
      )}
    </>
  )
}
