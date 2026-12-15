import { useMemo, useState } from 'react';
import { Check, ChevronDown, History, KeyRound, Loader2, RotateCcw } from 'lucide-react';
import {
  formatEventDateParts,
  formatRelativeTimeJa,
  formatUpdatedTimestamp,
} from '../lib/formatters';
import type {
  ClubMember,
  KeyHistoryEntry,
  KeyHolder,
  UserIdentity,
} from '../types/club';
import { UserAvatar } from './UserAvatar';

interface KeyHolderBannerProps {
  keyHolder: KeyHolder | null;
  keyHistory: KeyHistoryEntry[];
  clubMembers?: ClubMember[];
  currentUser: UserIdentity;
  isLoading: boolean;
  isClaiming: boolean;
  isReturning: boolean;
  onClaimKey: () => void;
  onReturnKey: () => void;
}

function CuteKeyTagIllustration({ isMine }: { isMine: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`h-16 w-16 shrink-0 rounded-2xl flex items-center justify-center border shadow-xs transition-colors ${
        isMine
          ? 'bg-emerald-50 border-emerald-200'
          : 'bg-[#FFF5E8] border-[#F6DEC0]'
      }`}
    >
      <svg
        viewBox="0 0 64 64"
        className="h-12 w-12"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Keyring loop */}
        <circle
          cx="22"
          cy="21"
          r="9"
          stroke={isMine ? '#059669' : '#D97706'}
          strokeWidth="3.2"
          fill="#FFFFFF"
        />
        <circle
          cx="22"
          cy="21"
          r="3.2"
          fill={isMine ? '#A7F3D0' : '#FDE68A'}
        />
        {/* Key shaft */}
        <path
          d="M28.5 27.5L47.5 46.5"
          stroke={isMine ? '#059669' : '#D97706'}
          strokeWidth="3.8"
          strokeLinecap="round"
        />
        {/* Key teeth */}
        <path
          d="M41.5 40.5L45.5 36.5M46 45L50.5 40.5"
          stroke={isMine ? '#059669' : '#D97706'}
          strokeWidth="3.4"
          strokeLinecap="round"
        />
        {/* Cute ribbon bookmark tag hanging off ring */}
        <path
          d="M15 31C14.2 29.4 15.2 27.6 17 27.2L26.5 25C28.3 24.6 30 25.8 30.4 27.6L34.3 45.2L26.4 42.3L20.8 48.2L15 31Z"
          fill={isMine ? '#D1FAE5' : '#FFE4E6'}
          stroke={isMine ? '#10B981' : '#FB7185'}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* Tiny heart/clover dot on tag */}
        <circle
          cx="22.8"
          cy="34.2"
          r="2"
          fill={isMine ? '#059669' : '#F43F5E'}
        />
      </svg>
    </div>
  );
}

