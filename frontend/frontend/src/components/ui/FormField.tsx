import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { AlertCircle } from 'lucide-react';

interface FormFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  required?: boolean;
  icon: LucideIcon;
  error?: string;
  hint?: string;
  rightSlot?: React.ReactNode;
}

export function FormField({
  id,
  label,
  required = false,
  icon: Icon,
  error,
  hint,
  rightSlot,
  className = '',
  ...inputProps
}: FormFieldProps) {
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const hasError = Boolean(error);

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className="text-[13px] leading-[18px] font-medium text-[#0F1B46]"
      >
        {label}
        {required && (
          <span className="text-[#DC2626] ml-0.5" aria-hidden="true">
            *
          </span>
        )}
      </label>

      <div className="relative flex items-center">
        <Icon
          className={`w-[17px] h-[17px] absolute left-3.5 pointer-events-none transition-colors ${
            hasError ? 'text-[#DC2626]' : 'text-[#64748B]'
          }`}
          strokeWidth={1.8}
          aria-hidden="true"
        />

        <input
          id={id}
          aria-invalid={hasError}
          aria-required={required}
          aria-describedby={hasError ? errorId : hint ? hintId : undefined}
          className={`w-full h-11 rounded-[10px] border text-[14px] text-[#0F1B46] placeholder:text-[#94A3B8] pl-10 transition-all duration-150 focus:outline-none ${
            rightSlot ? 'pr-11' : 'pr-3.5'
          } ${
            hasError
              ? 'border-[#DC2626] bg-[#FEF2F2]/40 focus:border-[#DC2626] focus:ring-2 focus:ring-[#DC2626]/15'
              : 'border-[#D8E2EE] bg-white hover:border-[#B6C6DC] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15'
          } ${className}`}
          {...inputProps}
        />

        {rightSlot && (
          <div className="absolute right-2 flex items-center">{rightSlot}</div>
        )}
      </div>

      {hasError ? (
        <p
          id={errorId}
          role="alert"
          className="inline-flex items-start gap-1.5 text-[12px] leading-[16px] text-[#DC2626]"
        >
          <AlertCircle className="w-3.5 h-3.5 mt-[1px] shrink-0" strokeWidth={2} />
          <span>{error}</span>
        </p>
      ) : (
        hint && (
          <p id={hintId} className="text-[12px] leading-[16px] text-[#64748B]">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
