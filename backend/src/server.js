import crypto from 'node:crypto'
import 'dotenv/config'
import bcrypt from 'bcryptjs'
import cors from 'cors'
import express from 'express'
import jwt from 'jsonwebtoken'
import { PrismaClient } from '@prisma/client'
import { makePlan } from './agent.js'
import { formatUser, norm, rankUsers } from './matching.js'
import { sendPush } from './push.js'

const prisma = new PrismaClient()
const app = express()
const PORT = Number(process.env.PORT || 5000)
const JWT_SECRET = process.env.JWT_SECRET_KEY || 'squadup-local-dev-jwt-secret-key-at-least-32-chars'

app.use(cors())
app.use(express.json())

const USER_INCLUDE = { skills: { include: { skill: true } } }
const PROJECT_INCLUDE = {
  owner: true,
  roles: { include: { skill: true } },
  members: { include: { user: { include: USER_INCLUDE } } },
}

function signToken(userId) {
  return jwt.sign({ sub: userId }, JWT_SECRET)
}

async function auth(req, res, next) {
  const h = req.headers.authorization || ''
  const token = h.startsWith('Bearer ') ? h.slice(7) : ''
  if (!token) return res.status(401).json({ error: 'Missing token' })
  try {
    const payload = jwt.verify(token, JWT_SECRET)
    const user = await prisma.user.findUnique({ where: { id: payload.sub }, include: USER_INCLUDE })
    if (!user) return res.status(401).json({ error: 'Invalid user' })
    req.user = user
    next()
  } catch {
    res.status(401).json({ error: 'Invalid token' })
  }
}

async function syncUserSkills(userId, skillsInput) {
  const names = []
  const levels = new Map()
  for (const item of skillsInput || []) {
    const rawName = typeof item === 'string' ? item : item?.name
    const clean = String(rawName || '').trim()
    if (!clean) continue
    names.push(clean)
    const lvl = typeof item === 'object' && item?.level ? Number(item.level) : 3
    levels.set(clean.toLowerCase(), Math.max(1, Math.min(5, Math.round(lvl))))
  }
  await prisma.userSkill.deleteMany({ where: { userId } })
  for (const name of [...new Map(names.map((n) => [n.toLowerCase(), n])).values()]) {
    const skill = await prisma.skill.upsert({
      where: { name },
      update: {},
      create: { name },
    })
    await prisma.userSkill.create({
      data: { userId, skillId: skill.id, level: levels.get(name.toLowerCase()) || 3 },
    })
  }
}

function formatProject(p, { withMembers = false, showCode = false } = {}) {
  const needed = (p.roles || []).map((r) => r.skill?.name || r.roleName)
  const out = {
    id: p.id,
    title: p.title,
    description: p.description || '',
    domain: p.domain || '',
    needed_skills: needed,
    roles: (p.roles || []).map((r) => ({ id: r.id, roleName: r.roleName, skill: r.skill?.name || null })),
    owner: { id: p.owner.id, name: p.owner.name },
  }
  if (showCode) out.join_code = p.joinCode
  if (withMembers) {
    out.members = (p.members || []).map((m) => ({ ...formatUser(m.user), role_name: m.roleName || 'Member' }))
  }
  return out
}

app.get('/api/health', (_req, res) => res.json({ ok: true, engine: 'node-prisma' }))

// ---------- auth ----------
app.post('/api/auth/register', async (req, res) => {
  const { name, email, password, skills, college } = req.body || {}
  if (!name || !email || !password) return res.status(400).json({ error: 'name, email, password required' })
  const normalizedEmail = String(email).trim().toLowerCase()
  const exists = await prisma.user.findUnique({ where: { email: normalizedEmail } })
  if (exists) return res.status(409).json({ error: 'Email already registered' })

  const user = await prisma.user.create({
    data: {
      email: normalizedEmail,
      name: String(name).trim(),
      passwordHash: bcrypt.hashSync(String(password), 10),
      college: college ? String(college).trim() : null,
    },
  })
  if (Array.isArray(skills) && skills.length) await syncUserSkills(user.id, skills)
  const full = await prisma.user.findUnique({ where: { id: user.id }, include: USER_INCLUDE })
  res.status(201).json({ token: signToken(user.id), user: formatUser(full) })
})

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {}
  const user = await prisma.user.findUnique({
    where: { email: String(email || '').trim().toLowerCase() },
    include: USER_INCLUDE,
  })
  if (!user || !bcrypt.compareSync(String(password || ''), user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid credentials' })
  }
  res.json({ token: signToken(user.id), user: formatUser(user) })
})

