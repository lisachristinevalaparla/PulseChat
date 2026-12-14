import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Download, ZoomIn, ZoomOut, ExternalLink } from 'lucide-react';
import toast from 'react-hot-toast';

export default function LightboxViewer({ isOpen, onClose, imageUrl, title = 'Image' }) {
  const [isZoomed, setIsZoomed] = useState(false);

  // Close on Escape key press
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Reset zoom on close or image change
  useEffect(() => {
    if (!isOpen) {
      setIsZoomed(false);
    }
  }, [isOpen, imageUrl]);

  if (!isOpen || !imageUrl) return null;

  const handleDownload = async (e) => {
    e.stopPropagation();
    try {
      // If it's a data URI or external URL, download directly
      const response = await fetch(imageUrl);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = title || `pulse-image-${Date.now()}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
      toast.success('Download started');
    } catch {
      // Fallback: open in new tab
      window.open(imageUrl, '_blank');
    }
  };

  const handleOpenOriginal = (e) => {
    e.stopPropagation();
    window.open(imageUrl, '_blank');
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={onClose}
        className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-black/90 backdrop-blur-md p-4 select-none"
      >
        {/* Top Header Bar */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-5xl flex items-center justify-between py-2 text-white/80 z-10"
        >
          <div className="flex items-center gap-2 truncate pr-4">
            <span className="text-sm font-medium text-white truncate max-w-xs sm:max-w-md">
              {title}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Zoom Toggle */}
            <button
              onClick={() => setIsZoomed(!isZoomed)}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition"
              title={isZoomed ? 'Zoom out' : 'Zoom in'}
            >
              {isZoomed ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
            </button>

            {/* Open Original */}
            <button
              onClick={handleOpenOriginal}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition"
              title="Open full size in new tab"
            >
              <ExternalLink className="w-4 h-4" />
            </button>

            {/* Download */}
            <button
              onClick={handleDownload}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition"
              title="Download"
            >
              <Download className="w-4 h-4" />
            </button>

            {/* Close Button */}
            <button
              onClick={onClose}
              className="p-2 rounded-lg bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 transition ml-2"
              title="Close (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Image Content Area */}
        <div className="flex-1 flex items-center justify-center w-full max-w-5xl overflow-auto p-2">
          <motion.img
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: isZoomed ? 1.6 : 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            src={imageUrl}
            alt={title}
            onClick={(e) => {
              e.stopPropagation();
              setIsZoomed(!isZoomed);
            }}
            className={`max-h-[82vh] max-w-[92vw] object-contain rounded-lg shadow-2xl transition-transform duration-200 cursor-${
              isZoomed ? 'zoom-out' : 'zoom-in'
            }`}
          />
        </div>

        {/* Bottom Hint */}
        <div className="py-2 text-[11px] text-white/40">
          Click image to toggle zoom • Esc or click outside to close
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
