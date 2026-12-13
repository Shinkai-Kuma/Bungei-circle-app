import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  ArrowLeft,
  BellRing,
  KeyRound,
  Loader2,
  MessageCircleHeart,
  Send,
} from 'lucide-react';
import { formatUpdatedTimestamp } from '../lib/formatters';
import type {
  ClubMember,
  DirectMessage,
  KeyHolder,
  UserIdentity,
} from '../types/club';
import { UserAvatar } from './UserAvatar';

interface DirectMessagePanelProps {
  partner: ClubMember | null;
  allMembers: ClubMember[];
  currentUser: UserIdentity;
  keyHolder: KeyHolder | null;
  messages: DirectMessage[];
  unreadCountByPartner: Record<string, number>;
  isSending: boolean;
  onBackToMembers?: () => void;
  onSelectPartner: (memberId: string) => void;
  onSendMessage: (input: {
    receiver: ClubMember;
    body: string;
  }) => Promise<boolean>;
}

export function DirectMessagePanel({
  partner,
  allMembers,
  currentUser,
  keyHolder,
  messages,
  unreadCountByPartner,
  isSending,
  onBackToMembers,
  onSelectPartner,
  onSendMessage,
}: DirectMessagePanelProps) {
  const [draft, setDraft] = useState('');
  const listEndRef = useRef<HTMLDivElement | null>(null);

  const unreadPartners = useMemo(() => {
    return allMembers.filter(
      (m) =>
        m.line_user_id !== currentUser.userId &&
        m.line_user_id !== partner?.line_user_id &&
        (unreadCountByPartner[m.line_user_id] || 0) > 0
    );
  }, [allMembers, currentUser.userId, partner?.line_user_id, unreadCountByPartner]);

  const threadMessages = useMemo(() => {
    if (!partner) return [];
    return messages
      .filter(
        (m) =>
          (m.sender_id === currentUser.userId &&
            m.receiver_id === partner.line_user_id) ||
          (m.sender_id === partner.line_user_id &&
            m.receiver_id === currentUser.userId)
      )
      .sort(
        (a, b) =>
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
  }, [messages, partner, currentUser.userId]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [partner?.line_user_id, threadMessages.length]);

  if (!partner) {
    return (
      <section
        id="direct-messages"
        className="bg-white border border-[#EFE3DD] rounded-3xl p-8 sm:p-10 flex flex-col items-center justify-center text-center min-h-[420px] space-y-4"
      >
        <div
          aria-hidden="true"
          className="h-16 w-16 rounded-2xl bg-[#FFF3F1] border border-[#F5D8D3] flex items-center justify-center"
        >
          <svg viewBox="0 0 64 64" className="h-10 w-10" fill="none">
            <rect
              x="10"
              y="18"
              width="44"
              height="30"
              rx="8"
              fill="#FFFFFF"
              stroke="#FB7185"
              strokeWidth="2.5"
            />
            <path
              d="M14 23L32 36L50 23"
              stroke="#FB7185"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="48" cy="18" r="5" fill="#FDE68A" stroke="#F59E0B" strokeWidth="2" />
          </svg>
        </div>
        <div className="space-y-1.5">
          <h2 className="font-cute text-base font-bold text-[#2B2523]">
            {unreadPartners.length > 0
              ? `新着メッセージが ${unreadPartners.reduce(
                  (sum, m) => sum + (unreadCountByPartner[m.line_user_id] || 0),
                  0
                )} 件届いています`
              : '話したい部員を選んでください'}
          </h2>
          <p className="text-sm text-[#7C6F6B]">
            左の名簿から部員を選ぶと、1対1の個人メッセージを送受信できます。
          </p>
        </div>

        {unreadPartners.length > 0 && (
          <div className="w-full max-w-md space-y-2 pt-2">
            {unreadPartners.map((sender) => (
              <button
                key={sender.line_user_id}
                type="button"
                onClick={() => onSelectPartner(sender.line_user_id)}
                className="w-full min-h-[56px] px-4 py-2.5 rounded-2xl border border-rose-200 bg-[#FFF5F3] hover:bg-[#FFEBE7] flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <UserAvatar
                    name={sender.display_name}
                    pictureUrl={sender.picture_url}
                    seed={sender.line_user_id}
                    size="sm"
                  />
                  <span className="font-cute text-sm font-bold text-[#2B2523] truncate">
                    {sender.display_name}さんから新着DM
                  </span>
                </div>
                <span className="px-2.5 py-1 rounded-xl bg-rose-500 text-white text-xs font-semibold tabular-nums shrink-0">
                  {unreadCountByPartner[sender.line_user_id]}件を開く
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
    );
  }

  const isSelfSelected = partner.line_user_id === currentUser.userId;
  const partnerHasKey =
    Boolean(keyHolder) && partner.line_user_id === keyHolder?.line_user_id;

  const submitMessage = async () => {
    if (isSelfSelected || isSending) return;
    const trimmed = draft.trim();
    if (!trimmed) return;
    const ok = await onSendMessage({
      receiver: partner,
      body: trimmed,
    });
    if (ok) {
      setDraft('');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await submitMessage();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submitMessage();
    }
  };

  return (
    <section
      id="direct-messages"
      aria-label="個人メッセージ"
      className="bg-white border border-[#EFE3DD] rounded-3xl overflow-hidden flex flex-col min-h-[520px] max-h-[620px]"
    >
      {/* Chat Header */}
      <div className="px-5 py-4 border-b border-[#F5ECE8] bg-gradient-to-r from-white to-[#FFF9F7] flex items-center gap-3">
        {onBackToMembers && (
          <button
            type="button"
            onClick={onBackToMembers}
            aria-label="部員名簿へ戻る"
            className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 rounded-2xl flex items-center justify-center text-[#6E605C] hover:bg-[#F8EFEA] cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
        )}

        <UserAvatar
          name={partner.display_name}
          pictureUrl={partner.picture_url}
          seed={partner.line_user_id}
          size="md"
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <h2 className="font-cute text-base font-bold text-[#2B2523] truncate">
              {partner.display_name}
            </h2>
            {partnerHasKey && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-[#FFF5E6] px-2 py-0.5 rounded-lg border border-[#F5DCB8]">
                <KeyRound className="h-3 w-3 shrink-0" />
                <span>カギ所持</span>
              </span>
            )}
          </div>
          <p className="text-xs text-[#7C6F6B] truncate">
            {partner.role || '部員'}
            {partner.bio ? ` · ${partner.bio}` : ''}
          </p>
        </div>
      </div>

      {/* Inline DM Notification Strip when other members send new messages */}
      {unreadPartners.length > 0 && (
        <div
          role="status"
          className="px-4 py-2.5 bg-[#FFF5F3] border-b border-[#F5D8D3] flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-rose-900 min-w-0">
            <BellRing className="h-3.5 w-3.5 text-rose-500 shrink-0" />
            <span className="truncate">
              {unreadPartners[0].display_name}さんから新着DM（
              {unreadCountByPartner[unreadPartners[0].line_user_id]}件）
              {unreadPartners.length > 1
                ? ` ほか${unreadPartners.length - 1}名`
                : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onSelectPartner(unreadPartners[0].line_user_id)}
            className="min-h-[32px] px-3 py-1 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            確認する
          </button>
        </div>
      )}

      {/* Chat Messages Area */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-3 bg-[#FFFBF9]">
        {isSelfSelected ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 py-10 space-y-2">
            <p className="font-cute text-sm font-bold text-[#4A3F3D]">
              自分自身のプロフィールを表示中です
            </p>
            <p className="text-xs text-[#7C6F6B] max-w-sm">
              他の部員を選択すると、1対1のメッセージを送ることができます。テスト時は上の「いま操作中の名前」を切り替えて返信動作も確認できます。
            </p>
          </div>
        ) : threadMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 py-10 space-y-2">
            <MessageCircleHeart className="h-8 w-8 text-rose-300" />
            <p className="font-cute text-sm font-bold text-[#4A3F3D]">
              {partner.display_name}さんとのメッセージはまだありません
            </p>
            <p className="text-xs text-[#7C6F6B]">
              原稿の相談やカギの受け渡し連絡など、気軽に送ってみましょう。
            </p>
          </div>
        ) : (
          threadMessages.map((msg) => {
            const isMine = msg.sender_id === currentUser.userId;
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  isMine ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[82%] sm:max-w-[75%] px-4 py-2.5 rounded-[22px] text-sm leading-relaxed whitespace-pre-wrap break-words shadow-2xs ${
                    isMine
                      ? 'bg-emerald-600 text-white rounded-br-md'
                      : 'bg-white border border-[#EFE3DD] text-[#2B2523] rounded-bl-md'
                  }`}
                >
                  {msg.body}
                </div>
                <span className="text-[10px] font-mono tabular-nums text-[#A39590] mt-1 px-1">
                  {formatUpdatedTimestamp(msg.created_at)}
                </span>
              </div>
            );
          })
        )}
        <div ref={listEndRef} />
      </div>

      {/* Message Composer */}
      <form
        onSubmit={handleSubmit}
        className="p-3.5 sm:p-4 border-t border-[#F5ECE8] bg-white flex items-end gap-2.5"
      >
        <label htmlFor="dm-message-input" className="sr-only">
          メッセージを入力
        </label>
        <textarea
          id="dm-message-input"
          rows={1}
          disabled={isSelfSelected || isSending}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          maxLength={500}
          placeholder={
            isSelfSelected
              ? '他の部員を選択してください'
              : `${partner.display_name}さんへメッセージを送る（Enterで送信）`
          }
          className="flex-1 min-h-[48px] max-h-28 px-4 py-3 text-sm bg-[#FDF8F6] border border-[#E6D6CF] rounded-2xl text-[#2B2523] placeholder:text-[#A39590] resize-none focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={isSelfSelected || isSending || !draft.trim()}
          className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          <span>送信</span>
        </button>
      </form>
    </section>
  );
}