// ---------- profile ----------
app.get('/api/me', auth, (req, res) => res.json(formatUser(req.user)))

app.put('/api/me', auth, async (req, res) => {
  const { name, bio, college, availability, skills } = req.body || {}
  await prisma.user.update({
    where: { id: req.user.id },
    data: {
      ...(name !== undefined ? { name: String(name).trim() } : {}),
      ...(bio !== undefined ? { bio: String(bio) } : {}),
      ...(college !== undefined ? { college: String(college) } : {}),
      ...(availability !== undefined ? { availability: String(availability) } : {}),
    },
  })
  if (Array.isArray(skills)) await syncUserSkills(req.user.id, skills)
  const updated = await prisma.user.findUnique({ where: { id: req.user.id }, include: USER_INCLUDE })
  res.json(formatUser(updated))
})

// ---------- push notifications ----------
// The app sends its FCM token after login; one row per device.
app.post('/api/me/push-token', auth, async (req, res) => {
  const token = String(req.body?.token || '').trim()
  if (!token || token.length > 4096) return res.status(400).json({ error: 'token required' })
  const platform = String(req.body?.platform || 'android').slice(0, 20)
  await prisma.pushToken.upsert({
    where: { token },
    update: { userId: req.user.id, platform },
    create: { token, userId: req.user.id, platform },
  })
  res.json({ ok: true })
})

// Called on sign-out, so this device stops getting the previous user's notifications.
app.delete('/api/me/push-token', auth, async (req, res) => {
  const token = String(req.body?.token || '').trim()
  if (token) await prisma.pushToken.deleteMany({ where: { token, userId: req.user.id } })
  res.json({ ok: true })
})

app.get('/api/users', auth, async (req, res) => {
  const q = norm(req.query.q)
  const skill = norm(req.query.skill)
  const users = await prisma.user.findMany({ include: USER_INCLUDE })
  const out = []
  for (const u of users) {
    const formatted = formatUser(u)
    const blob = `${formatted.name} ${formatted.bio} ${formatted.college} ${formatted.skills.join(' ')}`.toLowerCase()
    const hasSkill = !skill || formatted.skills.some((s) => s.toLowerCase() === skill)
    if (blob.includes(q) && hasSkill) out.push(formatted)
  }
  res.json(out)
})

// ---------- projects ----------
app.get('/api/projects', auth, async (req, res) => {
  const q = norm(req.query.q)
  const selected = String(req.query.skill || '')
    .split(',')
    .map(norm)
    .filter(Boolean)
  const projects = await prisma.project.findMany({
    include: PROJECT_INCLUDE,
    orderBy: { createdAt: 'desc' },
  })
  const out = []
  for (const p of projects) {
    const formatted = formatProject(p)
    const blob = `${formatted.title} ${formatted.description} ${formatted.domain}`.toLowerCase()
    if (!blob.includes(q)) continue
    if (!selected.length) {
      out.push(formatted)
      continue
    }
    const projSkills = new Set(formatted.needed_skills.map((s) => s.toLowerCase()))
    const hits = selected.filter((s) => projSkills.has(s)).length
    if (hits > 0) out.push({ ...formatted, _hits: hits })
  }
  if (selected.length) out.sort((a, b) => b._hits - a._hits)
  res.json(out.map(({ _hits, ...rest }) => rest))
})

app.post('/api/projects', auth, async (req, res) => {
  const { title, description, domain, needed_skills } = req.body || {}
  if (!title || !String(title).trim()) return res.status(400).json({ error: 'title required' })

  const joinCode = crypto.randomBytes(6).toString('base64url').slice(0, 8)
  const project = await prisma.project.create({
    data: {
      ownerId: req.user.id,
      title: String(title).trim(),
      description: description ? String(description) : '',
      domain: domain ? String(domain) : null,
      joinCode,
      members: { create: { userId: req.user.id, roleName: 'Owner' } },
    },
  })

  for (const raw of needed_skills || []) {
    const name = String(raw || '').trim()
    if (!name) continue
    const skill = await prisma.skill.upsert({ where: { name }, update: {}, create: { name } })
    await prisma.projectRole.create({
      data: { projectId: project.id, roleName: `${name} Builder`, skillId: skill.id },
    })
  }

  const full = await prisma.project.findUnique({ where: { id: project.id }, include: PROJECT_INCLUDE })
  res.status(201).json(formatProject(full, { withMembers: true, showCode: true }))
})

