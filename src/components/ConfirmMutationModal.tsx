import React from 'react';
import { AlertTriangle, Calendar, CheckSquare, X } from 'lucide-react';
import type { PendingWorkspaceMutation } from '../types/hellobro';

interface ConfirmMutationModalProps {
  mutation: PendingWorkspaceMutation | null;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmMutationModal: React.FC<ConfirmMutationModalProps> = ({
  mutation,
  busy,
  onConfirm,
  onCancel,
}) => {
  if (!mutation) return null;

  const isDelete = mutation.type === 'delete_event' || mutation.type === 'delete_task';
  const isEvent = mutation.type.includes('event');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-mutation-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-md rounded-xl bg-[#100E1B] border border-[#9D4EDD]/40 p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                isDelete ? 'bg-[#FF2A85]/20 text-[#FF2A85]' : 'bg-[#9D4EDD]/20 text-[#B8FF00]'
              }`}
            >
              {isDelete ? (
                <AlertTriangle className="w-4 h-4" />
              ) : isEvent ? (
                <Calendar className="w-4 h-4" />
              ) : (
                <CheckSquare className="w-4 h-4" />
              )}
            </div>
            <div>
              <h3 id="confirm-mutation-title" className="font-display text-base font-semibold text-[#F4F3FA]">
                {mutation.title}
              </h3>
              <p className="text-xs text-[#9A94B8]">
                {mutation.requiresGoogleAuth ? 'Google Workspace Change' : 'Local Planner Change'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="text-[#9A94B8] hover:text-[#F4F3FA] p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-lg bg-[#181529] border border-[#9D4EDD]/20 p-3.5 space-y-1.5">
          <div className="text-sm font-semibold text-[#F4F3FA]">{mutation.targetName}</div>
          <p className="text-xs text-[#9A94B8] leading-relaxed">{mutation.description}</p>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="px-4 py-2 rounded-lg bg-[#181529] hover:bg-[#231F3A] border border-[#9D4EDD]/25 text-xs font-medium text-[#F4F3FA] transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
              isDelete
                ? 'bg-[#FF2A85] hover:bg-[#e11d74] text-white'
                : 'bg-[#B8FF00] hover:bg-[#ccff33] text-[#07060D]'
            }`}
          >
            {busy ? 'Applying...' : isDelete ? 'Confirm Delete' : 'Confirm Update'}
          </button>
        </div>
      </div>
    </div>
  );
};
