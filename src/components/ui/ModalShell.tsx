'use client';

import React from 'react';
import { X } from 'lucide-react';

export interface ModalShellProps {
  isOpen: boolean;
  title: React.ReactNode;
  icon?: React.ReactNode;
  onClose: () => void;
  maxWidthClass?: string;
  children: React.ReactNode;
}

/**
 * Accessible modal dialog shell with standardized surface, border, and close controls.
 */
export function ModalShell({
  isOpen,
  title,
  icon,
  onClose,
  maxWidthClass = 'max-w-xl',
  children,
}: ModalShellProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in"
    >
      <div
        className={`bg-surface-container-lowest border border-outline-variant rounded-2xl ${maxWidthClass} w-full p-6 space-y-4 shadow-2xl`}
      >
        <div className="flex justify-between items-center border-b border-outline-variant/60 pb-3">
          <h3 className="text-base font-extrabold text-on-surface flex items-center gap-2">
            {icon}
            <span>{title}</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="text-on-surface-variant hover:text-on-surface p-1 rounded-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tertiary"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}
