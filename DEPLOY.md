# Pulse Deployment Guide (MongoDB Atlas + Render + Vercel)

Follow these step-by-step instructions to deploy Pulse to production.

---

## 1. MongoDB Atlas Setup

1. Sign in to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) and click **Create** → **M0 Free** shared cluster.
2. Choose a cloud provider & region close to your Render region, then click **Create Deployment**.
3. Under **Security → Database Access**, click **Add New Database User**:
   - Authentication Method: **Password**
   - Username & strong password (save these!)
   - Database User Privileges: **Read and write to any database**
4. Under **Security → Network Access**, click **Add IP Address**:
   - Click **Allow Access from Anywhere** (`0.0.0.0/0`) so Render's dynamic outbound IPs can connect.
5. Click **Database → Connect → Drivers**, copy the connection string, and replace `<password>` and database name (`pulse`):
   ```
   mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/pulse?retryWrites=true&w=majority
   ```

---

## 2. Backend Deployment on Render

1. Push your repository to GitHub.
2. Log in to [Render](https://render.com) → **New +** → **Web Service**.
3. Connect your GitHub repository and configure:
   - **Root Directory**: `server`
   - **Runtime**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
4. Add **Environment Variables** in Render:
   | Key | Value |
   |---|---|
   | `NODE_ENV` | `production` |
   | `PORT` | `5000` |
   | `MONGO_URI` | Your MongoDB Atlas URI |
   | `JWT_SECRET` | Random 32+ character secret |
   | `JWT_EXPIRES_IN` | `7d` |
   | `CLIENT_URL` | `https://your-app.vercel.app,capacitor://localhost,http://localhost,https://localhost` *(update with your Vercel URL after Step 3)* |
   | `CLOUDINARY_CLOUD_NAME` | Your Cloudinary cloud name |
   | `CLOUDINARY_API_KEY` | Your Cloudinary API key |
   | `CLOUDINARY_API_SECRET` | Your Cloudinary API secret |
5. Click **Create Web Service** and wait for `https://your-pulse-api.onrender.com/api/health` to return `200 OK`.

---

## 3. Frontend Deployment on Vercel

1. Log in to [Vercel](https://vercel.com) → **Add New… → Project**.
2. Import your GitHub repository and configure:
   - **Framework Preset**: `Vite`
   - **Root Directory**: `client`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Add **Environment Variables** in Vercel:
   | Key | Value |
   |---|---|
   | `VITE_API_URL` | `https://your-pulse-api.onrender.com` |
   | `VITE_SOCKET_URL` | `https://your-pulse-api.onrender.com` |
4. Click **Deploy**. Note your live Vercel domain (e.g. `https://pulse-chat.vercel.app`).

---

## 4. Update `CLIENT_URL` on Render

1. Return to Render → **Environment** for your backend service.
2. Set `CLIENT_URL` to include your exact Vercel domain (no trailing slash) plus Capacitor origins:
   ```
   https://pulse-chat.vercel.app,capacitor://localhost,http://localhost,https://localhost
   ```
3. Save changes and let Render redeploy.

---

## 5. End-to-End Production Verification Plan

1. **Web Live Chat**:
   - Open `https://pulse-chat.vercel.app` in Chrome (User A) and an Incognito window (User B).
   - Register two accounts (`userA`, `userB`).
   - Start a conversation from User A to User B, send text + image attachments, and verify live delivery, typing indicators, and read receipts.
2. **Dashboard & Profile**:
   - Visit `/dashboard` to confirm aggregated stats and charts load.
   - Visit `/profile` to test bio/social updates, avatar cropper, and QR share link.
3. **Android APK**:
   - Build the APK following [`APK_BUILD.md`](./APK_BUILD.md) with `VITE_API_URL=https://your-pulse-api.onrender.com`.
   - Install on an Android device/emulator, sign in as User A, verify Bearer token auth persists across app restarts, and exchange live messages with User B on web.
