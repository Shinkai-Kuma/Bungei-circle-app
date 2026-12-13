import { AlertTriangle, Loader2, X } from 'lucide-react';
import type { UserIdentity } from '../types/club';

interface WithdrawModalProps {
  isOpen: boolean;
  currentUser: UserIdentity;
  isWithdrawing: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onConfirm: () => void;
}

export function WithdrawModal({
  isOpen,
  currentUser,
  isWithdrawing,
  errorMessage,
  onClose,
  onConfirm,
}: WithdrawModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="withdraw-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2B2523]/45 backdrop-blur-xs"
    >
      <div className="w-full max-w-md bg-white border border-[#EFE3DD] rounded-3xl shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#F5ECE8] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0" />
            <h2
              id="withdraw-modal-title"
              className="font-cute text-base font-bold text-[#2B2523]"
            >
              サークルの脱退確認
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isWithdrawing}
            aria-label="閉じる"
            className="min-h-[40px] min-w-[40px] rounded-2xl flex items-center justify-center text-[#7C6F6B] hover:bg-[#FDF5F2] cursor-pointer disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          <p className="text-sm leading-relaxed text-[#2B2523]">
            本当に脱退しますか？これまでの出欠履歴・メッセージ・メンバー情報が削除され、カギを持っていた場合は『未設定』に戻ります
          </p>

          <div className="px-3.5 py-2.5 rounded-2xl bg-[#FFF9F7] border border-[#EFE3DD] text-xs text-[#6E605C]">
            対象アカウント:{' '}
            <strong className="font-semibold text-[#2B2523]">
              {currentUser.displayName}
            </strong>
          </div>

          {errorMessage && (
            <p
              role="alert"
              className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2"
            >
              {errorMessage}
            </p>
          )}
        </div>

        <div className="px-5 py-4 border-t border-[#F5ECE8] bg-[#FFF9F7] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isWithdrawing}
            className="min-h-[44px] px-4 py-2 rounded-2xl border border-[#EFE3DD] bg-white hover:bg-[#FDF5F2] text-xs font-semibold text-[#5C514E] cursor-pointer disabled:opacity-50"
          >
            キャンセル
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isWithdrawing}
            className="min-h-[44px] px-5 py-2 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {isWithdrawing && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{isWithdrawing ? '脱退処理中...' : '脱退する'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
