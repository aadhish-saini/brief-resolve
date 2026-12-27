'use client';

import React from 'react';
import { AlertCircle, Check, CheckCheck, Clock } from 'lucide-react';
import type { MessageDeliveryStatus } from '@/lib/chat/messages';

interface MessageStatusTicksProps {
  status: MessageDeliveryStatus;
  className?: string;
}

/**
 * Compact WhatsApp-style receipt indicator for outgoing messages.
 * - sending: subtle clock icon
 * - sent: single grey tick
 * - delivered: double grey ticks
 * - read: double blue ticks (#2f6bff)
 * - failed: red alert icon
 */
export function MessageStatusTicks({ status, className = '' }: MessageStatusTicksProps) {
  switch (status) {
    case 'sending':
      return (
        <span className={`inline-flex items-center ${className}`} title="Sending..." aria-label="Sending">
          <Clock className="w-3 h-3 text-[#98a2b3]" strokeWidth={2} />
        </span>
      );
    case 'sent':
      return (
        <span className={`inline-flex items-center ${className}`} title="Sent" aria-label="Sent">
          <Check className="w-3.5 h-3.5 text-[#667085]" strokeWidth={2.2} />
        </span>
      );
    case 'delivered':
      return (
        <span className={`inline-flex items-center ${className}`} title="Delivered" aria-label="Delivered">
          <CheckCheck className="w-3.5 h-3.5 text-[#667085]" strokeWidth={2.2} />
        </span>
      );
    case 'read':
      return (
        <span className={`inline-flex items-center ${className}`} title="Read" aria-label="Read">
          <CheckCheck className="w-3.5 h-3.5 text-[#2f6bff]" strokeWidth={2.2} />
        </span>
      );
    case 'failed':
      return (
        <span className={`inline-flex items-center ${className}`} title="Failed to send" aria-label="Failed to send">
          <AlertCircle className="w-3.5 h-3.5 text-[#b42318]" strokeWidth={2.2} />
        </span>
      );
  }
}
