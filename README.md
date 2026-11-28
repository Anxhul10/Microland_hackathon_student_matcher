# SquadUp — Student Team Matcher

A React + TypeScript + Capacitor 8 mobile & web app backed by a Node.js / Express + Prisma API.

```
├── src/        React 19 + TypeScript mobile-first UI (Explore, Team Finder, QR Join, Profile)
├── android/    Capacitor 8 native Android project (biometric lock, QR scanner, push guard)
└── backend/    Express + Prisma ORM API (SQLite locally, Groq tool-calling agent, 508-user seed)
```

## Run locally

**1. Backend**
```bash
cd backend
npm install
cp .env.example .env        # optional: add GROQ_API_KEY
npx prisma generate
npx prisma db push
node prisma/seed.js         # seeds 508 builders + 10 projects (demo@squadup.dev / demo1234)
npm start                   # http://localhost:5000
```

**2. Web**
```bash
npm install
cp .env.example .env        # set VITE_API_URL (http://localhost:5000 for web, LAN IP for phone)
npm run dev                 # http://localhost:5173
```

**3. Android**
```bash
npm run build
npx cap sync android
npx cap open android
```
Or run `./gradlew assembleDebug` inside `android/`.
