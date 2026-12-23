'use client';

import React, { useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { FormField } from './FormField';

interface PasswordFieldProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  id: string;
  label: string;
  error?: string;
  hint?: string;
}

export function PasswordField({
  id,
  label,
  required = true,
  error,
  hint,
  ...props
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <FormField
      id={id}
      label={label}
      required={required}
      icon={Lock}
      type={visible ? 'text' : 'password'}
      error={error}
      hint={hint}
      rightSlot={
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          className="w-8 h-8 rounded-[8px] inline-flex items-center justify-center text-[#64748B] hover:text-[#0F1B46] hover:bg-[#F1F5F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] transition-colors cursor-pointer"
        >
          {visible ? (
            <EyeOff className="w-[17px] h-[17px]" strokeWidth={1.8} />
          ) : (
            <Eye className="w-[17px] h-[17px]" strokeWidth={1.8} />
          )}
        </button>
      }
      {...props}
    />
  );
}
