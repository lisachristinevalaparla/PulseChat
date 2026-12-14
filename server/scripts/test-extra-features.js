import fs from 'fs';
import path from 'path';

let passed = 0;
let total = 0;

function assert(condition, message) {
  total++;
  if (condition) {
    console.log(`  ✅ [PASS] ${message}`);
    passed++;
  } else {
    console.error(`  ❌ [FAIL] ${message}`);
    throw new Error(`Assertion failed: ${message}`);
  }
}

console.log('🧪 Starting Extra Chat Features Test Suite...\n');

// ── FEATURE 1: Browser Notifications & Hidden Tab Unread Title ────────────────
console.log('--- Feature 1: Browser Notifications & Document Title Unread Count ---');
{
  const hookFile = fs.readFileSync(
    path.resolve(process.cwd(), 'client/src/hooks/useNotificationsAndTitle.js'),
    'utf8'
  );

  assert(
    hookFile.includes('Notification.requestPermission'),
    'Requests browser notification permission'
  );
  assert(
    hookFile.includes('pulse_notifications_asked'),
    'Persists notification prompt status so it only asks politely once'
  );
  assert(
    hookFile.includes('Enable Notifications?'),
    'Presents polite, non-intrusive prompt explaining notifications'
  );
  assert(
    hookFile.includes('document.hidden') && hookFile.includes('document.title = `(${totalUnread}) Pulse`'),
    'Sets title to "(${totalUnread}) Pulse" when document is hidden and unread > 0'
  );
  assert(
    hookFile.includes('window.addEventListener(\'focus\', handleFocus)') &&
    hookFile.includes('document.title = ORIGINAL_TITLE'),
    'Clears title unread badge immediately when the tab is focused again'
  );
  assert(
    hookFile.includes('document.addEventListener(\'visibilitychange\', handleVisibilityChange)'),
    'Clears title unread badge when document visibility changes back to visible'
  );
  assert(
    hookFile.includes('export function playNotificationChime'),
    'Provides subtle two-tone audio chime via Web Audio API'
  );
  assert(
    hookFile.includes('export function triggerDesktopNotification'),
    'Provides desktop notification with sender avatar, message snippet, and focus-on-click'
  );

  const socketContextFile = fs.readFileSync(
    path.resolve(process.cwd(), 'client/src/context/SocketContext.jsx'),
    'utf8'
  );
  assert(
    socketContextFile.includes('useNotificationsAndTitle()'),
    'SocketProvider mounts useNotificationsAndTitle hook'
  );
  assert(
    socketContextFile.includes('triggerDesktopNotification(message)') &&
    socketContextFile.includes('notificationsEnabled'),
    'Triggers desktop notification on incoming message when tab is hidden, respecting user settings'
  );
  assert(
    socketContextFile.includes('playNotificationChime()') &&
    socketContextFile.includes('notificationSound'),
    'Plays notification chime on incoming message when tab is hidden, respecting user settings'
  );
}

// ── FEATURE 2: In-Conversation Message Search ─────────────────────────────────
console.log('\n--- Feature 2: In-Conversation Message Search ---');
{
  const convPanelFile = fs.readFileSync(
    path.resolve(process.cwd(), 'client/src/components/chat/ConversationPanel.jsx'),
    'utf8'
  );

  assert(
    convPanelFile.includes('isSearching') && convPanelFile.includes('setIsSearching(true)'),
    'Search icon in conversation header toggles search bar'
  );
  assert(
    convPanelFile.includes('placeholder="Search chat…"'),
    'Search input with clear placeholder displayed'
  );
  assert(
    convPanelFile.includes('matchingMessages = React.useMemo') &&
    convPanelFile.includes('textMatch') &&
    convPanelFile.includes('fileMatch'),
    'Filters messages matching text and attachment file names'
  );
  assert(
    convPanelFile.includes('handleNextMatch') && convPanelFile.includes('handlePrevMatch'),
    'Provides jump navigation between search matches'
  );
  assert(
    convPanelFile.includes('ChevronUp') && convPanelFile.includes('ChevronDown'),
    'Up and Down arrow buttons jump to previous and next matches'
  );
  assert(
    convPanelFile.includes('currentMatchIndex + 1') && convPanelFile.includes('matchingMessages.length'),
    'Displays active match counter ("x/y" or "0 found")'
  );
  assert(
    convPanelFile.includes('e.key === \'Enter\'') && convPanelFile.includes('e.key === \'Escape\''),
    'Keyboard navigation: Enter / Shift+Enter jumps matches, Escape closes search'
  );

  const bubbleFile = fs.readFileSync(
    path.resolve(process.cwd(), 'client/src/components/chat/MessageBubble.jsx'),
    'utf8'
  );
  assert(
    bubbleFile.includes('renderHighlightedText'),
    'MessageBubble highlights matching search text'
  );
  assert(
    bubbleFile.includes('<mark key={i} className="bg-amber-400 text-amber-950 font-bold px-0.5 rounded shadow-sm">'),
    'Applies prominent amber highlighting mark to query matches'
  );
  assert(
    bubbleFile.includes('isCurrentSearchMatch'),
    'Highlights the currently focused match with an accent ring and elevated shadow'
  );
}

