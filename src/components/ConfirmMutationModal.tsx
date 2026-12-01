import React from 'react';
import { AlertTriangle, Calendar, CheckSquare, Table2, X } from 'lucide-react';
import type { PendingWorkspaceMutation } from '../types/eon';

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
  const isSheet = mutation.type.includes('sheet');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-mutation-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#05060B]/80 p-4"
    >
      <div className="w-full max-w-md rounded-xl bg-[#0C0E18] border border-[#22D3EE]/35 p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                isDelete
                  ? 'bg-[#E040A0]/20 text-[#E040A0]'
                  : isSheet
                    ? 'bg-[#10B981]/20 text-[#10B981]'
                    : 'bg-[#22D3EE]/15 text-[#22D3EE]'
              }`}
            >
              {isDelete ? (
                <AlertTriangle className="w-4 h-4" />
              ) : isSheet ? (
                <Table2 className="w-4 h-4" />
              ) : isEvent ? (
                <Calendar className="w-4 h-4" />
              ) : (
                <CheckSquare className="w-4 h-4" />
              )}
            </div>
            <div>
              <h3
                id="confirm-mutation-title"
                className="font-display text-base font-semibold text-[#F2F5FA]"
              >
                {mutation.title}
              </h3>
              <p className="text-xs text-[#8E9BB2]">
                {mutation.requiresGoogleAuth
                  ? isSheet
                    ? 'Google Sheets Action'
                    : 'Google Workspace Action'
                  : 'Local Preview Action'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="text-[#8E9BB2] hover:text-[#F2F5FA] p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-lg bg-[#141827] border border-white/10 p-3.5 space-y-1.5">
          <div className="text-sm font-semibold text-[#F2F5FA]">{mutation.targetName}</div>
          <p className="text-xs text-[#8E9BB2] leading-relaxed">{mutation.description}</p>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="px-4 py-2 rounded-lg bg-[#141827] hover:bg-[#1E243B] border border-white/15 text-xs font-medium text-[#F2F5FA] transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
              isDelete
                ? 'bg-[#E040A0] hover:bg-[#c8328b] text-white'
                : 'bg-[#22D3EE] hover:bg-[#67E8F9] text-[#05060B]'
            }`}
          >
            {busy ? 'Applying...' : isDelete ? 'Confirm Delete' : 'Confirm Update'}
          </button>
        </div>
      </div>
    </div>
  );
};
