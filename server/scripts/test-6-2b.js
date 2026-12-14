#!/usr/bin/env node
/**
 * test-6-2b.js  —  TASK 6.2b: Profile UI verification
 * Run from anywhere: node server/scripts/test-6-2b.js
 */

import { readFileSync, existsSync } from 'fs';
import { resolve, join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const ROOT = resolve(__dirname, '..', '..');
const CLIENT_SRC = join(ROOT, 'client', 'src');

let pass = 0;
let fail = 0;

function check(label, condition) {
  if (condition) {
    console.log(`  ✅ ${label}`);
    pass++;
  } else {
    console.log(`  ❌ ${label}`);
    fail++;
  }
}

function readFile(rel) {
  const absPath = join(CLIENT_SRC, rel);
  if (!existsSync(absPath)) return null;
  return readFileSync(absPath, 'utf-8');
}

console.log('\n── TASK 6.2b: Profile UI ─────────────────────────────────────────\n');

// ── 1. ProfilePage.jsx exists ────────────────────────────────────────────────
const profilePage = readFile('pages/ProfilePage.jsx');
check('ProfilePage.jsx exists', profilePage !== null);

if (profilePage) {
  check('Contains banner image/fallback', profilePage.includes('banner'));
  check('Contains avatar render', profilePage.includes('avatar'));
  check('Contains bio field', profilePage.includes('bio'));
  check('Contains statusMessage', profilePage.includes('statusMessage'));
  check('Contains socialLinks', profilePage.includes('socialLinks'));
  check('Contains createdAt / Member since', profilePage.includes('createdAt') || profilePage.includes('Member since'));
  check('Contains TiltCard import', profilePage.includes('TiltCard'));
  check('Contains TiltCard usage', profilePage.includes('<TiltCard'));
  check('Contains skeleton loader', profilePage.includes('Skeleton') || profilePage.includes('animate-pulse') || profilePage.includes('skeleton'));
  check('Contains 404 / notFound state', profilePage.includes('notFound') || profilePage.includes('not found') || profilePage.includes('AlertTriangle'));
  check('Contains Message button for other users', profilePage.includes('Message') && profilePage.includes('handleMessageUser'));
  check('Contains isOwnProfile detection', profilePage.includes('isOwnProfile'));
  check('Uses /u/:username param', profilePage.includes('useParams') || profilePage.includes('paramUsername'));
  check('Contains AvatarRing (animated gradient ring)', profilePage.includes('AvatarRing') || profilePage.includes('conic-gradient'));
  check('Online dot present', profilePage.includes('isOnline') || profilePage.includes('online'));
  check('Social icons: GitHub', profilePage.includes('Github') || profilePage.includes('github'));
  check('Social icons: LinkedIn', profilePage.includes('Linkedin') || profilePage.includes('linkedin'));
  check('Social icons: Twitter', profilePage.includes('Twitter') || profilePage.includes('twitter'));
  check('Social icons: Instagram', profilePage.includes('Instagram') || profilePage.includes('instagram'));
  check('navigate(-1) back button', profilePage.includes('navigate(-1)') || profilePage.includes('ArrowLeft'));
  check('API call to /users/by-username/', profilePage.includes('/users/by-username/'));
  check('POST /conversations to start chat', profilePage.includes('/conversations'));
}

// ── 2. App.jsx has profile routes ────────────────────────────────────────────
const app = readFile('App.jsx');
check('App.jsx exists', app !== null);
if (app) {
  check('App.jsx imports ProfilePage', app.includes('ProfilePage'));
  check('App.jsx has /profile route', app.includes('path="/profile"'));
  check('App.jsx has /u/:username route', app.includes('/u/:username'));
}

// ── 3. ConversationPanel has clickable avatar ────────────────────────────────
const panel = readFile('components/chat/ConversationPanel.jsx');
check('ConversationPanel.jsx exists', panel !== null);
if (panel) {
  check('ConversationPanel imports useNavigate', panel.includes('useNavigate'));
  check('ConversationPanel navigates to /u/:username', panel.includes('/u/${') || panel.includes('/u/`') || panel.includes("'/u/'") || panel.includes('`/u/`') || panel.includes('/u/${otherUser'));
}

// ── Summary ──────────────────────────────────────────────────────────────────
console.log('\n─────────────────────────────────────────────────────────────────');
console.log(`Result: ${pass} passed, ${fail} failed\n`);
if (fail === 0) {
  console.log('🎉 All checks passed — TASK 6.2b verification complete!');
} else {
  console.log('⚠️  Some checks failed. See ❌ items above.');
  process.exit(1);
}
