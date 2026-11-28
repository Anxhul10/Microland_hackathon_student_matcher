# Hackathon App

A React + TypeScript application packaged for Android using Capacitor. The same React frontend runs on the web and inside the Android app.

## Prerequisites

- Node.js and npm
- Android Studio
- Android SDK
- Android device with USB debugging enabled (or an emulator)

## Setup

Clone the repository and install dependencies:

```bash
npm install
```

## Web Development

Start the Vite development server:

```bash
npm run dev
```

## Android Development

Build the React frontend:

```bash
npm run build
```

Sync the frontend and native dependencies with Android:

```bash
npx cap sync android
```

Open the Android project in Android Studio:

```bash
npx cap open android
```

Select your device or emulator and click **Run ▶**.

Alternatively, build, sync, and run directly:

```bash
npm run android
```

## After Making Changes

Whenever you modify the React frontend, run:

```bash
npm run build
npx cap sync android
```

Then run the app again from Android Studio.

## Notes

- React handles the UI using standard HTML, CSS, and TypeScript.
- Capacitor packages the web application inside a native Android app.
- Native device features are accessed through Capacitor plugins.
- Native plugin or configuration changes require `npx cap sync android`.
