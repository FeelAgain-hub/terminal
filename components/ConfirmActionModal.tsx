'use client';

import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

export interface PendingConfirmation {
  title: string;
  description: string;
  affectedItems?: string[];
  confirmLabel: string;
  isDestructive?: boolean;
  onConfirm: () => Promise<void> | void;
}

interface ConfirmActionModalProps {
  pending: PendingConfirmation | null;
  isBusy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function ConfirmActionModal({
  pending,
  isBusy,
  onCancel,
  onConfirm,
}: ConfirmActionModalProps) {
  if (!pending) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-white/15 bg-[#050A15] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                pending.isDestructive
                  ? 'border-red-500/30 bg-red-500/10 text-red-400'
                  : 'border-[#D4A017]/30 bg-[#D4A017]/10 text-[#D4A017]'
              }`}
            >
              <AlertTriangle className="h-4 w-4" />
            </div>
            <h3 id="confirm-modal-title" className="text-base font-semibold text-white">
              {pending.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isBusy}
            aria-label="Close confirmation dialog"
            className="rounded-md p-1 text-slate-400 hover:bg-white/5 hover:text-white cursor-pointer disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <p className="text-sm leading-relaxed text-slate-300">{pending.description}</p>

          {pending.affectedItems && pending.affectedItems.length > 0 && (
            <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
              <div className="mb-2 text-[11px] font-mono uppercase tracking-wider text-slate-400">
                Affected Resource Details
              </div>
              <ul className="space-y-1 text-xs font-mono text-slate-200">
                {pending.affectedItems.map((item) => (
                  <li key={item} className="truncate">
                    • {item}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center justify-end gap-3 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={onCancel}
            disabled={isBusy}
            className="rounded-lg border border-white/15 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-white/5 hover:text-white cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isBusy}
            className={`rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer transition-colors disabled:opacity-50 ${
              pending.isDestructive
                ? 'bg-red-600 text-white hover:bg-red-500'
                : 'bg-[#D4A017] text-[#050A15] hover:bg-[#e5b324]'
            }`}
          >
            {isBusy ? 'Processing...' : pending.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
