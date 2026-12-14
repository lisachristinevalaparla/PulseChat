import React from 'react';
import { motion } from 'framer-motion';

/**
 * Reusable animated spring Toggle switch
 */
export default function Toggle({
  checked = false,
  onChange,
  disabled = false,
  id,
  label,
  description,
  className = '',
}) {
  const handleToggle = () => {
    if (!disabled && onChange) {
      onChange(!checked);
    }
  };

  return (
    <div
      onClick={handleToggle}
      className={`flex items-center justify-between gap-4 select-none cursor-pointer group ${
        disabled ? 'opacity-50 cursor-not-allowed' : ''
      } ${className}`}
    >
      {(label || description) && (
        <div className="flex-1 min-w-0 pr-2">
          {label && (
            <label
              htmlFor={id}
              className="text-sm font-medium text-primary group-hover:text-secondary transition cursor-pointer"
            >
              {label}
            </label>
          )}
          {description && (
            <p className="text-xs text-muted leading-relaxed mt-0.5">{description}</p>
          )}
        </div>
      )}

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        id={id}
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          handleToggle();
        }}
        className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full p-0.5 transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-pulse-500/50 ${
          checked ? 'bg-pulse-600 shadow-md shadow-pulse-600/30' : 'bg-input'
        }`}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 500, damping: 30 }}
          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}
