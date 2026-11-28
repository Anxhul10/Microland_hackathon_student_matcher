# Contributions

Who did what on `team-squadup`, based on commit authors in git. Merge commits
for pull requests (#1, #8, #10) are credited to whoever wrote the commits they
merged.

| Contributor | Commits |
|---|---|
| anxhul10 (Anshul Ekka) | `169c570`, `97ca143`, `8ed8391`, `105eaa0`, `9747b27`, `a423167`, `3a8defd`, `a005690`, merges `52da931` and `4d09405` |
| RishiTalluri (Rishi Talluri) | `e5a7c02`, `9ffb3c2` |

## anxhul10

### 1. CI and tooling

- **Added `.github/workflows/ci.yml`.** On pushes to `main` and on pull
  requests, it lints and builds the web app, then builds a debug Android APK
  (Node 22, Java 21). Both builds can be downloaded from each run.
- **Added `.github/dependabot.yml`.** It opens pull requests for npm updates
  every week and GitHub Actions updates every month.
- **Fixed `npm run lint` failing.** It was checking generated Android build
  output (`native-bridge.js`), so `android/` is now ignored in
  `eslint.config.js`.

### 2. Biometric lock

- **Fixed `npx cap sync android` failing** with "could not determine executable
  to run". `feat/biometric` had been created from a stale local `develop` that
  predated Capacitor, so `npm install` removed the Capacitor packages. The
  branch was moved forward to `origin/develop` and the plugin installed again.
- **Added `@capacitor/app`** to `package.json`. The biometric plugin needs it to
  detect when the app returns to the foreground, and Capacitor only installs the
  Android side of plugins the app lists itself.
- **Built the lock:** `src/biometric/useBiometricLock.ts`, `LockScreen.tsx`,
  `LockScreen.css`.
  - Prompts on launch, with PIN / pattern / password as a fallback.
  - Locks again after 30 seconds in the background. The PIN screen briefly
    sending the app to the background doesn't count as leaving.
  - Cancelling leaves the app locked with no error. Real failures are shown.
  - If the phone has no biometrics and no screen lock, it offers "Continue".
  - Fakes an enrolled fingerprint in `npm run dev` for browser testing.

### 3. Theme toggle

- **Built a light/dark toggle:** `src/theme/useTheme.ts`, `ThemeToggle.tsx`,
  `ThemeToggle.css`.
- **Dark mode was tied to the system setting** through a CSS media query, so the
  app couldn't override it. Changed it to a `data-theme` attribute on `<html>`.
- **Added a script to `index.html`** that applies the saved theme before
  anything shows, so there's no flash of the wrong theme.

### 4. Fixes while merging `develop` into `team-squadup`

`team-squadup` had built its own biometric lock and theme switching. We kept
`develop`'s versions and changed what was needed for them to work in SquadUp.

#### Merge 1 (`52da931`)

**Biometric lock**
- Locks only when someone is signed in, and doesn't prompt right after signing
  in (`useBiometricLock(authed)`).
- **Fixed:** signing out from the lock screen and signing back in landed on the
  lock again. Signing out now resets it.
- Never locks in a production web build.
- Added a **Sign out** button to the lock screen.
- Restyled the lock screen with SquadUp's colours, because the `index.css`
  variables it used were deleted.
- Removed the duplicate `biometricUnlock()` from `src/native.ts`. Nothing used it
  any more, and it caused a build warning.

**Theme**
- **Fixed:** the header toggle and the Profile page's System/Light/Dark picker
  were two separate systems. Both now use `src/theme.ts`, which fires
  `THEME_CHANGE_EVENT` so they always agree.
- **Fixed:** a floating toggle covered the Sign out and Back buttons. It now
  sits inside `PageHeader` (`src/components/ui.tsx`, plus `.appbar-actions` in
  `src/styles.css`).
- Restyled the toggle with SquadUp's colours.

**Files merged by hand**
- `package.json`: kept both sides' dependencies.
- `package-lock.json`: regenerated with `npm install` rather than merged by hand.
- Gradle files: regenerated with `npx cap sync android`.
- `index.html`: kept `develop`'s favicon and theme script with SquadUp's
  viewport and title.
- `src/index.css`: kept its deletion; `styles.css` replaces it.

#### Merge 2 (`4d09405`)

The realme/ColorOS fix (`9ffb3c2`) had been made to the old lock. We moved its
behaviour into `useBiometricLock.ts`, so there's still one lock:
- A 350 ms wait before prompting.
- Strong biometry when the phone has it, otherwise weak.
- A retry with biometry alone if ColorOS rejects "biometry or PIN".

We also connected the Profile page's "Test biometric lock" button to the hook
through a new `lockNow()`.

### 5. Setup fixes (local only, nothing committed)

| Problem | Fix |
|---|---|
| `npx cap run android`: `ERR_SDK_NOT_FOUND` | Set `ANDROID_HOME="$HOME/Android/Sdk"` |
| Gradle: `Unsupported class file major version 69` | The terminal used Java 25. Use Android Studio's Java 21: `JAVA_HOME="$HOME/.jdks/jbr-21.0.11"` |
| `npm run dev`: "Found another Vite dev process" | An old dev server was still running. Stop it (Ctrl+C), then start again |
| "Invalid hook call" in the dev server | `npm install` ran while the server was up. Restart the dev server |
| "Failed to fetch" on sign-up | Created `backend/.env` (ignored by git), installed backend packages, created and seeded the database, and started the API |
| Phone couldn't reach the backend over Wi-Fi | Phone and computer were on different subnets. Used `adb reverse tcp:5000 tcp:5000` over USB |

## RishiTalluri

### SquadUp app and backend (`e5a7c02`)

Turned the starter project into the SquadUp app:

- **Pages:** Login / sign-up, Explore feed, project pages, Find (AI agent),
  Join (QR), Profile (`src/pages/`). Plus routing, the tab bar, the offline
  banner, `src/api.ts`, `src/types.ts`, `src/components/ui.tsx` and the
  `src/styles.css` design.
- **Native features (`src/native.ts`):** QR scanning (ML Kit), push
  notifications (skipped until `google-services.json` exists, via a check added
  to `MainActivity.java`), and a first biometric unlock.
- **Theme:** `src/theme.ts` and the System/Light/Dark picker on the Profile
  page.
- **Backend (`backend/`):** Express and Prisma (SQLite), with sign-up / login,
  projects, matching (`matching.js`), the AI agent (`agent.js`, Groq or Claude)
  with approve-before-send, a seed of 508 users and 10 projects, and a
  Dockerfile.
- **Android and config:**
  - Camera, biometric and notification permissions.
  - Plain HTTP allowed so the phone can reach a local backend.
  - App name set to "SquadUp".
  - `npm run android` script.
  - Vite server settings, `.gitignore` entries, `backend/` ignored by ESLint.
  - README run instructions.

### realme / ColorOS biometric fix (`9ffb3c2`)

Fixed the fingerprint prompt on Realme UI / ColorOS:
- A 350 ms wait before the first prompt.
- Strong or weak biometry, depending on the phone.
- A retry with biometry alone.
- Error messages on the lock screen.
- A "Test biometric lock" button on the Profile page.

### What changed in the merges

- The first biometric unlock and its lock screen were replaced by anxhul10's
  lock. The realme fixes were moved into that lock, and the test button kept.
- The Profile theme picker was kept, and now stays in step with the header
  toggle.
