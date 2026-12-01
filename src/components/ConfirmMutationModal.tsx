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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060609]/84 p-4"
    >
      <div className="w-full max-w-md rounded-xl uai-panel-strong p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                isDelete
                  ? 'bg-[#F43F5E]/15 border-[#F43F5E]/40 text-[#FDA4AF]'
                  : 'bg-[#A855F7]/18 border-[rgba(217,70,239,0.35)] text-[#E879F9]'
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
              <div className="font-mono text-[10px] tracking-[0.18em] uppercase text-[#E879F9]">
                [ CONFIRM ACTION ]
              </div>
              <h3
                id="confirm-mutation-title"
                className="font-display text-base font-semibold text-[#F5F3FF]"
              >
                {mutation.title}
              </h3>
              <p className="text-xs text-[#C7C3D8]">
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
            className="text-[#B8B0CE] hover:text-[#E879F9] p-1 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-lg bg-[#060609]/85 border border-[rgba(217,70,239,0.18)] p-3.5 space-y-1.5">
          <div className="text-sm font-semibold text-[#F5F3FF]">{mutation.targetName}</div>
          <p className="text-xs text-[#C7C3D8] leading-relaxed">{mutation.description}</p>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="px-4 py-2 rounded-lg bg-[#060609]/85 hover:border-[#E879F9] border border-[rgba(217,70,239,0.22)] text-xs font-medium text-[#E4DFF2] transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              isDelete
                ? 'bg-[#F43F5E] hover:bg-[#E11D48] text-white'
                : 'uai-btn-primary'
            }`}
          >
            {busy ? 'Applying...' : isDelete ? 'Confirm Delete' : 'Confirm Update'}
          </button>
        </div>
      </div>
    </div>
  );
};
