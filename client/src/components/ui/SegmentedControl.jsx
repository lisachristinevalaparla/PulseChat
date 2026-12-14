import React from 'react';
import { motion } from 'framer-motion';

/**
 * Reusable animated SegmentedControl
 */
export default function SegmentedControl({
  options = [],
  value,
  onChange,
  className = '',
  disabled = false,
}) {
  return (
    <div
      className={`relative flex items-center p-1 bg-input border border-border rounded-xl backdrop-blur-md select-none ${className}`}
    >
      {options.map((option) => {
        const optionValue = typeof option === 'object' ? option.value : option;
        const optionLabel = typeof option === 'object' ? option.label : option;
        const OptionIcon = typeof option === 'object' ? option.icon : null;
        const isSelected = value === optionValue;

        return (
          <button
            key={optionValue}
            type="button"
            disabled={disabled}
            onClick={() => !disabled && onChange?.(optionValue)}
            className={`relative flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-semibold transition-colors z-10 ${
              isSelected ? 'text-primary' : 'text-secondary hover:text-secondary'
            }`}
          >
            {isSelected && (
              <motion.div
                layoutId="segmented-control-active"
                transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                className="absolute inset-0 bg-pulse-600 rounded-lg shadow-md -z-10"
              />
            )}
            {OptionIcon && <OptionIcon className="w-3.5 h-3.5" />}
            <span>{optionLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
