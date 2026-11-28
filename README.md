# Obytes React Native – Quick Start

## 1. Prerequisites

- Node.js (use a version compatible with the project)
- pnpm
- Android Studio + Android SDK (Android)
- Xcode (iOS, macOS only)
- A web browser (Web)

## 2. Install dependencies

```bash
pnpm install
```

Configure your environment variables in `.env` if required.

## 3. Run the application

### Android

```bash
pnpm android
```

Runs the application on a connected Android device or emulator. Enable USB debugging for a physical device.

### iOS

```bash
pnpm ios
```

Requires macOS, Xcode and the iOS development environment.

### Web

```bash
pnpm web
```

Starts the Expo web application in your browser.

### Start the development server

```bash
pnpm start
```

Starts Expo's development server.

## 4. Project Structure

```text
react-native-template-obytes/
│
├── android/             # Native Android project (generated)
├── ios/                 # Native iOS project (generated)
├── src/
│   ├── app/             # Application routes and screens
│   ├── components/      # Reusable UI components
│   ├── core/            # Shared core utilities and setup
│   ├── translations/    # Localization files
│   └── ...
│
├── assets/              # Images, fonts and static assets
├── docs/                # Project documentation
├── scripts/             # Development scripts
├── .maestro/            # End-to-end tests
├── app.config.ts        # Expo configuration
├── env.ts               # Environment configuration
├── package.json         # Dependencies and scripts
├── pnpm-lock.yaml       # Dependency lockfile
└── tsconfig.json        # TypeScript configuration
```

## 5. Where is the Web application?

The project uses **Expo Router**. The screens and routes are shared between Android, iOS and Web.

There isn't necessarily a separate `web/` directory.

Run:

```bash
pnpm web
```

Expo builds and serves the web version from the shared application code.

## 6. Useful Commands

```bash
pnpm start          # Start Expo
pnpm android        # Run Android
pnpm ios            # Run iOS
pnpm web            # Run Web
pnpm lint           # Run lint checks
pnpm test           # Run tests
```

Check `package.json` for the exact scripts available in your installed template version.