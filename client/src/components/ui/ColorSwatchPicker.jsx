import React from 'react';
import { motion } from 'framer-motion';
import { Check } from 'lucide-react';

export const ACCENT_SWATCHES = [
  { id: 'violet', label: 'Violet', hex: '#6366f1' },
  { id: 'emerald', label: 'Emerald', hex: '#10b981' },
  { id: 'rose', label: 'Rose', hex: '#f43f5e' },
  { id: 'amber', label: 'Amber', hex: '#f59e0b' },
  { id: 'sky', label: 'Sky', hex: '#0ea5e9' },
];

/**
 * Reusable animated ColorSwatchPicker
 */
export default function ColorSwatchPicker({
  value = 'violet',
  onChange,
  className = '',
}) {
  return (
    <div className={`flex items-center gap-2.5 flex-wrap ${className}`}>
      {ACCENT_SWATCHES.map((swatch) => {
        const isSelected = value === swatch.id;
        return (
          <button
            key={swatch.id}
            type="button"
            onClick={() => onChange?.(swatch.id)}
            title={swatch.label}
            className={`group relative w-9 h-9 rounded-full flex items-center justify-center transition-all ${
              isSelected
                ? 'ring-2 ring-white ring-offset-2 ring-offset-surface scale-105'
                : 'hover:scale-105 hover:ring-1 hover:ring-white/40'
            }`}
            style={{ backgroundColor: swatch.hex }}
          >
            {isSelected && (
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 600, damping: 30 }}
              >
                <Check className="w-4 h-4 text-primary drop-shadow-md stroke-[3]" />
              </motion.div>
            )}
          </button>
        );
      })}
    </div>
  );
}