export function KeyHolderBanner({
  keyHolder,
  keyHistory,
  clubMembers = [],
  currentUser,
  isLoading,
  isClaiming,
  isReturning,
  onClaimKey,
  onReturnKey,
}: KeyHolderBannerProps) {
  const [showHistory, setShowHistory] = useState(false);

  const memberPictureById = useMemo(() => {
    const map: Record<string, string | null | undefined> = {};
    for (const member of clubMembers) {
      map[member.line_user_id] = member.picture_url;
    }
    return map;
  }, [clubMembers]);

  const latestEntry = keyHistory[0] || null;

  const isUnset =
    !keyHolder ||
    keyHolder.line_user_id === 'init' ||
    keyHolder.holder_name === '未設定';
  const isHeldByMe =
    !isUnset && keyHolder?.line_user_id === currentUser.userId;

  return (
    <section
      id="key-status"
      aria-label="部室カギ管理ステータス"
      className={`rounded-3xl p-5 sm:p-6 border transition-colors ${
        isHeldByMe
          ? 'bg-gradient-to-br from-white via-white to-emerald-50/70 border-emerald-200/90'
          : 'bg-gradient-to-br from-white via-white to-[#FFF8EE] border-[#EFE3DD]'
      }`}
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="flex items-start sm:items-center gap-4 min-w-0">
          <CuteKeyTagIllustration isMine={isHeldByMe} />

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#7C6F6B]">
              <span>部室のカギ いま持ってる人</span>
              {keyHolder?.updated_at && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-[#5C514E]">
                    {formatUpdatedTimestamp(keyHolder.updated_at)} 更新
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formatRelativeTimeJa(keyHolder.updated_at)}</span>
                </>
              )}
            </div>

            {isLoading ? (
              <div className="h-9 w-56 rounded-xl bg-[#F5ECE8] animate-pulse" />
            ) : !isUnset && keyHolder ? (
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h1 className="font-cute text-2xl sm:text-3xl font-bold tracking-tight text-[#2B2523] truncate">
                  {keyHolder.holder_name}
                </h1>
                {isHeldByMe ? (
                  <span className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700">
                    <Check className="h-4 w-4" />
                    あなたが所持中
                  </span>
                ) : (
                  <span className="text-sm text-[#7C6F6B]">
                    さんが預かっています
                  </span>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h1 className="font-cute text-xl sm:text-2xl font-bold tracking-tight text-[#7C6F6B]">
                  鍵を持っている人はいません
                </h1>
                <span className="text-sm text-[#8C7E79]">
                  カギを受け取ったらボタンを押してください
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {!isUnset && (
            <button
              type="button"
              onClick={onReturnKey}
              disabled={isReturning || isClaiming || isLoading}
              className={`flex-1 sm:flex-initial min-h-[48px] px-5 py-3 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500 ${
                isHeldByMe
                  ? 'bg-rose-500 text-white hover:bg-rose-600 active:scale-[0.98] shadow-sm shadow-rose-900/10'
                  : 'bg-white text-[#5C4946] border border-[#E8D5CF] hover:bg-[#FFF5F3]'
              } disabled:opacity-60 disabled:cursor-not-allowed`}
            >
              {isReturning ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RotateCcw className="h-4 w-4" />
              )}
              <span>鍵を返した</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClaimKey}
            disabled={isClaiming || isReturning || isLoading}
            className={`flex-1 sm:flex-initial min-h-[48px] px-6 py-3 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 ${
              isHeldByMe
                ? 'bg-[#FFF5F3] text-[#5C4946] border border-[#E8D5CF] hover:bg-[#FCECE9] focus-visible:outline-rose-500'
                : 'bg-emerald-600 text-white hover:bg-emerald-700 active:scale-[0.98] shadow-sm shadow-emerald-900/10 focus-visible:outline-emerald-600'
            } disabled:opacity-60 disabled:cursor-not-allowed`}
          >
            {isClaiming ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <KeyRound className="h-4 w-4" />
            )}
            <span>
              {isHeldByMe
                ? '所持日時を更新する'
                : '自分がカギを受け取った'}
            </span>
          </button>
        </div>
      </div>

      {/* Key Status History Toggle & Expandable Timeline */}
      <div className="mt-4 pt-3.5 border-t border-[#F2E6DF]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowHistory((prev) => !prev)}
            aria-expanded={showHistory}
            aria-controls="key-history-list"
            className="min-h-[40px] px-3 py-1.5 -ml-2 rounded-xl hover:bg-[#FAF1EC] text-xs font-semibold text-[#5C514E] inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <History className="h-4 w-4 text-amber-600 shrink-0" />
            <span>鍵の状況履歴</span>
            <span className="font-mono tabular-nums text-[#8C7E79]">
              ({keyHistory.length}件)
            </span>
            <ChevronDown
              className={`h-4 w-4 text-[#8C7E79] transition-transform duration-150 ${
                showHistory ? 'rotate-180' : ''
              }`}
            />
          </button>

          {!showHistory && latestEntry && (
            <p className="text-xs text-[#7C6F6B] truncate max-w-full sm:max-w-md">
              最新:{' '}
              <span className="font-semibold text-[#4A3F3D]">
                {latestEntry.actor_name}
              </span>{' '}
              さんが{latestEntry.action === 'claim' ? '受取' : '返却'}（
              <span className="font-mono tabular-nums">
                {formatUpdatedTimestamp(latestEntry.recorded_at)}
              </span>
              ）
            </p>
          )}
        </div>

        {showHistory && (
          <div id="key-history-list" className="mt-3">
            {keyHistory.length === 0 ? (
              <div className="py-5 px-4 text-center rounded-2xl border border-dashed border-[#E6D6CF] bg-white/80">
                <p className="text-xs text-[#7C6F6B]">
                  まだ鍵の受け取り・返却履歴はありません。
                </p>
              </div>
            ) : (
              <ul className="max-h-72 overflow-y-auto divide-y divide-[#F5ECE8] border border-[#EFE3DD] rounded-2xl bg-white">
                {keyHistory.map((entry) => {
                  const isClaim = entry.action === 'claim';
                  const isActorMe = entry.actor_id === currentUser.userId;
                  const dateParts = formatEventDateParts(entry.recorded_at);
                  const relative = formatRelativeTimeJa(entry.recorded_at);
                  const returnedAnotherUsersKey =
                    !isClaim &&
                    entry.holder_name &&
                    entry.holder_name !== entry.actor_name;

                  return (
                    <li
                      key={entry.id}
                      className="px-4 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <UserAvatar
                          name={entry.actor_name}
                          pictureUrl={memberPictureById[entry.actor_id]}
                          seed={entry.actor_id}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="font-cute text-sm font-bold text-[#2B2523] truncate">
                              {entry.actor_name}
                            </span>
                            {isActorMe && (
                              <span className="text-[11px] font-semibold text-emerald-700">
                                (あなた)
                              </span>
                            )}
                            <span
                              className={`text-xs font-semibold ${
                                isClaim ? 'text-emerald-700' : 'text-rose-700'
                              }`}
                            >
                              {isClaim
                                ? 'カギを受け取りました'
                                : returnedAnotherUsersKey
                                ? `${entry.holder_name}さんのカギを返却しました`
                                : 'カギを返却しました'}
                            </span>
                          </div>
                          <p className="text-xs font-mono tabular-nums text-[#7C6F6B] mt-0.5">
                            {dateParts.fullText}
                            {relative && (
                              <span className="font-sans text-[#A39590] ml-2">
                                ({relative})
                              </span>
                            )}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-xl border whitespace-nowrap ${
                          isClaim
                            ? 'bg-emerald-50/90 border-emerald-200 text-emerald-800'
                            : 'bg-rose-50/90 border-rose-200 text-rose-800'
                        }`}
                      >
                        {isClaim ? '受取' : '返却'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
