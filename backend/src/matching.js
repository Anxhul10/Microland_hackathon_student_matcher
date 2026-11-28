export function norm(s) {
  return String(s || '').trim().toLowerCase()
}

export function formatUser(u) {
  const skills = (u.skills || []).map((us) => us.skill.name)
  const skillLevels = (u.skills || []).map((us) => ({
    name: us.skill.name,
    level: us.level,
  }))
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    bio: u.bio || '',
    college: u.college || '',
    availability: u.availability || '',
    skills,
    skill_levels: skillLevels,
  }
}

export function scoreUser(needed, user) {
  const need = new Set((needed || []).map(norm).filter(Boolean))
  const have = new Map()
  for (const us of user.skills || []) {
    have.set(norm(us.skill.name), { name: us.skill.name, level: us.level })
  }
  const overlap = []
  for (const [k, v] of have.entries()) {
    if (need.has(k)) overlap.push(v)
  }
  const score = need.size ? overlap.length / need.size : 0
  let why = overlap.length
    ? `Has ${overlap.map((o) => `${o.name} (Lv ${o.level})`).join(', ')} (${overlap.length}/${need.size} needed skills)`
    : 'No direct skill overlap'
  if (user.availability) why += `; available ${user.availability}`
  return { score: Math.round(score * 100) / 100, why }
}

export function rankUsers(users, needed, { excludeIds = new Set(), limit = 5, minScore = 0 } = {}) {
  const ranked = []
  for (const u of users) {
    if (excludeIds.has(u.id)) continue
    const { score, why } = scoreUser(needed, u)
    if (score > minScore) {
      ranked.push({ user: formatUser(u), score, why })
    }
  }
  ranked.sort((a, b) => b.score - a.score)
  return ranked.slice(0, limit)
}
