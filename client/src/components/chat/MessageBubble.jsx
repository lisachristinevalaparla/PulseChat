import React, { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import WhatsAppTick from './WhatsAppTick.jsx';
import LightboxViewer from './LightboxViewer.jsx';
import { useAuthStore } from '../../store/authStore.js';
import { useChatStore } from '../../store/chatStore.js';
import {
  MoreVertical,
  Reply,
  Copy,
  Trash2,
  AlertCircle,
  CornerDownRight,
  Download,
  FileText,
  FileSpreadsheet,
  FileArchive,
  FileCode,
  File,
  Eye,
} from 'lucide-react';
import toast from 'react-hot-toast';

// Helper to format ISO date to readable time
function formatTime(isoDate) {
  if (!isoDate) return '';
  try {
    const d = new Date(isoDate);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

// Format file size in bytes to human-readable string
function formatFileSize(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

// Return appropriate icon for file extension
function getFileIcon(fileName) {
  const ext = fileName?.split('.')?.pop()?.toLowerCase() || '';
  if (['pdf'].includes(ext)) return <FileText className="w-5 h-5 text-rose-400" />;
  if (['doc', 'docx'].includes(ext)) return <FileText className="w-5 h-5 text-sky-400" />;
  if (['xls', 'xlsx', 'csv'].includes(ext)) return <FileSpreadsheet className="w-5 h-5 text-emerald-400" />;
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return <FileArchive className="w-5 h-5 text-amber-400" />;
  if (['js', 'jsx', 'ts', 'tsx', 'html', 'css', 'json', 'py'].includes(ext)) return <FileCode className="w-5 h-5 text-indigo-400" />;
  return <File className="w-5 h-5 text-pulse-400" />;
}

// Highlight matching search query in text
function renderHighlightedText(text, query) {
  if (!query || !query.trim() || !text) return text;
  const q = query.trim();
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  return parts.map((part, i) =>
    part.toLowerCase() === q.toLowerCase() ? (
      <mark key={i} className="bg-amber-400 text-amber-950 font-bold px-0.5 rounded shadow-sm">
        {part}
      </mark>
    ) : (
      part
    )
  );
}

// Generate consistent colors for group member names
const SENDER_COLORS = [
  'text-rose-400',
  'text-sky-400',
  'text-emerald-400',
  'text-amber-400',
  'text-purple-400',
  'text-pink-400',
  'text-cyan-400',
  'text-teal-400',
];

function getSenderColor(name) {
  if (!name) return 'text-pulse-400';
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % SENDER_COLORS.length;
  return SENDER_COLORS[index];
}

export default function MessageBubble({
  message,
  isGroup,
  onScrollToMessage,
  searchQuery = '',
  isSearchMatch = false,
  isCurrentSearchMatch = false,
}) {
  const { authUser } = useAuthStore();
  const { setReplyingTo, deleteMessage, activeConversation } = useChatStore();

  const [showMenu, setShowMenu] = useState(false);
  const [showLightbox, setShowLightbox] = useState(false);
  const menuRef = useRef(null);

  const isMine =
    (message.sender?._id || message.sender)?.toString() === authUser?._id?.toString();

  const isDeleted = message.deletedForEveryone;

  // Check if media is an image
  const isImage =
    !isDeleted &&
    (message.type === 'image' ||
      (message.mediaUrl &&
        (message.mediaUrl.startsWith('data:image/') ||
          /\.(jpeg|jpg|gif|png|webp|svg)($|\?)/i.test(message.mediaUrl))));

  // Check if media is a generic file/document
  const isFile = !isDeleted && message.mediaUrl && !isImage;

  // Check if message can be deleted for everyone (within 60 mins and sent by me)
  const isEligibleForEveryone = (() => {
    if (!isMine || isDeleted) return false;
    const ageMs = Date.now() - new Date(message.createdAt).getTime();
    return ageMs <= 60 * 60 * 1000;
  })();

  // Close context menu on outside click
  useEffect(() => {
    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setShowMenu(false);
      }
    }
    if (showMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showMenu]);

  const handleCopyText = () => {
    if (message.text) {
      navigator.clipboard.writeText(message.text);
      toast.success('Copied to clipboard');
      setShowMenu(false);
    }
  };

  const handleReply = () => {
    setReplyingTo(message);
    setShowMenu(false);
  };

  const handleDelete = async (mode) => {
    setShowMenu(false);
    if (!activeConversation) return;
    try {
      await deleteMessage(activeConversation._id, message._id, mode);
    } catch {
      // handled in store
    }
  };

  const handleDownloadFile = (e) => {
    e.stopPropagation();
    if (!message.mediaUrl) return;
    const link = document.createElement('a');
    link.href = message.mediaUrl;
    link.download = message.fileName || 'pulse_attachment';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <>
      <motion.div
        id={`msg-${message._id}`}
        initial={{ opacity: 0, y: 10, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
        onContextMenu={(e) => {
          e.preventDefault();
          setShowMenu(true);
        }}
        className={`group relative flex flex-col mb-1.5 transition-all ${
          isMine ? 'items-end' : 'items-start'
        }`}
      >
        <div
          className={`relative px-3.5 py-2 rounded-2xl max-w-[85%] sm:max-w-[70%] text-sm shadow-md transition-all ${
            isMine
              ? 'bg-gradient-to-r from-pulse-600 to-pulse-500 text-white rounded-tr-xs bubble-tail-sent'
              : 'bg-bubble-received backdrop-blur-md border border-border text-primary rounded-tl-xs bubble-tail-received'
          } ${
            isCurrentSearchMatch
              ? 'ring-2 ring-amber-400 shadow-amber-500/30 shadow-lg scale-[1.01]'
              : isSearchMatch
              ? 'ring-1 ring-amber-400/50'
              : ''
          }`}
        >
          {/* Group Sender Name */}
          {!isMine && isGroup && (
            <span
              className={`text-[11px] font-bold block mb-1 tracking-wide ${getSenderColor(
                message.sender?.name
              )}`}
            >
              {message.sender?.name || 'Member'}
            </span>
          )}

          {/* Reply-to Quote Box */}
          {message.replyTo && (
            <div
              onClick={() => onScrollToMessage?.(message.replyTo._id)}
              className={`mb-1.5 p-2 rounded-lg text-xs cursor-pointer border-l-3 transition ${
                isMine
                  ? 'bg-black/20 border-white/50 text-secondary hover:bg-black/30'
                  : 'bg-input border-pulse-400 text-secondary hover:bg-hover'
              }`}
            >
              <div className="flex items-center gap-1 font-semibold text-[10px] text-pulse-300">
                <CornerDownRight className="w-2.5 h-2.5" />
                <span>{message.replyTo.sender?.name || 'Message'}</span>
              </div>
              <p className="line-clamp-1 italic text-[11px] mt-0.5">
                {message.replyTo.text || 'Original message'}
              </p>
            </div>
          )}

          {/* Deleted Message Notice */}
          {isDeleted ? (
            <div className="flex items-center gap-1.5 text-muted italic py-0.5">
              <AlertCircle className="w-3.5 h-3.5 text-muted" />
              <span>This message was deleted</span>
            </div>
          ) : (
            <>
              {/* ── Image Preview Inside Bubble ──────────────────────────────── */}
              {isImage && (
                <div className="mb-1.5 overflow-hidden rounded-xl bg-black/20 relative group/img cursor-pointer">
                  <img
                    src={message.mediaUrl}
                    alt={message.fileName || 'Shared image'}
                    onClick={() => setShowLightbox(true)}
                    className="max-h-64 sm:max-h-72 w-full object-cover rounded-xl transition duration-300 group-hover/img:scale-[1.02]"
                    loading="lazy"
                  />
                  {/* Hover Overlay with Lightbox Indicator */}
                  <div
                    onClick={() => setShowLightbox(true)}
                    className="absolute inset-0 bg-black/30 opacity-0 group-hover/img:opacity-100 transition flex items-center justify-center gap-2 text-white text-xs font-medium"
                  >
                    <div className="px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-sm flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5" />
                      <span>Preview</span>
                    </div>
                  </div>
                </div>
              )}

              {/* ── File Card with Name, Size & Download Button ──────────────── */}
              {isFile && (
                <div
                  onClick={handleDownloadFile}
                  className={`mb-1.5 p-2.5 rounded-xl border flex items-center gap-3 cursor-pointer transition ${
                    isMine
                      ? 'bg-black/20 border-border hover:bg-black/30 text-white'
                      : 'bg-input border-border hover:bg-hover text-white'
                  }`}
                  title="Click to download file"
                >
                  <div className="p-2.5 rounded-lg bg-input flex-shrink-0">
                    {getFileIcon(message.fileName)}
                  </div>

                  <div className="flex-1 min-w-0 pr-1">
                    <p className="font-medium text-xs truncate leading-snug">
                      {renderHighlightedText(message.fileName || 'Attachment', searchQuery)}
                    </p>
                    <p className="text-[10px] text-secondary mt-0.5">
                      {formatFileSize(message.fileSize)}
                    </p>
                  </div>

                  <a
                    href={message.mediaUrl}
                    download={message.fileName || 'pulse_attachment'}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="p-1.5 rounded-lg bg-input hover:bg-white/20 text-primary transition flex-shrink-0 inline-flex items-center justify-center"
                    title="Download file"
                  >
                    <Download className="w-4 h-4" />
                  </a>
                </div>
              )}

              {/* Text Message Content (if any text accompanied the media or text alone) */}
              {message.text && (
                <p className="break-words leading-relaxed select-text">
                  {renderHighlightedText(message.text, searchQuery)}
                </p>
              )}
            </>
          )}

          {/* Footer: Time & WhatsApp Status Ticks */}
          <div
            className={`flex items-center justify-end gap-1 text-[10px] mt-1 select-none ${
              isMine ? 'text-secondary' : 'text-muted'
            }`}
          >
            <span>{formatTime(message.createdAt)}</span>
            {isMine && !isDeleted && <WhatsAppTick status={message.status} />}
          </div>

          {/* Trigger for Context Menu (hover button) */}
          {!isDeleted && (
            <button
              onClick={() => setShowMenu(!showMenu)}
              className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 p-1 text-muted hover:text-primary hover:bg-black/20 rounded-md transition"
              title="Options"
            >
              <MoreVertical className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Context Menu Dropdown */}
        {showMenu && (
          <div
            ref={menuRef}
            className={`absolute z-30 w-44 py-1 rounded-xl glass border border-border shadow-2xl animate-fade-in text-xs ${
              isMine ? 'right-0 top-8' : 'left-0 top-8'
            }`}
          >
            <button
              onClick={handleReply}
              className="w-full flex items-center gap-2 px-3 py-2 text-secondary hover:text-primary hover:bg-hover text-left transition"
            >
              <Reply className="w-3.5 h-3.5 text-pulse-400" />
              <span>Reply</span>
            </button>

            {!isDeleted && message.text && (
              <button
                onClick={handleCopyText}
                className="w-full flex items-center gap-2 px-3 py-2 text-secondary hover:text-primary hover:bg-hover text-left transition"
              >
                <Copy className="w-3.5 h-3.5 text-sky-400" />
                <span>Copy text</span>
              </button>
            )}

            {!isDeleted && message.mediaUrl && (
              <button
                onClick={handleDownloadFile}
                className="w-full flex items-center gap-2 px-3 py-2 text-secondary hover:text-primary hover:bg-hover text-left transition"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" />
                <span>Download file</span>
              </button>
            )}

            <div className="my-1 border-t border-border" />

            <button
              onClick={() => handleDelete('me')}
              className="w-full flex items-center gap-2 px-3 py-2 text-rose-300 hover:text-rose-200 hover:bg-rose-500/10 text-left transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete for me</span>
            </button>

            {isEligibleForEveryone && (
              <button
                onClick={() => handleDelete('everyone')}
                className="w-full flex items-center gap-2 px-3 py-2 text-rose-400 hover:text-rose-300 hover:bg-rose-500/15 text-left font-medium transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete for everyone</span>
              </button>
            )}
          </div>
        )}
      </motion.div>

      {/* Lightbox Viewer Modal for Images */}
      {isImage && (
        <LightboxViewer
          isOpen={showLightbox}
          onClose={() => setShowLightbox(false)}
          imageUrl={message.mediaUrl}
          title={message.fileName || 'Shared image'}
        />
      )}
    </>
  );
}
