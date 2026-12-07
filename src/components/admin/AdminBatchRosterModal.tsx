'use client';

import React from 'react';
import { ClipboardList } from 'lucide-react';
import { ModalShell } from '@/components/ui';

export interface AdminBatchRosterModalProps {
  isOpen: boolean;
  syncing: boolean;
  batchRosterText: string;
  onChangeBatchRosterText: (text: string) => void;
  onClose: () => void;
  onProcessBatchRosters: () => void;
}

export function AdminBatchRosterModal({
  isOpen,
  syncing,
  batchRosterText,
  onChangeBatchRosterText,
  onClose,
  onProcessBatchRosters,
}: AdminBatchRosterModalProps) {
  return (
    <ModalShell
      isOpen={isOpen}
      title="Batch Paste Participant Rosters"
      icon={<ClipboardList className="w-4 h-4 text-tertiary shrink-0" aria-hidden="true" />}
      onClose={onClose}
    >
      <p className="text-xs text-on-surface-variant leading-relaxed">
        Paste your participant names and comma-delimited golfer rosters below (one participant per line). Format:{' '}
        <code className="font-mono text-tertiary">Name: Golfer 1, Golfer 2, Golfer 3</code>
      </p>

      <textarea
        rows={8}
        placeholder={`Pat: Scottie Scheffler, Rory McIlroy, Xander Schauffele\nGreg: Jon Rahm, Viktor Hovland, Brooks Koepka\nDereck: Collin Morikawa, Wyndham Clark, Patrick Cantlay`}
        value={batchRosterText}
        onChange={(e) => onChangeBatchRosterText(e.target.value)}
        className="w-full bg-surface-container border border-outline-variant rounded-xl p-3 text-xs text-on-surface font-mono outline-none focus:border-outline"
      />

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 text-xs font-bold text-on-surface-variant hover:bg-surface-container rounded-lg border border-outline-variant cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onProcessBatchRosters}
          disabled={syncing || !batchRosterText.trim()}
          className="px-5 py-2 text-xs font-bold bg-tertiary hover:bg-tertiary/90 text-on-tertiary rounded-lg shadow-xs transition disabled:opacity-50 cursor-pointer"
        >
          {syncing ? 'Processing...' : 'Import Rosters'}
        </button>
      </div>
    </ModalShell>
  );
}