app.get('/api/projects/:pid', auth, async (req, res) => {
  const p = await prisma.project.findUnique({ where: { id: req.params.pid }, include: PROJECT_INCLUDE })
  if (!p) return res.status(404).json({ error: 'Project not found' })
  res.json(formatProject(p, { withMembers: true, showCode: p.ownerId === req.user.id }))
})

app.get('/api/projects/:pid/matches', auth, async (req, res) => {
  const p = await prisma.project.findUnique({ where: { id: req.params.pid }, include: PROJECT_INCLUDE })
  if (!p) return res.status(404).json({ error: 'Project not found' })
  const excludeIds = new Set(p.members.map((m) => m.userId))
  const needed = p.roles.map((r) => r.skill?.name || r.roleName)
  const minPct = Math.max(0, Math.min(100, Number(req.query.min_pct) || 0))
  const users = await prisma.user.findMany({ include: USER_INCLUDE })
  res.json(rankUsers(users, needed, { excludeIds, minScore: minPct / 100 }))
})

app.post('/api/projects/join', auth, async (req, res) => {
  const code = String(req.body?.code || '').trim()
  const p = await prisma.project.findUnique({ where: { joinCode: code }, include: PROJECT_INCLUDE })
  if (!p) return res.status(404).json({ error: 'Invalid code' })
  const already = p.ownerId === req.user.id || p.members.some((m) => m.userId === req.user.id)
  await prisma.membership.upsert({
    where: { projectId_userId: { projectId: p.id, userId: req.user.id } },
    update: {},
    create: { projectId: p.id, userId: req.user.id, roleName: 'Member' },
  })
  const full = await prisma.project.findUnique({ where: { id: p.id }, include: PROJECT_INCLUDE })
  res.json(formatProject(full, { withMembers: true }))
  if (!already) {
    void sendPush(prisma, [p.ownerId], {
      title: 'New teammate',
      body: `${req.user.name} joined ${p.title}`,
      route: `/project/${p.id}`,
    })
  }
})

// ---------- join requests ----------
app.post('/api/projects/:pid/requests', auth, async (req, res) => {
  const p = await prisma.project.findUnique({ where: { id: req.params.pid } })
  if (!p) return res.status(404).json({ error: 'Project not found' })
  const jr = await prisma.joinRequest.create({
    data: { projectId: p.id, userId: req.user.id, message: req.body?.message || '' },
  })
  res.status(201).json(jr)
  if (p.ownerId !== req.user.id) {
    void sendPush(prisma, [p.ownerId], {
      title: 'Join request',
      body: `${req.user.name} wants to join ${p.title}`,
      route: `/project/${p.id}`,
    })
  }
})

app.get('/api/projects/:pid/requests', auth, async (req, res) => {
  const p = await prisma.project.findUnique({ where: { id: req.params.pid } })
  if (!p) return res.status(404).json({ error: 'Project not found' })
  if (p.ownerId !== req.user.id) return res.status(403).json({ error: 'Owner only' })
  const rows = await prisma.joinRequest.findMany({
    where: { projectId: p.id },
    include: { user: { include: USER_INCLUDE } },
  })
  res.json(rows.map((r) => ({ id: r.id, status: r.status, message: r.message, user: formatUser(r.user) })))
})

app.post('/api/requests/:rid/respond', auth, async (req, res) => {
  const jr = await prisma.joinRequest.findUnique({
    where: { id: req.params.rid },
    include: { project: true },
  })
  if (!jr) return res.status(404).json({ error: 'Request not found' })
  if (jr.project.ownerId !== req.user.id) return res.status(403).json({ error: 'Owner only' })
  const status = req.body?.status === 'accepted' ? 'accepted' : 'rejected'
  const updated = await prisma.joinRequest.update({ where: { id: jr.id }, data: { status } })
  if (status === 'accepted') {
    await prisma.membership.upsert({
      where: { projectId_userId: { projectId: jr.projectId, userId: jr.userId } },
      update: {},
      create: { projectId: jr.projectId, userId: jr.userId, roleName: 'Member' },
    })
  }
  res.json(updated)
  void sendPush(prisma, [jr.userId], {
    title: status === 'accepted' ? "You're in!" : 'Join request declined',
    body:
      status === 'accepted'
        ? `${req.user.name} accepted you into ${jr.project.title}`
        : `${req.user.name} declined your request for ${jr.project.title}`,
    route: `/project/${jr.projectId}`,
  })
})

