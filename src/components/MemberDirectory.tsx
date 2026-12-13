import { useMemo, useState, type FormEvent } from 'react';
import {
  Bell,
  BellOff,
  ChevronRight,
  KeyRound,
  MessageCircle,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  ClubMember,
  DirectMessage,
  KeyHolder,
  UserIdentity,
} from '../types/club';
import { UserAvatar } from './UserAvatar';

interface MemberDirectoryProps {
  members: ClubMember[];
  selectedMemberId: string | null;
  currentUser: UserIdentity;
  keyHolder: KeyHolder | null;
  directMessages: DirectMessage[];
  unreadCountByPartner: Record<string, number>;
  totalUnreadCount: number;
  browserNotifyEnabled: boolean;
  notificationPermission: NotificationPermission | 'unsupported';
  isLoading: boolean;
  isSavingMember: boolean;
  onSelectMember: (memberId: string) => void;
  onToggleBrowserNotify: () => void;
  onSaveMemberProfile: (input: {
    line_user_id: string;
    display_name: string;
    picture_url?: string | null;
    role: string;
    bio: string;
  }) => Promise<boolean>;
}

export function MemberDirectory({
  members,
  selectedMemberId,
  currentUser,
  keyHolder,
  directMessages,
  unreadCountByPartner,
  totalUnreadCount,
  browserNotifyEnabled,
  notificationPermission,
  isLoading,
  isSavingMember,
  onSelectMember,
  onToggleBrowserNotify,
  onSaveMemberProfile,
}: MemberDirectoryProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [formMode, setFormMode] = useState<'closed' | 'edit_me' | 'add_new'>(
    'closed'
  );

  const myMemberProfile = useMemo(
    () => members.find((m) => m.line_user_id === currentUser.userId) || null,
    [members, currentUser.userId]
  );

  const [formName, setFormName] = useState('');
  const [formRole, setFormRole] = useState('部員');
  const [formBio, setFormBio] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const openEditMe = () => {
    if (formMode === 'edit_me') {
      setFormMode('closed');
      return;
    }
    setFormName(currentUser.displayName);
    setFormRole(myMemberProfile?.role || '部員');
    setFormBio(myMemberProfile?.bio || '');
    setFormError(null);
    setFormMode('edit_me');
  };

  const openAddMember = () => {
    if (formMode === 'add_new') {
      setFormMode('closed');
      return;
    }
    setFormName('');
    setFormRole('部員');
    setFormBio('');
    setFormError(null);
    setFormMode('add_new');
  };

  const handleSubmitProfile = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = formName.trim();
    if (!trimmedName) {
      setFormError('部員名を入力してください。');
      return;
    }

    const targetId =
      formMode === 'edit_me'
        ? currentUser.userId
        : `member_${Date.now().toString(36)}`;

    setFormError(null);
    const ok = await onSaveMemberProfile({
      line_user_id: targetId,
      display_name: trimmedName,
      picture_url: formMode === 'edit_me' ? currentUser.pictureUrl : null,
      role: formRole.trim() || '部員',
      bio: formBio.trim(),
    });

    if (ok) {
      setFormMode('closed');
      if (formMode === 'add_new') {
        onSelectMember(targetId);
      }
    }
  };

  const latestMessageByMember = useMemo(() => {
    const map: Record<string, DirectMessage> = {};
    for (const msg of directMessages) {
      if (msg.sender_id === currentUser.userId) {
        map[msg.receiver_id] = msg;
      } else if (msg.receiver_id === currentUser.userId) {
        map[msg.sender_id] = msg;
      }
    }
    return map;
  }, [directMessages, currentUser.userId]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? members.filter(
          (m) =>
            m.display_name.toLowerCase().includes(q) ||
            m.role.toLowerCase().includes(q) ||
            m.bio.toLowerCase().includes(q)
        )
      : members;

    return [...list].sort((a, b) => {
      if (a.line_user_id === currentUser.userId) return -1;
      if (b.line_user_id === currentUser.userId) return 1;
      const aUnread = unreadCountByPartner[a.line_user_id] || 0;
      const bUnread = unreadCountByPartner[b.line_user_id] || 0;
      if (aUnread !== bUnread) return bUnread - aUnread;
      const aMsg = latestMessageByMember[a.line_user_id];
      const bMsg = latestMessageByMember[b.line_user_id];
      if (aMsg && !bMsg) return -1;
      if (!aMsg && bMsg) return 1;
      return a.display_name.localeCompare(b.display_name, 'ja');
    });
  }, [
    members,
    searchQuery,
    currentUser.userId,
    unreadCountByPartner,
    latestMessageByMember,
  ]);

  const isNotifyActive =
    notificationPermission === 'granted' && browserNotifyEnabled;

  return (
    <section
      id="members-directory"
      aria-label="所属部員一覧"
      className="bg-white border border-[#EFE3DD] rounded-3xl overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-[#F5ECE8] flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-rose-400" />
            <h2 className="font-cute text-base font-bold text-[#2B2523]">
              所属部員名簿
            </h2>
          </div>
          <p className="text-xs text-[#7C6F6B] mt-0.5 tabular-nums">
            登録メンバー {members.length}名
            {totalUnreadCount > 0 ? (
              <span className="font-semibold text-rose-600 ml-1.5">
                · 未読DM {totalUnreadCount}件
              </span>
            ) : (
              <span> · タップで個人DM</span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {notificationPermission !== 'unsupported' && (
            <button
              type="button"
              onClick={onToggleBrowserNotify}
              title={
                notificationPermission === 'denied'
                  ? 'ブラウザの設定から通知を許可してください'
                  : '新着DMのブラウザ通知を切り替え'
              }
              className={`min-h-[40px] px-3 py-1.5 rounded-2xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                isNotifyActive
                  ? 'bg-[#FFF5E6] border-[#F5DCB8] text-amber-800 hover:bg-[#FDEBD2]'
                  : 'bg-white border-[#EFE3DD] text-[#6E605C] hover:bg-[#FDF5F2]'
              }`}
            >
              {isNotifyActive ? (
                <>
                  <Bell className="h-3.5 w-3.5 text-amber-600" />
                  <span>通知ON</span>
                </>
              ) : (
                <>
                  <BellOff className="h-3.5 w-3.5 text-[#A39590]" />
                  <span>
                    {notificationPermission === 'denied'
                      ? '通知ブロック中'
                      : '通知OFF'}
                  </span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={openEditMe}
            className={`min-h-[40px] px-3 py-1.5 rounded-2xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              formMode === 'edit_me'
                ? 'bg-[#F8EFEA] border-[#DECBC3] text-[#2B2523]'
                : 'bg-white border-[#EFE3DD] text-[#5C514E] hover:bg-[#FDF5F2]'
            }`}
          >
            {myMemberProfile ? '紹介編集' : '自分登録'}
          </button>

          <button
            type="button"
            onClick={openAddMember}
            aria-label="部員を追加"
            className={`min-h-[40px] px-3 py-1.5 rounded-2xl text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              formMode === 'add_new'
                ? 'bg-[#F8EFEA] text-[#5C514E]'
                : 'bg-rose-500 text-white hover:bg-rose-600'
            }`}
          >
            {formMode === 'add_new' ? (
              <X className="h-4 w-4" />
            ) : (
              <>
                <UserPlus className="h-3.5 w-3.5" />
                <span>追加</span>
              </>
            )}
          </button>
        </div>
      </div>

      {formMode !== 'closed' && (
        <form
          onSubmit={handleSubmitProfile}
          className="p-5 bg-[#FFF9F7] border-b border-[#F5ECE8] space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-cute text-sm font-bold text-[#2B2523]">
              {formMode === 'edit_me'
                ? '自分の部員プロフィール'
                : '新しい部員を名簿に追加'}
            </span>
            <button
              type="button"
              onClick={() => setFormMode('closed')}
              aria-label="閉じる"
              className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-[#7C6F6B] hover:bg-[#F2E4DD] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="member-form-name"
                className="block text-xs font-medium text-[#5C514E]"
              >
                名前
              </label>
              <input
                id="member-form-name"
                type="text"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                disabled={formMode === 'edit_me'}
                placeholder="例：山本 栞"
                maxLength={30}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-[#E6D6CF] rounded-2xl text-[#2B2523] disabled:bg-[#F8EFEA] disabled:text-[#6E605C] focus:outline-none focus:ring-2 focus:ring-rose-400/25 focus:border-rose-400"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="member-form-role"
                className="block text-xs font-medium text-[#5C514E]"
              >
                役職・役割
              </label>
              <input
                id="member-form-role"
                type="text"
                value={formRole}
                onChange={(e) => setFormRole(e.target.value)}
                placeholder="例：部員 / 編集長 / 会計"
                maxLength={20}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-[#E6D6CF] rounded-2xl text-[#2B2523] focus:outline-none focus:ring-2 focus:ring-rose-400/25 focus:border-rose-400"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="member-form-bio"
              className="block text-xs font-medium text-[#5C514E]"
            >
              好きなジャンル・学年・ひとこと
            </label>
            <input
              id="member-form-bio"
              type="text"
              value={formBio}
              onChange={(e) => setFormBio(e.target.value)}
              placeholder="例：純文学・エッセイ / 2年"
              maxLength={60}
              className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-[#E6D6CF] rounded-2xl text-[#2B2523] focus:outline-none focus:ring-2 focus:ring-rose-400/25 focus:border-rose-400"
            />
          </div>

          {formError && (
            <p className="text-xs font-medium text-rose-600" role="alert">
              {formError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setFormMode('closed')}
              className="min-h-[42px] px-4 py-2 rounded-2xl text-xs font-medium text-[#7C6F6B] hover:text-[#2B2523] cursor-pointer"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={isSavingMember}
              className="min-h-[42px] px-5 py-2 rounded-2xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 cursor-pointer disabled:opacity-60"
            >
              {isSavingMember ? '保存中...' : '保存する'}
            </button>
          </div>
        </form>
      )}

      {/* Search Bar */}
      <div className="px-4 py-3 border-b border-[#F5ECE8] bg-[#FFFDFC]">
        <div className="relative">
          <Search className="h-4 w-4 text-[#A39590] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="部員を検索"
            placeholder="部員名・役職・ジャンルで検索..."
            className="w-full min-h-[42px] pl-10 pr-3.5 py-2 text-sm bg-[#FDF8F6] border border-[#EFE3DD] rounded-2xl text-[#2B2523] placeholder:text-[#A39590] focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-400/25 focus:border-rose-400"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="divide-y divide-[#F5ECE8]">
          {[1, 2, 3].map((idx) => (
            <div key={idx} className="p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-[#F5ECE8] animate-pulse shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-1/2 rounded-lg bg-[#F5ECE8] animate-pulse" />
                <div className="h-3 w-3/4 rounded-lg bg-[#F5ECE8] animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredMembers.length === 0 ? (
        <div className="p-8 text-center space-y-1.5">
          <p className="font-cute text-sm font-bold text-[#4A3F3D]">
            該当する部員が見つかりません
          </p>
          <p className="text-xs text-[#7C6F6B]">
            検索条件を変えるか、「追加」から登録できます。
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-[#F5ECE8] max-h-[460px] overflow-y-auto">
          {filteredMembers.map((member) => {
            const isMe = member.line_user_id === currentUser.userId;
            const hasKey =
              Boolean(keyHolder) &&
              member.line_user_id === keyHolder?.line_user_id;
            const isSelected = member.line_user_id === selectedMemberId;
            const latestMsg = latestMessageByMember[member.line_user_id];
            const unreadCount = unreadCountByPartner[member.line_user_id] || 0;

            return (
              <li key={member.line_user_id}>
                <button
                  type="button"
                  onClick={() => onSelectMember(member.line_user_id)}
                  className={`w-full text-left px-4 py-3.5 min-h-[68px] flex items-center gap-3 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-rose-500 ${
                    isSelected
                      ? 'bg-[#FFF2EF]'
                      : unreadCount > 0
                      ? 'bg-[#FFF6F4] hover:bg-[#FFF0EC]'
                      : 'bg-white hover:bg-[#FDF8F6]'
                  }`}
                >
                  <UserAvatar
                    name={member.display_name}
                    pictureUrl={member.picture_url}
                    seed={member.line_user_id}
                    size="md"
                  />

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-cute text-sm font-bold text-[#2B2523] truncate">
                        {member.display_name}
                      </span>
                      {isMe && (
                        <span className="text-xs font-semibold text-emerald-700">
                          (あなた)
                        </span>
                      )}
                      {hasKey && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                          <KeyRound className="h-3 w-3 shrink-0" />
                          <span>カギ所持</span>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-[#7C6F6B] truncate">
                      <span>{member.role || '部員'}</span>
                      {member.bio && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{member.bio}</span>
                        </>
                      )}
                    </div>

                    {latestMsg && !isMe && (
                      <p
                        className={`text-xs truncate flex items-center gap-1 pt-0.5 ${
                          unreadCount > 0
                            ? 'font-semibold text-[#2B2523]'
                            : 'text-[#5C514E]'
                        }`}
                      >
                        <MessageCircle
                          className={`h-3 w-3 shrink-0 ${
                            unreadCount > 0
                              ? 'text-rose-500'
                              : 'text-emerald-600'
                          }`}
                        />
                        <span className="truncate">
                          {latestMsg.sender_id === currentUser.userId
                            ? `自分: ${latestMsg.body}`
                            : latestMsg.body}
                        </span>
                      </p>
                    )}
                  </div>

                  {!isMe && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      {unreadCount > 0 && (
                        <span className="px-2 py-0.5 rounded-lg bg-rose-500 text-white text-[11px] font-bold tabular-nums whitespace-nowrap">
                          新着 {unreadCount}
                        </span>
                      )}
                      <ChevronRight
                        className={`h-4 w-4 shrink-0 ${
                          isSelected ? 'text-rose-500' : 'text-[#C2B5B0]'
                        }`}
                      />
                    </div>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
