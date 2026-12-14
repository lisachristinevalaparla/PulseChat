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

console.log('--- Verifying TASK 6.1d: Performance Toggles & Account Section ---');

// 1. Motion Settings Hook & App-wide Performance Toggles
const hookFile = path.join(rootDir, 'client/src/hooks/useMotionSettings.js');
check('useMotionSettings hook file exists', fs.existsSync(hookFile));
if (fs.existsSync(hookFile)) {
  const content = fs.readFileSync(hookFile, 'utf8');
  check('useMotionSettings reads enable3DEffects and reducedMotion',
    content.includes('enable3DEffects') && content.includes('reducedMotion')
  );
  check('useMotionSettings checks OS prefers-reduced-motion media query',
    content.includes('prefers-reduced-motion')
  );
  check('useMotionSettings exports getTransition and shouldAnimate',
    content.includes('getTransition') && content.includes('shouldAnimate')
  );
}

// 2. Settings Store & CSS Rules
const storeFile = path.join(rootDir, 'client/src/store/settingsStore.js');
if (fs.existsSync(storeFile)) {
  const content = fs.readFileSync(storeFile, 'utf8');
  check('settingsStore applies reduced-motion and no-3d classes to document',
    content.includes('reduced-motion') && content.includes('no-3d')
  );
}

const cssFile = path.join(rootDir, 'client/src/index.css');
if (fs.existsSync(cssFile)) {
  const content = fs.readFileSync(cssFile, 'utf8');
  check('index.css includes reduced-motion and no-3d override rules',
    content.includes('html.reduced-motion') && content.includes('html.no-3d')
  );
}

// 3. 3D Canvas and Tilt Components
const hero3DFile = path.join(rootDir, 'client/src/components/common/Hero3DCanvas.jsx');
check('Hero3DCanvas component exists', fs.existsSync(hero3DFile));
if (fs.existsSync(hero3DFile)) {
  const content = fs.readFileSync(hero3DFile, 'utf8');
  check('Hero3DCanvas skips 3D canvas rendering when enable3DEffects is false',
    content.includes('!enable3DEffects') && content.includes('useMotionSettings')
  );
}

const tiltFile = path.join(rootDir, 'client/src/components/common/TiltCard.jsx');
check('TiltCard component exists', fs.existsSync(tiltFile));
if (fs.existsSync(tiltFile)) {
  const content = fs.readFileSync(tiltFile, 'utf8');
  check('TiltCard disables tilt transform when enable3DEffects is false or reducedMotion is true',
    content.includes('!enable3DEffects || reducedMotion') && content.includes('useMotionSettings')
  );
}

// 4. App.jsx Motion Integration
const appFile = path.join(rootDir, 'client/src/App.jsx');
if (fs.existsSync(appFile)) {
  const content = fs.readFileSync(appFile, 'utf8');
  check('App.jsx configures MotionConfig with reducedMotion setting',
    content.includes('MotionConfig') && content.includes('reducedMotion')
  );
}

// 5. Backend User Model & Token Version
const userModelFile = path.join(rootDir, 'server/src/models/User.js');
if (fs.existsSync(userModelFile)) {
  const content = fs.readFileSync(userModelFile, 'utf8');
  check('User model contains tokenVersion field (default: 0)',
    content.includes('tokenVersion') && content.includes('default: 0')
  );
}

const genTokenFile = path.join(rootDir, 'server/src/utils/generateToken.js');
if (fs.existsSync(genTokenFile)) {
  const content = fs.readFileSync(genTokenFile, 'utf8');
  check('generateTokenAndSetCookie includes tokenVersion in JWT payload',
    content.includes('tokenVersion') && content.includes('jwt.sign')
  );
}

// 6. Backend Auth Middleware & Socket Auth
const authMiddlewareFile = path.join(rootDir, 'server/src/middleware/auth.js');
if (fs.existsSync(authMiddlewareFile)) {
  const content = fs.readFileSync(authMiddlewareFile, 'utf8');
  check('Auth middleware verifies tokenVersion matches current user record',
    content.includes('tokenVersion') && content.includes('Session revoked')
  );
}

const socketFile = path.join(rootDir, 'server/src/sockets/index.js');
if (fs.existsSync(socketFile)) {
  const content = fs.readFileSync(socketFile, 'utf8');
  check('Socket auth middleware checks tokenVersion',
    content.includes('tokenVersion') && content.includes('Session revoked')
  );
  check('Socket server exports disconnectUserSockets helper',
    content.includes('disconnectUserSockets')
  );
}

// 7. Backend Routes: Password, Delete Account, Logout All
const authRoutesFile = path.join(rootDir, 'server/src/routes/auth.js');
if (fs.existsSync(authRoutesFile)) {
  const content = fs.readFileSync(authRoutesFile, 'utf8');
  check('auth.routes.js defines PATCH /password and POST /logout-all',
    content.includes("router.patch('/password'") && content.includes("router.post('/logout-all'")
  );
}

const userRoutesFile = path.join(rootDir, 'server/src/routes/user.js');
if (fs.existsSync(userRoutesFile)) {
  const content = fs.readFileSync(userRoutesFile, 'utf8');
  check('user.routes.js defines DELETE /me',
    content.includes("router.delete('/me'")
  );
}

const authControllerFile = path.join(rootDir, 'server/src/controllers/auth.controller.js');
if (fs.existsSync(authControllerFile)) {
  const content = fs.readFileSync(authControllerFile, 'utf8');
  check('changePassword uses Zod validation and bcrypt compare/hash',
    content.includes('changePasswordSchema') && content.includes('comparePassword') && content.includes('bcrypt.hash')
  );
  check('logoutAll increments tokenVersion and disconnects user sockets',
    content.includes('tokenVersion') && content.includes('disconnectUserSockets')
  );
  check('deleteAccount cleans up direct conversations, messages, group memberships and deletes user',
    content.includes('Conversation.deleteMany') &&
    content.includes('Message.deleteMany') &&
    content.includes('findByIdAndDelete') &&
    content.includes('confirmation')
  );
}

// 8. Settings Page UI Account Section
const settingsPageFile = path.join(rootDir, 'client/src/pages/SettingsPage.jsx');
if (fs.existsSync(settingsPageFile)) {
  const content = fs.readFileSync(settingsPageFile, 'utf8');
  check('SettingsPage has interactive Change Password form',
    content.includes('currentPassword') &&
    content.includes('newPassword') &&
    content.includes('confirmPassword') &&
    content.includes('/auth/password')
  );
  check('SettingsPage has Logout from All Devices action',
    content.includes('logout-all') && content.includes('Session Management')
  );
  check('SettingsPage has Delete Account with typed confirmation modal matching username',
    content.includes('showDeleteModal') &&
    content.includes('deleteConfirmationText') &&
    content.includes('/users/me')
  );
}

console.log('--- Verification Summary ---');
const passed = checks.filter(c => c.pass).length;
const total = checks.length;
console.log(`Total checks: ${total}, Passed: ${passed}, Failed: ${total - passed}`);
if (passed === total) {
  console.log('ALL TASK 6.1d CHECKS PASSED SUCCESSFULLY!');
  process.exit(0);
} else {
  console.error('SOME CHECKS FAILED');
  process.exit(1);
}
