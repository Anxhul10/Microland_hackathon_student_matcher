import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, ChevronRight, FolderSearch, Plus, Search, X } from 'lucide-react'
import { api } from '../api.ts'
import type { ProjectSummary } from '../types.ts'
import { Avatar, EmptyState, PageHeader, SkeletonList } from '../components/ui.tsx'

export default function Feed() {
  const [projects, setProjects] = useState<ProjectSummary[]>([])
  const [knownSkills, setKnownSkills] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState('')
  const [selectedSkills, setSelectedSkills] = useState<string[]>([])
  const [err, setErr] = useState('')
  const [adding, setAdding] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ title: '', description: '', skills: '' })

  const fetchProjects = useCallback(async (query: string, skills: string[]) => {
    try {
      const data = await api.projects(query, skills)
      setProjects(data)
      setKnownSkills((prev) => [...new Set([...prev, ...data.flatMap((p) => p.needed_skills)])].sort())
      setErr('')
    } catch (error) {
      setErr((error as Error).message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    api.projects(q, selectedSkills)
      .then((data) => {
        if (!active) return
        setProjects(data)
        setKnownSkills((prev) => [...new Set([...prev, ...data.flatMap((p) => p.needed_skills)])].sort())
        setErr('')
      })
      .catch((error: Error) => {
        if (active) setErr(error.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [q, selectedSkills])

  const toggleSkill = (s: string) => {
    setLoading(true)
    setSelectedSkills((prev) =>
      prev.some((x) => x.toLowerCase() === s.toLowerCase())
        ? prev.filter((x) => x.toLowerCase() !== s.toLowerCase())
        : [...prev, s],
    )
  }

  async function create(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      await api.createProject({
        title: form.title,
        description: form.description,
        needed_skills: form.skills.split(',').map((s) => s.trim()).filter(Boolean),
      })
      setForm({ title: '', description: '', skills: '' })
      setAdding(false)
      setLoading(true)
      await fetchProjects(q, selectedSkills)
    } catch (error) {
      setErr((error as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Projects"
        subtitle={`${projects.length} open squad${projects.length === 1 ? '' : 's'}${selectedSkills.length ? ` · ${selectedSkills.length} selected` : ''}`}
        right={
          <button type="button" className="btn small" onClick={() => setAdding(!adding)} aria-expanded={adding}>
            {adding ? <><X size={16} /> Close</> : <><Plus size={16} /> New</>}
          </button>
        }
      />

      {adding && (
        <form className="card" onSubmit={(e) => void create(e)}>
          <h3>Start a new project</h3>
          <div className="field">
            <label className="field-label" htmlFor="proj-title">Project title</label>
            <input id="proj-title" name="title" placeholder="Campus Fintech Wallet" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="proj-desc">Description</label>
            <textarea id="proj-desc" name="description" rows={2} placeholder="What are you building?" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="proj-skills">Skills needed</label>
            <input id="proj-skills" name="skills" placeholder="React, Flask, UI/UX" value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} />
          </div>
          <button className="btn full" type="submit" disabled={saving}>{saving ? 'Creating...' : 'Create project'}</button>
        </form>
      )}

      <search>
        <div className="input-wrap">
          <span className="input-icon"><Search size={17} /></span>
          <input
            type="search"
            className="has-icon"
            aria-label="Search projects"
            placeholder="Search projects or skills..."
            autoCorrect="off"
            spellCheck={false}
            value={q}
            onChange={(e) => { setLoading(true); setQ(e.target.value) }}
          />
        </div>
      </search>

      <div className="scroller" role="region" aria-label="Filter by topics">
        <button
          type="button"
          className={`badge ${!selectedSkills.length ? 'on' : ''}`}
          aria-pressed={!selectedSkills.length}
          onClick={() => { setLoading(true); setSelectedSkills([]) }}
        >
          All
        </button>
        {knownSkills.map((s) => {
          const active = selectedSkills.some((x) => x.toLowerCase() === s.toLowerCase())
          return (
            <button
              key={s}
              type="button"
              className={`badge ${active ? 'on' : ''}`}
              aria-pressed={active}
              onClick={() => toggleSkill(s)}
            >
              {s}
            </button>
          )
        })}
      </div>

      {err && <div className="error-banner" role="alert"><AlertCircle size={16} />{err}</div>}
      {loading && !projects.length && <SkeletonList count={3} />}

      {projects.map((p) => (
        <Link key={p.id} to={`/project/${p.id}`} className="card-link-wrap">
          <article className="card">
            <div className="row">
              <div className="row-start">
                <Avatar name={p.owner.name} size={36} />
                <div>
                  <h3>{p.title}</h3>
                  <span className="muted">by {p.owner.name}</span>
                </div>
              </div>
              <ChevronRight size={18} className="muted" />
            </div>
            {p.description && <p className="muted">{p.description}</p>}
            {p.needed_skills.length > 0 && (
              <div className="chips">
                {p.needed_skills.map((s) => {
                  const matched = selectedSkills.some((x) => x.toLowerCase() === s.toLowerCase())
                  return <span key={s} className={`badge ${matched ? 'on' : 'primary'}`}>{s}</span>
                })}
              </div>
            )}
          </article>
        </Link>
      ))}

      {!loading && !projects.length && !err && (
        <EmptyState
          icon={FolderSearch}
          title="No matching projects"
          hint="Try clearing your filter or start a new squad."
          action={
            selectedSkills.length || q ? (
              <button type="button" className="btn ghost small" onClick={() => { setLoading(true); setQ(''); setSelectedSkills([]) }}>
                Clear filters
              </button>
            ) : null
          }
        />
      )}
    </>
  )
}
