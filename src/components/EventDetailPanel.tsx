import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Hourglass,
  KeyRound,
  Loader2,
  LogOut,
  MapPin,
  MessageSquareText,
  Pencil,
  Send,
  Trash2,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  formatEventDateParts,
  formatUpdatedTimestamp,
  getDeadlineStatus,
  STATUS_STYLES,
  toDateTimeLocalValue,
} from '../lib/formatters';
import {
  buildUnansweredNudgeMessage,
  getLineShareHref,
} from '../lib/reminders';
import {
  ATTENDANCE_STATUSES,
  type AttendanceRecord,
  type AttendanceStatus,
  type ClubEvent,
  type ClubMember,
  type EventReminderPreference,
  type KeyHolder,
  type ReminderLeadTime,
  type UserIdentity,
} from '../types/club';
import { ReminderPanel } from './ReminderPanel';
import { UserAvatar } from './UserAvatar';

interface EventDetailPanelProps {
  event: ClubEvent | null;
  attendances: AttendanceRecord[];
  clubMembers: ClubMember[];
  keyHolder: KeyHolder | null;
  currentUser: UserIdentity;
  savedReminder: EventReminderPreference | null;
  isSubmitting: boolean;
  isUpdatingEvent: boolean;
  isDeletingEvent: boolean;
  onBackToList?: () => void;
  onSubmitAttendance: (input: {
    event_id: string;
    status: AttendanceStatus;
    note: string;
  }) => Promise<boolean>;
  onUpdateEvent: (
    eventId: string,
    input: {
      title: string;
      event_date: string;
      location: string;
      response_deadline?: string | null;
    }
  ) => Promise<boolean>;
  onDeleteEvent: (eventId: string) => Promise<boolean>;
  onSetReminder: (
    eventId: string,
    leadTime: ReminderLeadTime | null
  ) => void;
}

const STATUS_ICONS: Record<AttendanceStatus, typeof CheckCircle2> = {
  出席: CheckCircle2,
  遅刻: Clock,
  早退: LogOut,
  欠席: XCircle,
};

