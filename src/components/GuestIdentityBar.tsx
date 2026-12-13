import { LogIn, RefreshCw, Smartphone, UserRoundPen } from 'lucide-react';
import type { LiffConnectionState } from '../hooks/useClubIdentity';
import type { UserIdentity } from '../types/club';
import { UserAvatar } from './UserAvatar';

interface GuestIdentityBarProps {
  currentUser: UserIdentity;
  guestName: string;
  liffState: LiffConnectionState;
  liffNote: string | null;
  forceGuestMode: boolean;
  canSwitchToLiff: boolean;
  canLoginWithLine: boolean;
  onUpdateGuestName: (name: string) => void;
  onToggleForceGuest: (force: boolean) => void;
  onLoginWithLine: () => void;
  onOpenWithdraw: () => void;
}

const SAMPLE_GUEST_NAMES = ['テスト太郎', '佐藤 陽菜', '高橋 颯太'];

export function GuestIdentityBar({
  currentUser,
  guestName,
  liffState,
  liffNote,
  forceGuestMode,
  canSwitchToLiff,
  canLoginWithLine,
  onUpdateGuestName,
  onToggleForceGuest,
  onLoginWithLine,
  onOpenWithdraw,
}: GuestIdentityBarProps) {
  const isGuest = currentUser.mode === 'guest';

  return (
    <section
      aria-label="ユーザー認識とゲストモード切替"
      className="bg-white border border-[#EFE3DD] rounded-3xl px-4 py-3.5 sm:px-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5"
    >
      <div className="flex items-center gap-3 min-w-0">
        <UserAvatar
          name={currentUser.displayName}
          pictureUrl={currentUser.pictureUrl}
          seed={currentUser.userId}
          size="md"
        />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#7C6F6B]">
            <span className="font-semibold text-[#5C514E] inline-flex items-center gap-1">
              {isGuest ? (
                <>
                  <UserRoundPen className="h-3.5 w-3.5 text-rose-500" />
                  <span>テスト用ゲストモード</span>
                </>
              ) : (
                <>
                  <Smartphone className="h-3.5 w-3.5 text-emerald-600" />
                  <span>LINE LIFF ログイン中</span>
                </>
              )}
            </span>
            {liffNote && isGuest && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate max-w-[360px]">{liffNote}</span>
              </>
            )}
          </div>
          <p className="font-cute text-sm font-bold text-[#2B2523] truncate mt-0.5">
            いま操作中の名前: {currentUser.displayName}
          </p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 shrink-0">
        {isGuest && (
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="guest-name-input" className="sr-only">
              ゲスト表示名
            </label>
            <input
              id="guest-name-input"
              type="text"
              value={guestName}
              onChange={(e) => onUpdateGuestName(e.target.value)}
              placeholder="名前を自由入力..."
              maxLength={30}
              className="min-h-[44px] w-full sm:w-48 px-3.5 py-2 text-sm bg-[#FDF8F6] border border-[#E6D6CF] rounded-2xl text-[#2B2523] placeholder:text-[#A39590] focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-400/25 focus:border-rose-400"
            />
            <div className="flex items-center gap-1">
              {SAMPLE_GUEST_NAMES.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onUpdateGuestName(preset)}
                  className={`min-h-[36px] px-2.5 py-1 text-xs font-medium rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
                    guestName.trim() === preset
                      ? 'bg-[#2B2523] text-white border-[#2B2523]'
                      : 'bg-[#FFFDFC] text-[#6E605C] border-[#EFE3DD] hover:bg-[#FDF5F2]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        )}

        {canLoginWithLine && (
          <button
            type="button"
            onClick={onLoginWithLine}
            className="min-h-[44px] px-4 py-2 rounded-2xl bg-[#06C755] hover:bg-[#05b34c] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <LogIn className="h-4 w-4" />
            <span>LINEでログイン</span>
          </button>
        )}

        {canSwitchToLiff && (
          <button
            type="button"
            onClick={() => onToggleForceGuest(!forceGuestMode)}
            className="min-h-[44px] px-3.5 py-2 rounded-2xl border border-[#EFE3DD] bg-white hover:bg-[#FDF5F2] text-[#5C514E] text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>
              {liffState === 'liff_authenticated' && !forceGuestMode
                ? 'ゲストモードで試す'
                : 'LINEプロフィールに戻す'}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenWithdraw}
          className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium text-[#8C7E79] hover:text-rose-700 hover:bg-rose-50/70 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          サークルを脱退する
        </button>
      </div>
    </section>
  );
}
