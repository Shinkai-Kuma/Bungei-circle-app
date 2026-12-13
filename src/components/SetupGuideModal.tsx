import { useState } from 'react';
import { Check, Copy, Database, X } from 'lucide-react';
import { SUPABASE_SCHEMA_SQL } from '../lib/clubRepository';
import { isSupabaseConfigured } from '../lib/supabase';
import type { DataSourceMode } from '../types/club';

interface SetupGuideModalProps {
  isOpen: boolean;
  dataSource: DataSourceMode;
  supabaseError: string | null;
  onClose: () => void;
}

export function SetupGuideModal({
  isOpen,
  dataSource,
  supabaseError,
  onClose,
}: SetupGuideModalProps) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SCHEMA_SQL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="setup-guide-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2B2523]/45 backdrop-blur-xs"
    >
      <div className="w-full max-w-2xl bg-white border border-[#EFE3DD] rounded-3xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-[#F5ECE8] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Database className="h-5 w-5 text-rose-500" />
            <h2
              id="setup-guide-title"
              className="font-cute text-base font-bold text-[#2B2523]"
            >
              Supabase ＆ LINE LIFF 連携設定ガイド
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="min-h-[44px] min-w-[44px] rounded-2xl flex items-center justify-center text-[#7C6F6B] hover:bg-[#FDF5F2] hover:text-[#2B2523] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 text-sm text-[#4A3F3D]">
          <div className="p-4 rounded-2xl bg-[#FFF9F7] border border-[#EFE3DD] space-y-1.5">
            <p className="font-semibold text-[#2B2523]">
              現在のデータ保存先:{' '}
              {dataSource === 'supabase'
                ? 'Supabase（本番接続中）'
                : 'ローカルデモ保存（ブラウザ内テストモード）'}
            </p>
            <p className="text-xs text-[#6E605C]">
              {isSupabaseConfigured
                ? supabaseError
                  ? `Supabase接続情報が見つかりましたが、テーブル参照時にエラーが発生したためローカルデモにフォールバックしています（${supabaseError}）。下のSQLをSupabaseで実行してください。`
                  : 'VITE_SUPABASE_URL と VITE_SUPABASE_ANON_KEY で正常に連携しています。'
                : '.env に VITE_SUPABASE_URL と VITE_SUPABASE_ANON_KEY を設定すると、リアルタイムで部員全員とデータを共有できます。'}
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-[#2B2523]">
              1. 環境変数（.env）
            </h3>
            <pre className="p-3.5 rounded-2xl bg-[#2B2523] text-[#FDF8F6] text-xs font-mono overflow-x-auto leading-relaxed">
{`VITE_SUPABASE_URL="https://xxxx.supabase.co"
VITE_SUPABASE_ANON_KEY="your-anon-key"
VITE_LIFF_ID="your-liff-id"`}
            </pre>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#2B2523]">
                2. Supabase テーブル作成 SQL
              </h3>
              <button
                type="button"
                onClick={handleCopySql}
                className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[#EFE3DD] bg-white hover:bg-[#FDF5F2] text-xs font-medium text-[#5C514E] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span>コピーしました</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>SQLをコピー</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-3.5 rounded-2xl bg-[#2B2523] text-[#FDF8F6] text-xs font-mono overflow-x-auto leading-relaxed">
              {SUPABASE_SCHEMA_SQL}
            </pre>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[#F5ECE8] bg-[#FFF9F7] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2 rounded-2xl bg-[#2B2523] hover:bg-[#3F3734] text-white text-xs font-semibold cursor-pointer"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
}