export function EventDetailPanel({
  event,
  attendances,
  clubMembers,
  keyHolder,
  currentUser,
  savedReminder,
  isSubmitting,
  isUpdatingEvent,
  isDeletingEvent,
  onBackToList,
  onSubmitAttendance,
  onUpdateEvent,
  onDeleteEvent,
  onSetReminder,
}: EventDetailPanelProps) {
  const myExisting = useMemo(
    () => attendances.find((a) => a.line_user_id === currentUser.userId) || null,
    [attendances, currentUser.userId]
  );

  const [selectedStatus, setSelectedStatus] = useState<AttendanceStatus>('出席');
  const [note, setNote] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | AttendanceStatus>('all');
  const [justSaved, setJustSaved] = useState(false);
  const [copiedNudge, setCopiedNudge] = useState(false);

  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editDeadline, setEditDeadline] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showReminderPanel, setShowReminderPanel] = useState(false);

  useEffect(() => {
    if (myExisting) {
      setSelectedStatus(myExisting.status);
      setNote(myExisting.note);
    } else {
      setSelectedStatus('出席');
      setNote('');
    }
    setJustSaved(false);
  }, [event?.id, currentUser.userId, myExisting?.status, myExisting?.note]);

  useEffect(() => {
    setIsEditing(false);
    setConfirmDelete(false);
    setEditError(null);
    if (event) {
      setEditTitle(event.title);
      setEditDate(toDateTimeLocalValue(event.event_date));
      setEditLocation(event.location);
      setEditDeadline(toDateTimeLocalValue(event.response_deadline));
    }
  }, [event?.id, event?.title, event?.event_date, event?.location, event?.response_deadline]);

  const counts = useMemo(() => {
    const map: Record<AttendanceStatus, number> = {
      出席: 0,
      遅刻: 0,
      早退: 0,
      欠席: 0,
    };
    for (const item of attendances) {
      map[item.status] = (map[item.status] || 0) + 1;
    }
    return map;
  }, [attendances]);

  useEffect(() => {
    setCopiedNudge(false);
  }, [event?.id, attendances.length, clubMembers.length]);

  const unansweredMembers = useMemo(() => {
    const answeredIds = new Set(attendances.map((a) => a.line_user_id));
    return clubMembers
      .filter((member) => !answeredIds.has(member.line_user_id))
      .sort((a, b) => a.display_name.localeCompare(b.display_name, 'ja'));
  }, [clubMembers, attendances]);

  const nudgeMessage = useMemo(() => {
    if (!event || unansweredMembers.length === 0) return '';
    return buildUnansweredNudgeMessage({ event, unansweredMembers });
  }, [event, unansweredMembers]);

  const filteredAttendances = useMemo(() => {
    const base =
      statusFilter === 'all'
        ? attendances
        : attendances.filter((a) => a.status === statusFilter);

    return [...base].sort((a, b) => {
      if (a.line_user_id === currentUser.userId) return -1;
      if (b.line_user_id === currentUser.userId) return 1;
      const aIsKey = a.line_user_id === keyHolder?.line_user_id;
      const bIsKey = b.line_user_id === keyHolder?.line_user_id;
      if (aIsKey && !bIsKey) return -1;
      if (!aIsKey && bIsKey) return 1;
      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    });
  }, [attendances, statusFilter, currentUser.userId, keyHolder?.line_user_id]);

  if (!event) {
    return (
      <section
        id="attendance-section"
        className="bg-white border border-[#EFE3DD] rounded-3xl p-10 text-center space-y-2"
      >
        <Calendar className="h-8 w-8 text-[#D6C6BF] mx-auto" />
        <h2 className="font-cute text-base font-bold text-[#4A3F3D]">
          イベントを選択してください
        </h2>
        <p className="text-sm text-[#7C6F6B]">
          左の一覧からイベントを選ぶと、出欠回答とメンバー全員の回答状況を確認できます。
        </p>
      </section>
    );
  }

  const dateParts = formatEventDateParts(event.event_date);
  const deadline = getDeadlineStatus(event.response_deadline);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await onSubmitAttendance({
      event_id: event.id,
      status: selectedStatus,
      note,
    });
    if (ok) {
      setJustSaved(true);
      window.setTimeout(() => setJustSaved(false), 2600);
    }
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editTitle.trim() || !editDate || !editLocation.trim()) {
      setEditError('イベント名・開催日時・場所は必須です。');
      return;
    }
    setEditError(null);
    const ok = await onUpdateEvent(event.id, {
      title: editTitle.trim(),
      event_date: editDate,
      location: editLocation.trim(),
      response_deadline: editDeadline ? editDeadline : null,
    });
    if (ok) {
      setIsEditing(false);
    }
  };

  const handleConfirmDelete = async () => {
    await onDeleteEvent(event.id);
    setConfirmDelete(false);
  };

  const handleCopyNudge = async () => {
    if (!nudgeMessage) return;
    try {
      await navigator.clipboard.writeText(nudgeMessage);
      setCopiedNudge(true);
      window.setTimeout(() => setCopiedNudge(false), 2600);
    } catch {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = nudgeMessage;
        textarea.setAttribute('readonly', '');
        textarea.className = 'sr-only';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        setCopiedNudge(true);
        window.setTimeout(() => setCopiedNudge(false), 2600);
      } catch {
        // ignore clipboard failure
      }
    }
  };

  return (
    <section
      id="attendance-section"
      aria-label="イベント詳細と出欠確認"
      className="bg-white border border-[#EFE3DD] rounded-3xl overflow-hidden"
    >
      {/* Event Header + Edit/Delete/Reminder Controls */}
      <div className="px-5 py-5 sm:px-6 border-b border-[#F5ECE8] space-y-3.5 bg-gradient-to-r from-white to-[#FFF9F7]">
        {onBackToList && (
          <button
            type="button"
            onClick={onBackToList}
            className="lg:hidden min-h-[44px] -ml-2 px-2 inline-flex items-center gap-1.5 text-sm font-medium text-[#6E605C] hover:text-[#2B2523] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>イベント一覧へ戻る</span>
          </button>
        )}

        {isEditing ? (
          <form onSubmit={handleSaveEdit} className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-cute text-base font-bold text-[#2B2523]">
                イベント内容を編集
              </h2>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                aria-label="編集をキャンセル"
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#7C6F6B] hover:bg-[#F8EFEA] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="edit-event-title"
                className="block text-xs font-medium text-[#5C514E]"
              >
                イベント名
              </label>
              <input
                id="edit-event-title"
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                maxLength={80}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-[#E6D6CF] rounded-2xl text-[#2B2523] focus:outline-none focus:ring-2 focus:ring-rose-400/25 focus:border-rose-400"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="edit-event-date"
                  className="block text-xs font-medium text-[#5C514E]"
                >
                  開催日時
                </label>
                <input
                  id="edit-event-date"
                  type="datetime-local"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-[#E6D6CF] rounded-2xl text-[#2B2523] font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-rose-400/25 focus:border-rose-400"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="edit-event-location"
                  className="block text-xs font-medium text-[#5C514E]"
                >
                  場所
                </label>
                <input
                  id="edit-event-location"
                  type="text"
                  value={editLocation}
                  onChange={(e) => setEditLocation(e.target.value)}
                  maxLength={80}
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-[#E6D6CF] rounded-2xl text-[#2B2523] focus:outline-none focus:ring-2 focus:ring-rose-400/25 focus:border-rose-400"
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="edit-event-deadline"
                  className="block text-xs font-medium text-[#5C514E]"
                >
                  回答締切日時（任意）
                </label>
                {editDeadline && (
                  <button
                    type="button"
                    onClick={() => setEditDeadline('')}
                    className="text-[11px] text-[#7C6F6B] hover:text-[#2B2523] underline cursor-pointer"
                  >
                    締切なしにする
                  </button>
                )}
              </div>
              <input
                id="edit-event-deadline"
                type="datetime-local"
                value={editDeadline}
                onChange={(e) => setEditDeadline(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-[#E6D6CF] rounded-2xl text-[#2B2523] font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-rose-400/25 focus:border-rose-400"
              />
            </div>

            {editError && (
              <p className="text-xs font-medium text-rose-600" role="alert">
                {editError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="min-h-[44px] px-4 py-2 rounded-2xl text-xs font-medium text-[#7C6F6B] hover:text-[#2B2523] cursor-pointer"
              >
                キャンセル
              </button>
              <button
                type="submit"
                disabled={isUpdatingEvent}
                className="min-h-[44px] px-5 py-2 rounded-2xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 cursor-pointer disabled:opacity-60"
              >
                {isUpdatingEvent ? '保存中...' : '変更を保存'}
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div className="space-y-2 min-w-0">
              <h2 className="font-cute text-xl sm:text-2xl font-bold text-[#2B2523] tracking-tight [text-wrap:balance]">
                {event.title}
              </h2>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-[#6E605C]">
                <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[#4A3F3D]">
                  <Calendar className="h-4 w-4 text-rose-400 shrink-0" />
                  <span>{dateParts.fullText}</span>
                </span>
                <span aria-hidden="true" className="text-[#D6C6BF]">
                  ·
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-rose-400 shrink-0" />
                  <span>{event.location}</span>
                </span>
                {deadline.hasDeadline && (
                  <>
                    <span aria-hidden="true" className="text-[#D6C6BF]">
                      ·
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 font-mono tabular-nums text-xs font-semibold ${
                        deadline.isExpired
                          ? 'text-rose-700'
                          : deadline.isSoon
                          ? 'text-amber-700'
                          : 'text-[#5C514E]'
                      }`}
                    >
                      <Hourglass className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        回答締切 {deadline.formatted}
                        {deadline.isExpired ? '（締切済み）' : ''}
                      </span>
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowReminderPanel((prev) => !prev)}
                aria-expanded={showReminderPanel}
                className={`min-h-[42px] px-3.5 py-2 rounded-2xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  showReminderPanel || savedReminder
                    ? 'bg-[#FFF5E6] border-[#F5DCB8] text-amber-800 hover:bg-[#FDEBD2]'
                    : 'bg-white border-[#EFE3DD] text-[#5C514E] hover:bg-[#FDF5F2]'
                }`}
              >
                <Bell className="h-3.5 w-3.5" />
                <span>{savedReminder ? 'リマインド予約中' : 'リマインド'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setConfirmDelete(false);
                  setIsEditing(true);
                }}
                className="min-h-[42px] px-3.5 py-2 rounded-2xl border border-[#EFE3DD] bg-white hover:bg-[#FDF5F2] text-xs font-semibold text-[#5C514E] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>編集</span>
              </button>

              <button
                type="button"
                onClick={() => setConfirmDelete((prev) => !prev)}
                className="min-h-[42px] px-3.5 py-2 rounded-2xl border border-[#EFE3DD] bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-xs font-semibold text-[#6E605C] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>削除</span>
              </button>
            </div>
          </div>
        )}

        {/* Inline Delete Confirmation */}
        {confirmDelete && !isEditing && (
          <div
            role="alert"
            className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
          >
            <p className="text-xs font-medium text-rose-900">
              「{event.title}」と紐づく出欠回答をすべて削除しますか？
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white border border-rose-200 text-xs font-medium text-[#5C514E] hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeletingEvent}
                className="min-h-[38px] px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-semibold text-white cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                {isDeletingEvent ? '削除中...' : '削除する'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Expandable Reminder Panel */}
      {showReminderPanel && (
        <ReminderPanel
          event={event}
          attendances={attendances}
          keyHolder={keyHolder}
          savedReminder={savedReminder}
          onSetReminder={onSetReminder}
        />
      )}

      {/* Attendance Response Form */}
      <form
        onSubmit={handleSubmit}
        className="px-5 py-5 sm:px-6 border-b border-[#F5ECE8] bg-[#FFFBF9] space-y-4"
      >
        {deadline.isExpired && (
          <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-2xl bg-rose-50/90 border border-rose-200 text-xs text-rose-900">
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
            <span>
              回答締切（<strong className="font-mono tabular-nums">{deadline.formatted}</strong>）を過ぎています。急な変更の場合は備考に理由を添えて送信してください。
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <UserAvatar
              name={currentUser.displayName}
              pictureUrl={currentUser.pictureUrl}
              seed={currentUser.userId}
              size="sm"
            />
            <div className="text-sm">
              <span className="font-bold text-[#2B2523]">
                {currentUser.displayName}
              </span>
              <span className="text-[#7C6F6B] ml-1.5">として回答</span>
            </div>
          </div>

          {myExisting && (
            <span className="text-xs font-medium text-[#7C6F6B] tabular-nums">
              前回の回答: {myExisting.status} ({formatUpdatedTimestamp(myExisting.updated_at)})
            </span>
          )}
        </div>

        <fieldset className="space-y-2">
          <legend className="text-xs font-medium text-[#6E605C]">
            出欠をえらぶ
          </legend>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {ATTENDANCE_STATUSES.map((status) => {
              const Icon = STATUS_ICONS[status];
              const style = STATUS_STYLES[status];
              const active = selectedStatus === status;

              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setSelectedStatus(status)}
                  aria-pressed={active}
                  className={`min-h-[64px] px-3 py-2.5 rounded-2xl border text-left flex items-center gap-2.5 transition-all duration-150 cursor-pointer active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
                    active
                      ? `${style.activeBg} ${style.activeBorder} ${style.activeText} shadow-xs`
                      : `bg-white border-[#EFE3DD] text-[#2B2523] hover:border-[#DECBC3] hover:bg-[#FDF8F6]`
                  }`}
                >
                  <span
                    className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${
                      active ? 'bg-white/20 text-white' : style.iconBg
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-cute text-sm font-bold leading-tight whitespace-nowrap">
                      {status}
                    </span>
                    <span
                      className={`block text-[10px] leading-tight mt-0.5 truncate ${
                        active ? 'text-white/90' : 'text-[#8C7E79]'
                      }`}
                    >
                      {style.shortDesc}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="space-y-1.5">
          <label
            htmlFor="attendance-note"
            className="flex items-center gap-1.5 text-xs font-medium text-[#6E605C]"
          >
            <MessageSquareText className="h-3.5 w-3.5 text-[#A39590]" />
            <span>ひとこと備考（任意）</span>
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              id="attendance-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={140}
              placeholder="例：19時頃に途中合流します／お菓子持っていきます"
              className="flex-1 min-h-[48px] px-4 py-2.5 text-sm bg-white border border-[#E6D6CF] rounded-2xl text-[#2B2523] placeholder:text-[#A39590] focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-[48px] px-6 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : justSaved ? (
                <Check className="h-4 w-4" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span>
                {justSaved
                  ? '保存しました'
                  : deadline.isExpired
                  ? '締切後に送信する'
                  : myExisting
                  ? '回答を更新する'
                  : '出欠を送信'}
              </span>
            </button>
          </div>
        </div>
      </form>

      {/* Member Attendance List */}
      <div id="member-list" className="px-5 py-5 sm:px-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-rose-400" />
            <h3 className="font-cute text-base font-bold text-[#2B2523]">
              みんなの回答リスト
            </h3>
            <span className="text-xs font-medium text-[#7C6F6B] tabular-nums">
              全{attendances.length}名
            </span>
          </div>

          {/* Interactive Filter Controls */}
          <div
            role="tablist"
            aria-label="ステータスで絞り込み"
            className="flex flex-wrap items-center gap-1 p-1 bg-[#F8EFEA] rounded-2xl"
          >
            <button
              type="button"
              role="tab"
              aria-selected={statusFilter === 'all'}
              onClick={() => setStatusFilter('all')}
              className={`min-h-[36px] px-2.5 py-1 text-xs font-medium rounded-xl transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                statusFilter === 'all'
                  ? 'bg-white text-[#2B2523] shadow-xs'
                  : 'text-[#6E605C] hover:text-[#2B2523]'
              }`}
            >
              すべて {attendances.length}
            </button>
            {ATTENDANCE_STATUSES.map((status) => (
              <button
                key={status}
                type="button"
                role="tab"
                aria-selected={statusFilter === status}
                onClick={() => setStatusFilter(status)}
                className={`min-h-[36px] px-2.5 py-1 text-xs font-medium rounded-xl transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                  statusFilter === status
                    ? 'bg-white text-[#2B2523] shadow-xs'
                    : 'text-[#6E605C] hover:text-[#2B2523]'
                }`}
              >
                {status} {counts[status]}
              </button>
            ))}
          </div>
        </div>

        {filteredAttendances.length === 0 ? (
          <div className="py-10 text-center border border-dashed border-[#E6D6CF] rounded-2xl bg-[#FFFBF9]">
            <p className="font-cute text-sm font-bold text-[#4A3F3D]">
              {statusFilter === 'all'
                ? 'まだ誰も回答していません'
                : `「${statusFilter}」のメンバーはいません`}
            </p>
            <p className="text-xs text-[#7C6F6B] mt-1">
              上のフォームから最初の出欠を送信できます。
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#F5ECE8] border border-[#EFE3DD] rounded-2xl overflow-hidden">
            {filteredAttendances.map((record) => {
              const style = STATUS_STYLES[record.status];
              const StatusIcon = STATUS_ICONS[record.status];
              const isMe = record.line_user_id === currentUser.userId;
              const hasKey =
                Boolean(keyHolder) &&
                record.line_user_id === keyHolder?.line_user_id;

              return (
                <li
                  key={`${record.event_id}-${record.line_user_id}`}
                  className={`px-4 py-3.5 flex items-start sm:items-center justify-between gap-3 ${
                    isMe ? 'bg-[#F3FBF7]' : 'bg-white'
                  }`}
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                    <UserAvatar
                      name={record.user_name}
                      pictureUrl={record.picture_url}
                      seed={record.line_user_id}
                      size="md"
                    />

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-cute text-sm font-bold text-[#2B2523] truncate">
                          {record.user_name}
                        </span>
                        {isMe && (
                          <span className="text-xs font-semibold text-emerald-700">
                            (あなた)
                          </span>
                        )}
                        {hasKey && (
                          <span
                            title="現在のカギ所持者"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-[#FFF5E6] px-2 py-0.5 rounded-lg border border-[#F5DCB8]"
                          >
                            <KeyRound className="h-3 w-3 shrink-0" />
                            <span>カギ所持</span>
                          </span>
                        )}
                      </div>

                      {record.note ? (
                        <p className="text-sm text-[#5C514E] break-words">
                          {record.note}
                        </p>
                      ) : (
                        <p className="text-xs text-[#A39590]">
                          備考なし ·{' '}
                          <span className="font-mono tabular-nums">
                            {formatUpdatedTimestamp(record.updated_at)}
                          </span>
                        </p>
                      )}

                      {record.note && (
                        <p className="text-[11px] font-mono tabular-nums text-[#A39590]">
                          更新 {formatUpdatedTimestamp(record.updated_at)}
                        </p>
                      )}
                    </div>
                  </div>

                  <div
                    className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap ${style.bg} ${style.border} ${style.text}`}
                  >
                    <StatusIcon className="h-3.5 w-3.5 shrink-0" />
                    <span>{record.status}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Unanswered Members & LINE Nudge Copy */}
      <div
        id="unanswered-members"
        className="px-5 py-5 sm:px-6 border-t border-[#F5ECE8] bg-[#FFFDFB] space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-amber-600 shrink-0" />
            <h3 className="font-cute text-base font-bold text-[#2B2523]">
              未回答メンバー
            </h3>
            <span className="text-xs font-semibold text-amber-700 tabular-nums">
              未回答（{unansweredMembers.length}名）
            </span>
          </div>
          <span className="text-xs text-[#7C6F6B] tabular-nums">
            登録メンバー {clubMembers.length}名中
          </span>
        </div>

        {clubMembers.length === 0 ? (
          <div className="py-5 px-4 text-center border border-dashed border-[#E6D6CF] rounded-2xl bg-white">
            <p className="text-xs text-[#7C6F6B]">
              メンバー名簿に登録されている部員がまだいません。
            </p>
          </div>
        ) : unansweredMembers.length === 0 ? (
          <div className="py-5 px-4 text-center border border-emerald-200/80 rounded-2xl bg-[#F3FBF7]">
            <p className="font-cute text-sm font-bold text-emerald-900">
              登録メンバーは全員回答済みです！
            </p>
            <p className="text-xs text-emerald-700 mt-0.5">
              出欠確認が完了しています。
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {unansweredMembers.map((member) => {
                const isMe = member.line_user_id === currentUser.userId;
                return (
                  <li
                    key={member.line_user_id}
                    className={`px-3.5 py-2.5 rounded-2xl border flex items-center gap-2.5 ${
                      isMe
                        ? 'bg-[#FFF5F3] border-rose-200'
                        : 'bg-white border-[#EFE3DD]'
                    }`}
                  >
                    <UserAvatar
                      name={member.display_name}
                      pictureUrl={member.picture_url}
                      seed={member.line_user_id}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-cute text-sm font-bold text-[#2B2523] truncate">
                          {member.display_name}
                        </span>
                        {isMe && (
                          <span className="text-[11px] font-semibold text-rose-600 shrink-0">
                            (あなた)
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#8C7E79] truncate">
                        {member.role || '部員'}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="p-4 rounded-2xl bg-[#FFF9F7] border border-[#EFE3DD] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div>
                  <p className="font-cute text-xs font-bold text-[#2B2523]">
                    LINE用 催促メッセージ
                  </p>
                  <p className="text-[11px] text-[#7C6F6B] mt-0.5">
                    未回答メンバーの名前入りメッセージをコピーしてLINEグループに貼り付けられます。
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyNudge}
                    className={`min-h-[42px] px-4 py-2 rounded-2xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      copiedNudge
                        ? 'bg-emerald-600 text-white'
                        : 'bg-rose-500 hover:bg-rose-600 text-white shadow-xs'
                    }`}
                  >
                    {copiedNudge ? (
                      <>
                        <Check className="h-3.5 w-3.5 shrink-0" />
                        <span>コピーしました！</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 shrink-0" />
                        <span>LINE催促メッセージをコピー</span>
                      </>
                    )}
                  </button>

                  <a
                    href={getLineShareHref(nudgeMessage)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] px-3.5 py-2 rounded-2xl border border-[#E6D6CF] bg-white hover:bg-[#FDF5F2] text-xs font-semibold text-[#5C514E] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    <span>LINEで送る</span>
                  </a>
                </div>
              </div>

              <pre className="p-3 rounded-xl bg-white border border-[#EFE3DD] text-xs text-[#4A3F3D] font-sans whitespace-pre-wrap break-words leading-relaxed">
                {nudgeMessage}
              </pre>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
