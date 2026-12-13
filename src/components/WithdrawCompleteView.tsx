import liff from '@line/liff';
import { CheckCircle2, RotateCcw } from 'lucide-react';

interface WithdrawCompleteViewProps {
  onReturnToApp: () => void;
}

export function WithdrawCompleteView({
  onReturnToApp,
}: WithdrawCompleteViewProps) {
  let isInLiffClient = false;
  try {
    isInLiffClient = liff.isInClient();
  } catch {
    isInLiffClient = false;
  }

  const handleCloseLiffWindow = () => {
    try {
      if (liff.isInClient()) {
        liff.closeWindow();
      }
    } catch {
      // ignore outside LIFF client
    }
  };

  return (
    <div className="min-h-screen bg-[#FDF8F6] text-[#2B2523] flex items-center justify-center p-4">
      <main className="w-full max-w-md bg-white border border-[#EFE3DD] rounded-3xl p-7 sm:p-8 text-center space-y-5 shadow-xs">
        <div className="h-14 w-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
          <CheckCircle2 className="h-7 w-7" />
        </div>

        <div className="space-y-2">
          <h1 className="font-cute text-xl font-bold text-[#2B2523] [text-wrap:balance]">
            脱退処理が完了しました。画面を閉じてください
          </h1>
          <p className="text-sm text-[#6E605C] leading-relaxed">
            これまでの出欠履歴・個人メッセージ・部員情報の削除、およびLINE連携のログアウトを完了しました。これまでありがとうございました。
          </p>
        </div>

        <div className="pt-2 flex flex-col gap-2.5">
          {isInLiffClient && (
            <button
              type="button"
              onClick={handleCloseLiffWindow}
              className="w-full min-h-[48px] px-5 py-2.5 rounded-2xl bg-[#2B2523] hover:bg-[#3F3734] text-white text-sm font-semibold cursor-pointer"
            >
              LINE画面を閉じる
            </button>
          )}

          <button
            type="button"
            onClick={onReturnToApp}
            className="w-full min-h-[44px] px-4 py-2 rounded-2xl border border-[#EFE3DD] bg-[#FFFDFC] hover:bg-[#FDF5F2] text-xs font-medium text-[#6E605C] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>アプリトップへ戻る</span>
          </button>
        </div>
      </main>
    </div>
  );
}
