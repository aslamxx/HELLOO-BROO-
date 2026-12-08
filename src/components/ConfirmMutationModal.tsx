import React from 'react';
import { AlertTriangle, Calendar, CheckSquare, Mail, Send, Table2, X } from 'lucide-react';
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

  const isDelete =
    mutation.type === 'delete_event' ||
    mutation.type === 'delete_task' ||
    mutation.type === 'gmail_trash';
  const isEvent = mutation.type.includes('event');
  const isSheet = mutation.type.includes('sheet');
  const isGmail = mutation.type.startsWith('gmail_');
  const isGmailSend = mutation.type === 'gmail_send';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-mutation-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#08080A]/82 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md rounded-2xl eon-smoked-surface p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                isDelete
                  ? 'bg-[#F43F5E]/15 border-[#F43F5E]/40 text-[#FDA4AF]'
                  : 'bg-[#A855F7]/18 border-[#A855F7]/40 text-[#C084FC]'
              }`}
            >
              {isDelete ? (
                <AlertTriangle className="w-4 h-4" />
              ) : isGmailSend ? (
                <Send className="w-4 h-4" />
              ) : isGmail ? (
                <Mail className="w-4 h-4" />
              ) : isSheet ? (
                <Table2 className="w-4 h-4" />
              ) : isEvent ? (
                <Calendar className="w-4 h-4" />
              ) : (
                <CheckSquare className="w-4 h-4" />
              )}
            </div>
            <div>
              <div className="font-mono text-[10px] tracking-[0.18em] uppercase text-[#C084FC]">
                Confirm Action
              </div>
              <h3
                id="confirm-mutation-title"
                className="font-display text-base font-semibold text-[#F4F4F6]"
              >
                {mutation.title}
              </h3>
              <p className="text-xs text-[#A1A1AA]">
                {mutation.requiresGoogleAuth
                  ? isGmail
                    ? 'Gmail Action'
                    : isSheet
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
            className="text-[#A1A1AA] hover:text-[#F4F4F6] p-1 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xl bg-[#08080A]/85 border border-white/[0.08] p-3.5 space-y-1.5">
          <div className="text-sm font-semibold text-[#F4F4F6]">{mutation.targetName}</div>
          <p className="text-xs text-[#A1A1AA] leading-relaxed whitespace-pre-wrap">
            {mutation.description}
          </p>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="px-4 py-2 rounded-xl bg-white/[0.03] hover:border-white/[0.18] border border-white/[0.08] text-xs font-medium text-[#E4E4E7] transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
              isDelete
                ? 'bg-[#F43F5E] hover:bg-[#E11D48] text-white'
                : 'uai-btn-primary'
            }`}
          >
            {busy
              ? 'Applying...'
              : mutation.type === 'gmail_trash'
                ? 'Move to Trash'
                : isDelete
                  ? 'Confirm Delete'
                  : isGmailSend
                    ? 'Confirm Send'
                    : 'Confirm Update'}
          </button>
        </div>
      </div>
    </div>
  );
};