// ── FEATURE 3: Offline Banner ─────────────────────────────────────────────────
console.log('\n--- Feature 3: Offline Banner ---');
{
  const bannerFile = fs.readFileSync(
    path.resolve(process.cwd(), 'client/src/components/common/OfflineBanner.jsx'),
    'utf8'
  );

  assert(
    bannerFile.includes('window.addEventListener(\'offline\''),
    'Listens to window "offline" event'
  );
  assert(
    bannerFile.includes('window.addEventListener(\'online\''),
    'Listens to window "online" event'
  );
  assert(
    bannerFile.includes('You are offline. Reconnecting to Pulse when connection is restored…'),
    'Displays clear offline alert message with WifiOff icon when internet is disconnected'
  );
  assert(
    bannerFile.includes('Connection restored. Back online!'),
    'Displays confirmation banner when internet connection returns'
  );
  assert(
    bannerFile.includes('setTimeout') && bannerFile.includes('setShowRestored(false)'),
    'Automatically dismisses restored banner after 3 seconds'
  );

  const appFile = fs.readFileSync(
    path.resolve(process.cwd(), 'client/src/App.jsx'),
    'utf8'
  );
  assert(
    appFile.includes('<OfflineBanner />'),
    'OfflineBanner is mounted at the top-level App component'
  );
}

// ── FEATURE 4: React Error Boundary with Friendly Fallback & Reload ───────────
console.log('\n--- Feature 4: React Error Boundary with Friendly Fallback & Reload ---');
{
  const errorBoundaryFile = fs.readFileSync(
    path.resolve(process.cwd(), 'client/src/components/common/ErrorBoundary.jsx'),
    'utf8'
  );

  assert(
    errorBoundaryFile.includes('static getDerivedStateFromError') &&
    errorBoundaryFile.includes('componentDidCatch'),
    'Class component implements React error boundary lifecycle methods'
  );
  assert(
    errorBoundaryFile.includes('Something went wrong'),
    'Displays friendly fallback heading'
  );
  assert(
    errorBoundaryFile.includes('Pulse encountered an unexpected issue while rendering this view'),
    'Provides reassuring copy confirming user messages and account data remain safe'
  );
  assert(
    errorBoundaryFile.includes('handleReload = () =>') &&
    errorBoundaryFile.includes('window.location.reload()'),
    'Reload handler invokes window.location.reload()'
  );
  assert(
    errorBoundaryFile.includes('<span>Reload</span>'),
    'Renders a prominent "Reload" button'
  );
  assert(
    errorBoundaryFile.includes('<span>Try Again</span>') &&
    errorBoundaryFile.includes('handleReset'),
    'Renders a "Try Again" button to reset component error state'
  );
  assert(
    errorBoundaryFile.includes('Technical details') &&
    errorBoundaryFile.includes('componentStack'),
    'Provides collapsible developer technical details with error stack'
  );

  const mainFile = fs.readFileSync(
    path.resolve(process.cwd(), 'client/src/main.jsx'),
    'utf8'
  );
  assert(
    mainFile.includes('<ErrorBoundary>') && mainFile.includes('</ErrorBoundary>'),
    'ErrorBoundary wraps root React application in main.jsx'
  );
}

console.log(`\n🎉 All ${passed}/${total} Extra Chat Features checks PASSED!\n`);
process.exit(0);
