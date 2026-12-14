import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, '../..');

const checks = [];
function check(title, condition, detail = '') {
  checks.push({ title, pass: Boolean(condition) });
  console.log(`${condition ? '✓ PASS' : '✗ FAIL'}: ${title}`);
  if (detail && !condition) console.log(`  Detail: ${detail}`);
}

console.log('=== TASK 6.2a Verification ===\n');

// 1. User model — new fields
const userModel = fs.readFileSync(path.join(root, 'server/src/models/User.js'), 'utf8');
check('User model: bio field', userModel.includes("bio:") && userModel.includes("maxlength: [500"));
check('User model: banner field', userModel.includes("banner:"));
check('User model: location field', userModel.includes("location:") && userModel.includes("maxlength: [100"));
check('User model: website field', userModel.includes("website:") && userModel.includes("maxlength: [200"));
check('User model: socialLinks with github/linkedin/twitter/instagram', 
  userModel.includes("socialLinks:") && 
  userModel.includes("github:") && 
  userModel.includes("linkedin:") && 
  userModel.includes("twitter:") && 
  userModel.includes("instagram:"));
check('User model: statusMessage field', userModel.includes("statusMessage:") && userModel.includes("maxlength: [100"));

// 2. User controller
const ctrl = fs.readFileSync(path.join(root, 'server/src/controllers/user.controller.js'), 'utf8');
check('Controller: getUserByUsername exported', ctrl.includes('export const getUserByUsername'));
check('Controller: updateProfile exported with Zod schema', ctrl.includes('export const updateProfile') && ctrl.includes('profileUpdateSchema'));
check('Controller: uploadBanner exported', ctrl.includes('export const uploadBanner'));
check('Controller: Zod validates website URL format', ctrl.includes('https?:\\\\/\\\\/') && ctrl.includes('website') || ctrl.includes("https?://") && ctrl.includes('website') || (ctrl.includes('website') && ctrl.includes('refine') && ctrl.includes('valid URL')));
check('Controller: Zod validates socialLinks URLs', ctrl.includes('github.com') && ctrl.includes('linkedin.com') && ctrl.includes('twitter') && ctrl.includes('instagram.com'));
check('Controller: email hidden from other users (privacy)', ctrl.includes("delete u.email"));
check('Controller: passwordHash never returned', ctrl.includes("'-passwordHash'") || ctrl.includes('"-passwordHash"') || ctrl.includes('-passwordHash'));
check('Controller: uploadBufferToCloudinary used for banner', ctrl.includes('uploadBufferToCloudinary') && ctrl.includes('pulse_banners'));

// 3. Routes
const routes = fs.readFileSync(path.join(root, 'server/src/routes/user.js'), 'utf8');
check('Routes: GET /by-username/:username', routes.includes("'/by-username/:username'") || routes.includes('"/by-username/:username"'));
check('Routes: PATCH /profile', routes.includes("'/profile'") && routes.includes('updateProfile'));
check('Routes: POST /banner', routes.includes("'/banner'") && routes.includes('uploadBanner'));
check('Routes: DELETE /me for account deletion', routes.includes("'/me'") && routes.includes('deleteAccount'));
check('Routes: banner uses multer with 5MB limit', routes.includes('5 * 1024 * 1024') || routes.includes('bannerUpload'));

// 4. Controller imports cloudinary helper
check('Controller imports uploadBufferToCloudinary', ctrl.includes("from '../lib/cloudinary.js'"));

// 5. .env.example mentions Cloudinary vars
const envExample = fs.readFileSync(path.join(root, 'server/.env.example'), 'utf8');
check('.env.example has CLOUDINARY vars', 
  envExample.includes('CLOUDINARY_CLOUD_NAME') && 
  envExample.includes('CLOUDINARY_API_KEY') && 
  envExample.includes('CLOUDINARY_API_SECRET'));

console.log('\n--- Summary ---');
const passed = checks.filter(c => c.pass).length;
console.log(`${passed}/${checks.length} checks passed`);
if (passed === checks.length) {
  console.log('\n✅ ALL CHECKS PASSED');
  process.exit(0);
} else {
  console.log('\n❌ SOME CHECKS FAILED');
  process.exit(1);
}