// ---------- agent (propose -> AgentAction -> user approves -> send) ----------
app.post('/api/agent/plan', auth, async (req, res) => {
  const goal = String(req.body?.goal || '').trim()
  if (!goal) return res.status(400).json({ error: 'goal required' })
  const rawPct = Number(req.body?.min_pct || 0)
  const minPct = Number.isFinite(rawPct) ? Math.max(0, Math.min(100, Math.round(rawPct))) : 0

  const users = await prisma.user.findMany({ include: USER_INCLUDE })
    const plan = await makePlan(req.user, users, goal, minPct, {
    loadMyProjects: () =>
      prisma.project.findMany({
        where: { OR: [{ ownerId: req.user.id }, { members: { some: { userId: req.user.id } } }] },
        include: PROJECT_INCLUDE,
      }),
  })
  const action = await prisma.agentAction.create({
    data: {
      userId: req.user.id,
      goal,
      type: 'team_plan',
      payload: plan,
      why: `Shortlisted ${plan.matches.length} matches (> ${minPct}%) via ${plan.mode}`,
      status: 'pending',
    },
  })
  res.json({ ...plan, action_id: action.id })
})

app.post('/api/agent/approve', auth, async (req, res) => {
  const { drafts = [], action_id } = req.body || {}
  if (!action_id) return res.status(400).json({ error: 'action_id required' })

  const action = await prisma.agentAction.findFirst({
    where: { id: String(action_id), userId: req.user.id, type: 'team_plan' },
  })
  if (!action) return res.status(404).json({ error: 'plan not found' })

  const claimed = await prisma.agentAction.updateMany({
    where: { id: action.id, status: 'pending' },
    data: { status: 'approved' },
  })
  if (claimed.count === 0) return res.status(409).json({ error: 'plan already handled' })

  const allowed = new Set((action.payload?.drafts || []).map((d) => String(d.to_user_id)))
  const done = new Set()
  let sent = 0

  const invited = []
  for (const d of drafts) {
    const to = String(d?.to_user_id || '')
    const body = String(d?.body || '').trim().slice(0, 1000)
    if (!allowed.has(to) || done.has(to) || !body) continue
    done.add(to)
    await prisma.agentAction.create({
      data: {
        userId: req.user.id,
        goal: 'Send team invite',
        type: 'invite_message',
        payload: {
          to_user_id: to,
          from_id: req.user.id,
          from_name: req.user.name,
          body,
          plan_id: action.id,
        },
        why: 'Approved by user in Team Finder',
        status: 'sent',
      },
    })
    sent += 1
    invited.push(target.id)
  }
  res.json({ sent })
  void sendPush(prisma, invited, {
    title: 'Team invite',
    body: `${req.user.name} invited you to their hackathon team`,
    route: '/profile',
  })
})


app.get('/api/agent/actions', auth, async (req, res) => {
  const actions = await prisma.agentAction.findMany({
    where: { userId: req.user.id },
    orderBy: { createdAt: 'desc' },
    take: 25,
  })
  res.json(actions)
})

app.get('/api/messages', auth, async (req, res) => {
  const rows = await prisma.agentAction.findMany({
    where: { type: 'invite_message', status: 'sent' },
    orderBy: { createdAt: 'desc' },
  })
  const inbox = rows
    .filter((r) => r.payload && r.payload.to_user_id === req.user.id)
    .map((r) => ({
      id: r.id,
      from: { id: r.payload.from_id, name: r.payload.from_name },
      to_id: r.payload.to_user_id,
      body: r.payload.body,
      created_at: r.createdAt.toISOString(),
    }))
  res.json(inbox)
})

app.listen(PORT, '0.0.0.0', () => {
  console.log(`SquadUp Node+Prisma API listening on http://0.0.0.0:${PORT}`)
})
