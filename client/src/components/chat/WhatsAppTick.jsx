import React from 'react';
import { Clock, Check, CheckCheck, AlertCircle } from 'lucide-react';

/**
 * WhatsApp-style Status Ticks:
 * - sending: Clock icon (pulsing)
 * - sent: Single grey checkmark (✓)
 * - delivered: Double grey checkmarks (✓✓)
 * - read: Double blue checkmarks (✓✓)
 * - failed: Red alert circle
 */
export default function WhatsAppTick({ status, className = 'w-3.5 h-3.5' }) {
  switch (status) {
    case 'sending':
      return (
        <span title="Sending…" className="inline-flex items-center">
          <Clock className={`${className} text-muted animate-spin`} />
        </span>
      );
    case 'sent':
      return (
        <span title="Sent to server">
          <Check className={`${className} text-muted inline-block`} />
        </span>
      );
    case 'delivered':
      return (
        <span title="Delivered to recipient">
          <CheckCheck className={`${className} text-secondary inline-block`} />
        </span>
      );
    case 'read':
      return (
        <span title="Read by recipient">
          <CheckCheck className={`${className} text-sky-400 inline-block`} />
        </span>
      );
    case 'failed':
      return (
        <span title="Failed to deliver">
          <AlertCircle className={`${className} text-rose-400 inline-block`} />
        </span>
      );
    default:
      return null;
  }
}
