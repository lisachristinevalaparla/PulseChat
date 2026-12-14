# Pulse Android APK Build Guide

This guide covers building the Pulse Android app with Capacitor, generating native icons & splash screens, and producing debug and signed release APKs.

---

## 1. Prerequisites

- **Node.js** 18+ and **npm**
- **Android Studio** (with Android SDK 34+ & Build Tools installed)
- **Java JDK 17** (bundled with Android Studio)

---

## 2. Set Production Environment Variables

Create `client/.env.production` pointing to your deployed backend server (HTTPS required for production):

```env
VITE_API_URL=https://api.your-domain.com
VITE_SOCKET_URL=https://api.your-domain.com
```

Make sure your backend `server/.env` allows Capacitor origins in `CLIENT_URL` or CORS configuration (`capacitor://localhost`, `http://localhost`, `https://localhost`).

---

## 3. Build the Web Bundle

From `client/`:

```bash
cd client
npm install
npm run build
```

This outputs the production bundle into `client/dist/`.

---

## 4. Initialize & Sync Capacitor Android Project

Run inside `client/`:

```bash
# Add Android platform (run once)
npx cap add android

# Sync web assets and Capacitor plugins into android/
npx cap sync android
```

Whenever you update web code or `capacitor.config.json`, re-run:

```bash
npm run build && npx cap sync android
```

---

## 5. App Icons & Splash Screen (`@capacitor/assets`)

Place your source images inside `client/assets/`:

| File | Required Dimensions | Notes |
|---|---|---|
| `assets/icon-only.png` | `1024 × 1024` px (PNG, no alpha recommended) | App icon for legacy & adaptive |
| `assets/icon-foreground.png` | `1024 × 1024` px (PNG with transparency) | Adaptive icon foreground |
| `assets/icon-background.png` | `1024 × 1024` px (PNG solid/gradient) | Adaptive icon background |
| `assets/splash.png` | `2732 × 2732` px (PNG) | Centered logo with safe padding |
| `assets/splash-dark.png` | `2732 × 2732` px (PNG, optional) | Dark-mode splash screen |

Generate all Android mipmap icons and splash drawables:

```bash
cd client
npx @capacitor/assets generate --android
```

---

## 6. Open in Android Studio

```bash
cd client
npx cap open android
```

Wait for Gradle sync to finish in Android Studio.

---

## 7. Build a Debug APK

From `client/android/` (or via Android Studio **Build → Build Bundle(s) / APK(s) → Build APK(s)**):

```bash
cd client/android
./gradlew assembleDebug
```

**Output APK path:**
```
client/android/app/build/outputs/apk/debug/app-debug.apk
```

---

## 8. Generate a Signed Release APK

### Step 1: Create a Release Keystore (run once, keep safe!)

```bash
keytool -genkey -v -keystore pulse-release.keystore -alias pulse -keyalg RSA -keysize 2048 -validity 10000
```

Move `pulse-release.keystore` to `client/android/app/pulse-release.keystore` (never commit it to Git).

### Step 2: Configure Signing in `client/android/app/build.gradle`

Inside the `android { ... }` block:

```groovy
signingConfigs {
    release {
        storeFile file("pulse-release.keystore")
        storePassword System.getenv("PULSE_STORE_PASSWORD") ?: "YOUR_STORE_PASSWORD"
        keyAlias "pulse"
        keyPassword System.getenv("PULSE_KEY_PASSWORD") ?: "YOUR_KEY_PASSWORD"
    }
}
buildTypes {
    release {
        signingConfig signingConfigs.release
        minifyEnabled true
        proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
    }
}
```

### Step 3: Build the Signed Release APK

```bash
cd client/android
./gradlew assembleRelease
```

**Output APK path:**
```
client/android/app/build/outputs/apk/release/app-release.apk
```
