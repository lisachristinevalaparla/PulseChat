import React, { useState, useRef, useEffect } from 'react';
import EmojiPicker, { Theme } from 'emoji-picker-react';
import { useChatStore } from '../../store/chatStore.js';
import { useAuthStore } from '../../store/authStore.js';
import { useSettingsStore } from '../../store/settingsStore.js';
import { axiosInstance } from '../../lib/axios.js';
import {
  Send,
  Smile,
  Paperclip,
  X,
  CornerDownRight,
  FileText,
  FileSpreadsheet,
  FileArchive,
  FileCode,
  File,
  Image as ImageIcon,
  Loader2,
} from 'lucide-react';
import toast from 'react-hot-toast';

// 10MB file limit
const MAX_FILE_SIZE = 10 * 1024 * 1024;

// Human readable file size
function formatFileSize(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

// Return file icon based on extension
function getFileIcon(fileName) {
  const ext = fileName?.split('.')?.pop()?.toLowerCase() || '';
  if (['pdf'].includes(ext)) return <FileText className="w-5 h-5 text-rose-400" />;
  if (['doc', 'docx'].includes(ext)) return <FileText className="w-5 h-5 text-sky-400" />;
  if (['xls', 'xlsx', 'csv'].includes(ext)) return <FileSpreadsheet className="w-5 h-5 text-emerald-400" />;
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return <FileArchive className="w-5 h-5 text-amber-400" />;
  if (['js', 'jsx', 'ts', 'tsx', 'html', 'css', 'json', 'py'].includes(ext)) return <FileCode className="w-5 h-5 text-indigo-400" />;
  if (['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg'].includes(ext)) return <ImageIcon className="w-5 h-5 text-purple-400" />;
  return <File className="w-5 h-5 text-pulse-400" />;
}

export default function MessageComposer() {
  const { authUser } = useAuthStore();
  const {
    activeConversation,
    replyingTo,
    clearReplyingTo,
    sendOptimisticMessage,
    sendTypingStart,
    sendTypingStop,
  } = useChatStore();

  const [text, setText] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  // Upload state
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [selectedFile, setSelectedFile] = useState(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState(null);

  const textareaRef = useRef(null);
  const emojiPickerRef = useRef(null);
  const typingTimerRef = useRef(null);
  const fileInputRef = useRef(null);
  const abortControllerRef = useRef(null);

  const enterToSend = useSettingsStore((state) => state.settings?.enterToSend) ?? true;

  // Auto-resize textarea height
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      const scrollHeight = textareaRef.current.scrollHeight;
      textareaRef.current.style.height = `${Math.min(scrollHeight, 130)}px`;
    }
  }, [text]);

  // Focus textarea when replyingTo changes
  useEffect(() => {
    if (replyingTo && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [replyingTo]);

  // Close emoji picker on outside click
  useEffect(() => {
    function handleClickOutside(e) {
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(e.target)) {
        setShowEmojiPicker(false);
      }
    }
    if (showEmojiPicker) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showEmojiPicker]);

  // Cleanup object URLs on unmount or file reset
  useEffect(() => {
    return () => {
      if (filePreviewUrl) {
        URL.revokeObjectURL(filePreviewUrl);
      }
    };
  }, [filePreviewUrl]);

  const handleInputChange = (e) => {
    setText(e.target.value);

    if (!activeConversation) return;

    // Emit typing:start
    sendTypingStart(activeConversation._id);

    // Debounce typing:stop after 1.5 seconds of inactivity
    if (typingTimerRef.current) {
      clearTimeout(typingTimerRef.current);
    }
    typingTimerRef.current = setTimeout(() => {
      sendTypingStop(activeConversation._id);
    }, 1500);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && enterToSend) {
      e.preventDefault();
      handleSubmit();
    }
  };

  // ── Handle File Selection ─────────────────────────────────────────────────
  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file size (10MB limit)
    if (file.size > MAX_FILE_SIZE) {
      toast.error('File size exceeds the 10MB limit');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setSelectedFile(file);

    // Create thumbnail preview if image
    if (file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file);
      setFilePreviewUrl(url);
    } else {
      setFilePreviewUrl(null);
    }

    // Focus input so user can optionally add a caption
    textareaRef.current?.focus();
  };

  const handleCancelFile = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    if (filePreviewUrl) {
      URL.revokeObjectURL(filePreviewUrl);
    }
    setSelectedFile(null);
    setFilePreviewUrl(null);
    setIsUploading(false);
    setUploadProgress(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // ── Submit Message / Upload Attachment ────────────────────────────────────
  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    if (!activeConversation) return;

    const messageText = text.trim();

    // Check if there is anything to send (either text or file)
    if (!messageText && !selectedFile) return;

    if (typingTimerRef.current) {
      clearTimeout(typingTimerRef.current);
    }
    sendTypingStop(activeConversation._id);

    // Case 1: Send with file attachment
    if (selectedFile) {
      setIsUploading(true);
      setUploadProgress(0);
      abortControllerRef.current = new AbortController();

      const formData = new FormData();
      formData.append('file', selectedFile);

      try {
        const { data } = await axiosInstance.post('/upload', formData, {
          signal: abortControllerRef.current.signal,
          headers: {
            'Content-Type': 'multipart/form-data',
          },
          onUploadProgress: (progressEvent) => {
            if (progressEvent.total) {
              const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
              setUploadProgress(percent);
            }
          },
        });

        if (data.success && data.url) {
          const mediaPayload = {
            type: data.type || (selectedFile.type.startsWith('image/') ? 'image' : 'file'),
            mediaUrl: data.url,
            fileName: data.name || data.originalName || selectedFile.name,
            fileSize: data.size || selectedFile.size,
          };

          // Send message with uploaded media and optional text
          await sendOptimisticMessage(activeConversation._id, messageText, mediaPayload);

          // Clear composer state
          setText('');
          handleCancelFile();
        } else {
          toast.error('Upload failed. Please try again.');
        }
      } catch (err) {
        if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') {
          toast('Upload cancelled');
        } else {
          const errMsg = err.response?.data?.message || 'Failed to upload attachment';
          toast.error(errMsg);
        }
      } finally {
        setIsUploading(false);
        setUploadProgress(0);
      }
      return;
    }

    // Case 2: Plain text message
    setText('');
    setShowEmojiPicker(false);

    // Reset textarea height
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.focus();
    }

    await sendOptimisticMessage(activeConversation._id, messageText);
  };

  const handleEmojiClick = (emojiData) => {
    setText((prev) => prev + emojiData.emoji);
    textareaRef.current?.focus();
  };

  return (
    <div className="relative border-t border-border bg-sidebar/95 backdrop-blur-xl">
      {/* ── Reply Preview Bar ────────────────────────────────────────────── */}
      {replyingTo && (
        <div className="flex items-center justify-between px-4 py-2 bg-pulse-600/10 border-b border-pulse-500/20 text-xs animate-slide-up">
          <div className="flex items-center gap-2 truncate pr-2">
            <CornerDownRight className="w-3.5 h-3.5 text-pulse-400 flex-shrink-0" />
            <span className="text-pulse-300 font-semibold flex-shrink-0">
              Replying to {replyingTo.sender?.name || 'Message'}:
            </span>
            <span className="text-secondary truncate italic">"{replyingTo.text}"</span>
          </div>
          <button
            onClick={clearReplyingTo}
            className="p-1 rounded-md text-muted hover:text-primary hover:bg-hover transition"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ── Attachment Preview & Upload Progress Bar ─────────────────────── */}
      {selectedFile && (
        <div className="p-3 bg-input border-b border-border flex flex-col gap-2 animate-fade-in">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {filePreviewUrl ? (
                <img
                  src={filePreviewUrl}
                  alt="Preview"
                  className="w-12 h-12 rounded-lg object-cover border border-border flex-shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-lg bg-input flex items-center justify-center flex-shrink-0">
                  {getFileIcon(selectedFile.name)}
                </div>
              )}

              <div className="min-w-0">
                <p className="text-xs font-semibold text-primary truncate max-w-[200px] sm:max-w-md">
                  {selectedFile.name}
                </p>
                <p className="text-[11px] text-muted">
                  {formatFileSize(selectedFile.size)}
                </p>
              </div>
            </div>

            {/* Cancel Button */}
            <button
              type="button"
              onClick={handleCancelFile}
              className="p-1.5 rounded-lg text-muted hover:text-primary hover:bg-hover transition flex-shrink-0"
              title="Remove file"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Animated Upload Progress Bar */}
          {isUploading && (
            <div className="w-full space-y-1">
              <div className="flex items-center justify-between text-[11px] text-secondary">
                <span className="flex items-center gap-1.5">
                  <Loader2 className="w-3 h-3 animate-spin text-pulse-400" />
                  <span>Uploading attachment…</span>
                </span>
                <span className="font-semibold text-pulse-300">{uploadProgress}%</span>
              </div>
              <div className="w-full h-1.5 bg-input rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-pulse-600 via-pulse-500 to-pulse-400 transition-all duration-150 ease-out rounded-full"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Emoji Picker Popup ───────────────────────────────────────────── */}
      {showEmojiPicker && (
        <div
          ref={emojiPickerRef}
          className="absolute bottom-16 left-4 z-40 shadow-2xl rounded-2xl overflow-hidden border border-border animate-fade-in"
        >
          <EmojiPicker
            theme={Theme.DARK}
            onEmojiClick={handleEmojiClick}
            lazyLoadEmojis
            searchPlaceHolder="Search emoji…"
            width={340}
            height={380}
          />
        </div>
      )}

      {/* ── Text Input & Actions ─────────────────────────────────────────── */}
      <form onSubmit={handleSubmit} className="p-3 flex items-end gap-2">
        {/* Hidden File Input */}
        <input
          ref={fileInputRef}
          type="file"
          onChange={handleFileSelect}
          accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip"
          className="hidden"
        />

        {/* Attach File Button */}
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading}
          className={`p-2.5 rounded-xl transition ${
            selectedFile
              ? 'text-pulse-400 bg-pulse-500/15'
              : 'text-muted hover:text-secondary hover:bg-hover'
          } disabled:opacity-40 disabled:cursor-not-allowed`}
          title="Attach image or document (max 10MB)"
        >
          <Paperclip className="w-5 h-5" />
        </button>

        {/* Emoji Button */}
        <button
          type="button"
          onClick={() => setShowEmojiPicker(!showEmojiPicker)}
          disabled={isUploading}
          className={`p-2.5 rounded-xl transition ${
            showEmojiPicker
              ? 'text-pulse-400 bg-pulse-500/15'
              : 'text-muted hover:text-secondary hover:bg-hover'
          } disabled:opacity-40 disabled:cursor-not-allowed`}
          title="Add emoji"
        >
          <Smile className="w-5 h-5" />
        </button>

        {/* Auto-growing Textarea */}
        <textarea
          ref={textareaRef}
          rows={1}
          value={text}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          disabled={isUploading}
          placeholder={
            selectedFile
              ? 'Add a caption… (optional)'
              : enterToSend
              ? 'Type a message… (Enter to send, Shift+Enter for newline)'
              : 'Type a message… (Press Send button to send)'
          }
          className="flex-1 max-h-32 min-h-[42px] py-2.5 px-3.5 bg-input border border-border rounded-xl text-sm text-primary placeholder:text-muted focus:outline-none focus:border-pulse-500/50 resize-none leading-relaxed transition disabled:opacity-50"
        />

        {/* Send Button */}
        <button
          type="submit"
          disabled={(!text.trim() && !selectedFile) || isUploading}
          className="btn-primary p-2.5 rounded-xl disabled:opacity-40 disabled:cursor-not-allowed transition flex-shrink-0"
          title={isUploading ? 'Uploading…' : 'Send'}
        >
          {isUploading ? (
            <Loader2 className="w-4 h-4 animate-spin text-primary" />
          ) : (
            <Send className="w-4 h-4" />
          )}
        </button>
      </form>
    </div>
  );
}
