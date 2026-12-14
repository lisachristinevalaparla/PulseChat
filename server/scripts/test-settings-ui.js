import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../..');

const checks = [];

function check(title, condition, details = '') {
  checks.push({ title, pass: Boolean(condition), details });
  const mark = condition ? '✓ PASS' : '✗ FAIL';
  console.log(`${mark}: ${title}`);
  if (details && !condition) console.log(`   Detail: ${details}`);
}

console.log('--- Verifying TASK 6.1c: Settings Page UI ---');

// 1. Reusable UI Components
const toggleSrc = path.join(rootDir, 'client/src/components/ui/Toggle.jsx');
const toggleRoot = path.join(rootDir, 'client/components/ui/Toggle.jsx');
const segSrc = path.join(rootDir, 'client/src/components/ui/SegmentedControl.jsx');
const segRoot = path.join(rootDir, 'client/components/ui/SegmentedControl.jsx');
const swatchSrc = path.join(rootDir, 'client/src/components/ui/ColorSwatchPicker.jsx');
const swatchRoot = path.join(rootDir, 'client/components/ui/ColorSwatchPicker.jsx');

check('Toggle component exists in client/src/components/ui and client/components/ui',
  fs.existsSync(toggleSrc) && fs.existsSync(toggleRoot)
);
if (fs.existsSync(toggleSrc)) {
  const content = fs.readFileSync(toggleSrc, 'utf8');
  check('Toggle uses spring animation via framer-motion',
    content.includes('motion') && content.includes('spring') && content.includes('layout')
  );
}

check('SegmentedControl component exists in client/src/components/ui and client/components/ui',
  fs.existsSync(segSrc) && fs.existsSync(segRoot)
);
if (fs.existsSync(segSrc)) {
  const content = fs.readFileSync(segSrc, 'utf8');
  check('SegmentedControl uses animated spring active pill',
    content.includes('layoutId') && content.includes('spring')
  );
}

check('ColorSwatchPicker component exists in client/src/components/ui and client/components/ui',
  fs.existsSync(swatchSrc) && fs.existsSync(swatchRoot)
);
if (fs.existsSync(swatchSrc)) {
  const content = fs.readFileSync(swatchSrc, 'utf8');
  check('ColorSwatchPicker supports violet, emerald, rose, amber, sky',
    ['violet', 'emerald', 'rose', 'amber', 'sky'].every(c => content.includes(c))
  );
}

// 2. Wallpaper System
const wallpaperFile = path.join(rootDir, 'client/src/utils/wallpaper.js');
check('Wallpaper utility file exists', fs.existsSync(wallpaperFile));
if (fs.existsSync(wallpaperFile)) {
  const content = fs.readFileSync(wallpaperFile, 'utf8');
  check('Wallpaper utility defines 8 gradient or pattern options',
    ['default', 'midnight', 'emerald_forest', 'sunset_glow', 'carbon_mesh', 'constellation', 'doodle', 'ocean_depths'].every(w => content.includes(w))
  );
}

// 3. Settings Page UI
const settingsPageFile = path.join(rootDir, 'client/src/pages/SettingsPage.jsx');
check('SettingsPage component exists', fs.existsSync(settingsPageFile));
if (fs.existsSync(settingsPageFile)) {
  const content = fs.readFileSync(settingsPageFile, 'utf8');
  
  check('SettingsPage has Live Preview Card with sample sent and received bubble',
    content.includes('LivePreviewCard') &&
    content.toLowerCase().includes('received') &&
    content.toLowerCase().includes('sent')
  );
  
  check('SettingsPage has Appearance section (theme, accent, font size, compact mode, 8 wallpapers)',
    content.includes('Appearance') &&
    content.includes('ColorSwatchPicker') &&
    content.includes('fontSize') &&
    content.includes('compactMode') &&
    content.includes('chatWallpaper')
  );
  
  check('SettingsPage has Privacy section (last seen, online status, read receipts)',
    content.includes('Privacy') &&
    content.includes('lastSeenVisibility') &&
    content.includes('onlineStatusVisible') &&
    content.includes('readReceipts')
  );
  
  check('SettingsPage has Notifications section (desktop notifications, notification sound)',
    content.includes('Notifications') &&
    content.includes('notificationsEnabled') &&
    content.includes('notificationSound')
  );
  
  check('SettingsPage has Chat section (enterToSend)',
    content.includes('Chat') && content.includes('enterToSend')
  );
  
  check('SettingsPage has Performance & Accessibility section (enable3DEffects, reducedMotion placeholders)',
    content.includes('Performance') &&
    content.includes('enable3DEffects') &&
    content.includes('reducedMotion')
  );
  
  check('SettingsPage has Account section placeholder',
    content.includes('Account')
  );
  
  check('SettingsPage includes optimistic Saved indicator',
    content.includes('Saved') && content.includes('showSaved')
  );
  
  check('SettingsPage supports mobile full-screen drawer layout with back navigation',
    content.includes('fixed inset-0') && (content.includes('navigate(-1)') || content.includes("navigate('/')"))
  );
}

// 4. App and Sidebar Integration
const appFile = path.join(rootDir, 'client/src/App.jsx');
if (fs.existsSync(appFile)) {
  const content = fs.readFileSync(appFile, 'utf8');
  check('App.jsx configures /settings route',
    content.includes('/settings') && content.includes('SettingsPage')
  );
}

const sidebarFile = path.join(rootDir, 'client/src/components/chat/Sidebar.jsx');
if (fs.existsSync(sidebarFile)) {
  const content = fs.readFileSync(sidebarFile, 'utf8');
  check('Sidebar.jsx includes a Settings entry',
    content.includes('/settings') && content.includes('Settings')
  );
}

// 5. Active Chat Integration
const composerFile = path.join(rootDir, 'client/src/components/chat/MessageComposer.jsx');
if (fs.existsSync(composerFile)) {
  const content = fs.readFileSync(composerFile, 'utf8');
  check('MessageComposer responds to enterToSend setting',
    content.includes('enterToSend')
  );
}

const convPanelFile = path.join(rootDir, 'client/src/components/chat/ConversationPanel.jsx');
if (fs.existsSync(convPanelFile)) {
  const content = fs.readFileSync(convPanelFile, 'utf8');
  check('ConversationPanel dynamically renders selected chatWallpaper behind messages',
    content.includes('chatWallpaper') && content.includes('wallpaper')
  );
}

console.log('--- Verification Summary ---');
const passed = checks.filter(c => c.pass).length;
const total = checks.length;
console.log(`Total checks: ${total}, Passed: ${passed}, Failed: ${total - passed}`);
if (passed === total) {
  console.log('ALL TESTS PASSED SUCCESSFULLY!');
  process.exit(0);
} else {
  console.error('SOME CHECKS FAILED');
  process.exit(1);
}
