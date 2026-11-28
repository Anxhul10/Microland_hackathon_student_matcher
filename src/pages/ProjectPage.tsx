import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { AlertCircle, ArrowLeft, Check, Copy, Users } from 'lucide-react'
import { api } from '../api.ts'
import type { MatchItem, ProjectSummary } from '../types.ts'
import { Avatar, EmptyState, MatchMeter, PageHeader, SkeletonList } from '../components/ui.tsx'

export default function ProjectPage() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const [p, setP] = useState<ProjectSummary | null>(null)
  const [matches, setMatches] = useState<MatchItem[]>([])
  const [err, setErr] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let active = true
    api.project(id)
      .then((proj) => { if (active) setP(proj) })
      .catch((error: Error) => { if (active) setErr(error.message) })
    api.matches(id)
      .then((m) => { if (active) setMatches(m) })
      .catch(() => {})
    return () => { active = false }
  }, [id])

  const copyCode = async () => {
    if (!p?.join_code) return
    try {
      await navigator.clipboard?.writeText(p.join_code)
    } catch {
      // ignore clipboard errors
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  if (err) {
    return (
      <>
        <PageHeader title="Project" right={<button type="button" className="btn ghost small" onClick={() => nav(-1)}><ArrowLeft size={16} /> Back</button>} />
        <div className="error-banner" role="alert"><AlertCircle size={16} />{err}</div>
      </>
    )
  }

  if (!p) return <><PageHeader title="Project" /><SkeletonList count={3} /></>

  return (
    <>
      <PageHeader
        title={p.title}
        subtitle={`Led by ${p.owner.name}`}
        right={
          <button type="button" className="btn ghost small" onClick={() => nav(-1)}>
            <ArrowLeft size={16} /> Back
          </button>
        }
      />

      <article className="card">
        <p>{p.description || 'No description provided yet.'}</p>
        {p.needed_skills.length > 0 && (
          <div className="chips">
            {p.needed_skills.map((s) => <span key={s} className="badge primary">{s}</span>)}
          </div>
        )}
      </article>

      {p.join_code && (
        <article className="card center">
          <h3>Invite teammates</h3>
          <p className="muted">Have a teammate scan this QR code in the Join tab</p>
          <div className="qr-box">
            <QRCodeSVG value={p.join_code} size={156} bgColor="#ffffff" fgColor="#0f172a" includeMargin />
          </div>
          <button type="button" className="btn soft small" onClick={() => void copyCode()} style={{ alignSelf: 'center' }}>
            {copied ? <><Check size={15} /> Copied {p.join_code}</> : <><Copy size={15} /> Code: {p.join_code}</>}
          </button>
        </article>
      )}

      <div className="section-head">
        <span className="section-label">Team ({p.members?.length ?? 0})</span>
      </div>
      {(p.members || []).map((m) => (
        <article key={m.id} className="card">
          <div className="row-start">
            <Avatar name={m.name} size={38} />
            <div style={{ minWidth: 0 }}>
              <h3>{m.name}</h3>
              <p className="muted">{m.skills.join(' · ') || 'No skills listed'}</p>
            </div>
          </div>
        </article>
      ))}

      <div className="section-head">
        <span className="section-label">Suggested matches</span>
      </div>
      {matches.map((m) => (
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
          <p className="muted">{m.why}</p>
        </article>
      ))}
      {!matches.length && <EmptyState icon={Users} title="No matches yet" hint="New builders with matching skills will appear here." />}
    </>
  )
}
