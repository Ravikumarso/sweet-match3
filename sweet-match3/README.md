# Sweet Match 3 — Phaser.js demo

A small offline Match-3 puzzle game built with Phaser 3 and Vite. It runs in a browser and can be wrapped as an Android app using Capacitor.

## Requirements
- Node.js 20 LTS (or a current supported LTS)
- npm
- Android Studio only for Android APK builds

## 1. Run locally
```bash
npm install
npm run dev
```
Open the local URL printed by Vite (usually http://localhost:5173).

## 2. Create a production web build
```bash
npm run build
npm run preview
```
The deployable website files are generated in `dist/`. Upload the contents of `dist/` to your web hosting.

## 3. Add Android support
```bash
npm install @capacitor/core @capacitor/cli
npx cap init "Sweet Match 3" "com.example.sweetmatch3" --web-dir=dist
npm install @capacitor/android
npm run build
npx cap add android
npx cap sync android
npx cap open android
```
In Android Studio, wait for Gradle sync, then use **Build > Build Bundle(s) / APK(s) > Build APK(s)**.

For later web-game changes:
```bash
npm run build
npx cap sync android
```

## Controls
- Tap a candy, then tap an adjacent candy to swap.
- A swap only stays if it creates a match of 3 or more.
- Each valid swap uses one move.
- Each matched candy gives 60 points.
- Reach 1,200 points within 25 moves to win.
- Best score is stored locally in the browser/app WebView using localStorage.

## Project structure
```text
sweet-match3/
├── index.html
├── package.json
├── capacitor.config.json
├── README.md
└── src/
    ├── main.js
    └── style.css
```

## Notes / next improvements
This is a playable starter demo, not a full commercial clone. It uses emoji as placeholder candy artwork. Replace these with original PNG/WebP assets for a polished game. The current demo includes basic match detection, gravity/refill, score, move limit, restart and local best-score persistence. It intentionally has no login, server, ads, analytics or online leaderboard.

## GitHub Actions APK build (no Android Studio required)

1. Install Capacitor packages locally:
   ```bash
   npm install @capacitor/core @capacitor/cli @capacitor/android
   ```
2. Create the native Android project once:
   ```bash
   npx cap add android
   ```
   If the `android/` folder already exists, skip this command.
3. Sync and test the web build:
   ```bash
   npm run build
   npx cap sync android
   ```
4. Commit and push the project, including `package-lock.json`, `capacitor.config.json`, `android/`, and `.github/workflows/build-android.yml`.
5. In GitHub, open **Actions** and select **Build Android APK**. It also runs automatically on pushes to `main`.
6. Open the completed workflow run and download the `sweet-match3-debug-apk` artifact. Extract the downloaded ZIP to get `app-debug.apk`.

The workflow uses Ubuntu, Node.js 22, Java 21 and the Android SDK. It creates a debug APK for testing. For Play Store distribution, configure a separately signed release build and protect the signing key; do not commit keystore files or passwords.
