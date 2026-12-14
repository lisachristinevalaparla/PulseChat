# Pulse — Real-Time Messaging Platform

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-20-339933?logo=nodedotjs&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248?logo=mongodb&logoColor=white)
![Socket.io](https://img.shields.io/badge/Socket.io-4.x-010101?logo=socketdotio&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?logo=tailwindcss&logoColor=white)
![Capacitor](https://img.shields.io/badge/Capacitor-Android-119EFF?logo=capacitor&logoColor=white)

Pulse is a full-stack real-time chat, analytics, and social profile application built with React, Vite, Tailwind CSS, Framer Motion, React Three Fiber, Node.js, Express, MongoDB, Socket.io, PWA support, and Capacitor for Android.

## Live Demo

- **Web App (Vercel):** `https://your-pulse-app.vercel.app`
- **API Health (Render):** `https://your-pulse-api.onrender.com/api/health`

## Screenshots

| Landing & 3D Hero | Real-Time Chat |
|---|---|
| `![Landing](docs/screenshots/landing.png)` | `![Chat](docs/screenshots/chat.png)` |

| Analytics Dashboard | Profile & QR Share |
|---|---|
| `![Dashboard](docs/screenshots/dashboard.png)` | `![Profile](docs/screenshots/profile.png)` |

## Features

- **Real-time Messaging**: 1-on-1 & group chats over Socket.io with optimistic sending, typing indicators, delivery/read ticks, replies, and message deletion (`me` / `everyone`).
- **Media & Lightbox**: Drag-and-drop & attach images/documents up to 10MB via Cloudinary with upload progress and full-screen lightbox (`Esc` to close).
- **Analytics Dashboard**: MongoDB aggregation-powered `/dashboard` with 7/14/30-day range selector, Recharts area/bar/donut charts, 12-week activity heatmap, streak tracker, top contacts leaderboard, and live online friends strip.
- **Rich Profiles**: Public (`/u/:username`) & personal (`/profile`) pages with 3D tilt & glare, inline editing, `react-easy-crop` avatar cropper, banner upload, shared media gallery, and QR code sharing.
- **Customization & Accessibility**: Dark/light/system theme with View Transitions circular reveal, 5 accent palettes, 8 chat wallpapers, `enable3DEffects`, and `reducedMotion` support.
- **Command Palette & Delight**: `Ctrl/Cmd+K` command palette (`cmdk`), keyboard shortcuts (`Ctrl+/`, `Alt+Up/Down`), send/receive sounds, registration confetti, and `driver.js` onboarding tour.
- **PWA & Android App**: Installable PWA (`vite-plugin-pwa`) + Capacitor Android wrapper with dual auth (httpOnly cookies on web, `@capacitor/preferences` Bearer token on native).

## Architecture

```mermaid
flowchart LR
  Web["React + Vite Web / PWA"] -->|HTTPS + Cookies| API["Express API (Render)"]
  Android["Capacitor Android APK"] -->|HTTPS + Bearer JWT| API
  Web -->|WebSocket + Cookie| IO["Socket.io Server"]
  Android -->|WebSocket + Auth Token| IO
  API --> DB[("MongoDB Atlas")]
  IO --> DB
  API --> Cloud["Cloudinary Media Storage"]
```

## Folder Structure

```text
pulsechatproject/
├── client/                 # React + Vite + Tailwind + Capacitor frontend
│   ├── src/
│   │   ├── components/     # chat, common, landing, layout, profile, settings
│   │   ├── context/        # SocketContext
│   │   ├── hooks/          # useCheckAuth, useMotionSettings, useNotificationsAndTitle
│   │   ├── pages/          # LandingPage, ChatPage, DashboardPage, ProfilePage, SettingsPage
│   │   ├── store/          # authStore, chatStore, settingsStore (Zustand)
│   │   └── utils/          # capacitor, sound, wallpaper
│   └── public/             # PWA icons & favicon
├── server/                 # Express + Mongoose + Socket.io backend
│   ├── src/
│   │   ├── controllers/    # auth, user, conversation, message, settings, upload, dashboard
│   │   ├── middleware/     # auth (cookie + Bearer), errorHandler
│   │   ├── models/         # User, Conversation, Message
│   │   ├── routes/         # REST API route definitions
│   │   ├── sockets/        # Real-time messaging & presence handlers
│   │   └── utils/          # corsOrigins, generateToken, createError
│   ├── scripts/            # seed.js (30-day history) & verification scripts
│   └── tests/              # Jest + Supertest integration tests
├── .github/workflows/      # GitHub Actions CI (lint, test, build)
├── DEPLOY.md               # Atlas, Render, & Vercel deployment guide
└── APK_BUILD.md            # Capacitor Android & signed APK build guide
```

## Local Setup

```bash
# 1. Clone and install dependencies
git clone <your-repo-url>
cd pulsechatproject
npm --prefix server install
npm --prefix client install

# 2. Configure environment variables
cp server/.env.example server/.env
cp client/.env.example client/.env

# 3. Seed 30 days of demo data (optional)
npm --prefix server run seed

# 4. Start backend and frontend in separate terminals
npm --prefix server run dev
npm --prefix client run dev
```

## Environment Variables

| Scope | Variable | Description |
|---|---|---|
| Server | `PORT` | HTTP server port (default `5000`) |
| Server | `NODE_ENV` | `development` or `production` |
| Server | `MONGO_URI` | MongoDB connection string |
| Server | `JWT_SECRET` | Secret key for signing JWTs |
| Server | `JWT_EXPIRES_IN` | JWT lifetime (e.g. `7d`) |
| Server | `CLIENT_URL` | Comma-separated allowed CORS origins |
| Server | `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name |
| Server | `CLOUDINARY_API_KEY` | Cloudinary API key |
| Server | `CLOUDINARY_API_SECRET` | Cloudinary API secret |
| Client | `VITE_API_URL` | Backend base URL (no trailing `/api`) |
| Client | `VITE_SOCKET_URL` | Socket.io server URL |
| Client | `REACTBITS_LICENSE_KEY` | React Bits Pro license key (for CLI installs; `.env.local` only) |

## API Overview

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Health check |
| `POST` | `/api/auth/register` | Register account |
| `POST` | `/api/auth/login` | Sign in (cookie on web, +token on native) |
| `POST` | `/api/auth/logout` | Sign out |
| `GET` | `/api/auth/me` | Current user session |
| `PATCH` | `/api/auth/password` | Change password |
| `POST` | `/api/auth/logout-all` | Revoke all sessions (`tokenVersion`) |
| `GET/PATCH` | `/api/settings` | Read/update user settings |
| `GET` | `/api/users/by-username/:username` | Public profile (privacy-aware) |
| `GET` | `/api/users/by-username/:username/media` | Shared images gallery |
| `PATCH` | `/api/users/profile` | Update profile fields |
| `POST` | `/api/users/banner` | Upload profile banner |
| `POST` | `/api/upload` | Upload image or document (10MB max) |
| `GET/POST` | `/api/conversations` | List or create/get 1-on-1/group chats |
| `GET/POST` | `/api/messages` | Fetch cursor-paginated messages or send |
| `GET` | `/api/dashboard/stats?days=7\|14\|30` | Aggregated user analytics |

## Socket.io Events

| Event | Direction | Purpose |
|---|---|---|
| `presence:list` | Server → Client | Initial list of online user IDs |
| `presence:online` / `presence:offline` | Server → Client | Live user presence updates |
| `message:send` | Client → Server | Send message with ack callback |
| `message:new` | Server → Client | Broadcast new message to participants |
| `message:delivered` / `message:read` | Bidirectional | Delivery & read receipt updates |
| `typing:start` / `typing:stop` | Bidirectional | Live typing indicators |

## Deployment & Mobile Build

- **Web Deployment:** See [`DEPLOY.md`](./DEPLOY.md) for MongoDB Atlas, Render, and Vercel setup.
- **Android APK:** See [`APK_BUILD.md`](./APK_BUILD.md) for Capacitor Android build and signing instructions.

## Future Improvements

- End-to-end encryption (E2EE) key exchange for private chats
- Voice & video calling via WebRTC
- Push notifications (FCM) for Android & Web Push
