import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Bell, CalendarPlus, ChevronRight, MapPin, Plus, X } from 'lucide-react';
import {
  formatEventDateParts,
  getDeadlineStatus,
  STATUS_STYLES,
} from '../lib/formatters';
import type {
  AttendanceRecord,
  ClubEvent,
  EventReminderPreference,
  UserIdentity,
} from '../types/club';

interface EventSidebarProps {
  events: ClubEvent[];
  selectedEventId: string | null;
  attendancesByEvent: Record<string, AttendanceRecord[]>;
  remindersByEvent: Record<string, EventReminderPreference>;
  currentUser: UserIdentity;
  isLoading: boolean;
  isCreating: boolean;
  onSelectEvent: (eventId: string) => void;
  onCreateEvent: (input: {
    title: string;
    event_date: string;
    location: string;
    response_deadline?: string | null;
  }) => Promise<boolean>;
}

function getDefaultDateTimeLocal(daysAhead = 3, hours = 18, minutes = 30): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  d.setHours(hours, minutes, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

type EventListTab = 'upcoming' | 'past';

export function EventSidebar({
  events,
  selectedEventId,
  attendancesByEvent,
  remindersByEvent,
  currentUser,
  isLoading,
  isCreating,
  onSelectEvent,
  onCreateEvent,
}: EventSidebarProps) {
  const [activeTab, setActiveTab] = useState<EventListTab>('upcoming');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [title, setTitle] = useState('');
  const [eventDate, setEventDate] = useState(() => getDefaultDateTimeLocal(3, 18, 30));
  const [location, setLocation] = useState('');
  const [responseDeadline, setResponseDeadline] = useState(() =>
    getDefaultDateTimeLocal(2, 23, 59)
  );
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const { upcomingEvents, pastEvents } = useMemo(() => {
    const upcoming: ClubEvent[] = [];
    const past: ClubEvent[] = [];

    for (const evt of events) {
      const ms = new Date(evt.event_date).getTime();
      if (!Number.isNaN(ms) && ms < nowMs) {
        past.push(evt);
      } else {
        upcoming.push(evt);
      }
    }

    upcoming.sort((a, b) => {
      const aMs = new Date(a.event_date).getTime();
      const bMs = new Date(b.event_date).getTime();
      if (Number.isNaN(aMs)) return 1;
      if (Number.isNaN(bMs)) return -1;
      return aMs - bMs;
    });

    past.sort((a, b) => {
      const aMs = new Date(a.event_date).getTime();
      const bMs = new Date(b.event_date).getTime();
      if (Number.isNaN(aMs)) return 1;
      if (Number.isNaN(bMs)) return -1;
      return bMs - aMs;
    });

    return { upcomingEvents: upcoming, pastEvents: past };
  }, [events, nowMs]);

  const displayedEvents =
    activeTab === 'upcoming' ? upcomingEvents : pastEvents;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !eventDate || !location.trim()) {
      setFormError('タイトル・開催日時・場所をすべて入力してください。');
      return;
    }

    setFormError(null);
    const ok = await onCreateEvent({
      title: title.trim(),
      event_date: eventDate,
      location: location.trim(),
      response_deadline: responseDeadline ? responseDeadline : null,
    });

    if (ok) {
      const createdMs = new Date(eventDate).getTime();
      const currentNow = Date.now();
      setNowMs(currentNow);
      setActiveTab(
        !Number.isNaN(createdMs) && createdMs < currentNow ? 'past' : 'upcoming'
      );
      setTitle('');
      setLocation('');
      setEventDate(getDefaultDateTimeLocal(3, 18, 30));
      setResponseDeadline(getDefaultDateTimeLocal(2, 23, 59));
      setShowCreateForm(false);
    }
  };

  return (
    <section
      id="events-list"
      aria-label="イベント一覧と新規作成"
      className="bg-white border border-[#EFE3DD] rounded-3xl overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-[#F5ECE8] flex items-center justify-between gap-3">
        <div>
          <h2 className="font-cute text-base font-bold text-[#2B2523]">
            イベント一覧
          </h2>
          <p className="text-xs text-[#7C6F6B] mt-0.5 tabular-nums">
            {activeTab === 'upcoming' ? '開催日が近い順' : '新しい順'} · 全
            {events.length}件
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateForm((prev) => !prev)}
          className={`min-h-[44px] px-4 py-2 rounded-2xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500 ${
            showCreateForm
              ? 'bg-[#F8EFEA] text-[#5C514E] hover:bg-[#F2E4DD]'
              : 'bg-rose-500 text-white hover:bg-rose-600 shadow-xs'
          }`}
        >
          {showCreateForm ? (
            <>
              <X className="h-4 w-4" />
              <span>閉じる</span>
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              <span>イベント追加</span>
            </>
          )}
        </button>
      </div>

      {showCreateForm && (
        <form
          onSubmit={handleSubmit}
          className="p-5 bg-[#FFF9F7] border-b border-[#F5ECE8] space-y-3.5"
        >
          <div className="flex items-center gap-2 text-sm font-bold font-cute text-[#2B2523]">
            <CalendarPlus className="h-4 w-4 text-rose-500" />
            <span>新しいイベントをつくる</span>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="new-event-title"
              className="block text-xs font-medium text-[#5C514E]"
            >
              イベント名
            </label>
            <input
              id="new-event-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例：新歓ライブ リハーサル"
              maxLength={80}
              className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-[#E6D6CF] rounded-2xl text-[#2B2523] placeholder:text-[#A39590] focus:outline-none focus:ring-2 focus:ring-rose-400/25 focus:border-rose-400"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="new-event-date"
                className="block text-xs font-medium text-[#5C514E]"
              >
                開催日時
              </label>
              <input
                id="new-event-date"
                type="datetime-local"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-[#E6D6CF] rounded-2xl text-[#2B2523] font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-rose-400/25 focus:border-rose-400"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="new-event-location"
                className="block text-xs font-medium text-[#5C514E]"
              >
                場所
              </label>
              <input
                id="new-event-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="例：学生会館 302号室"
                maxLength={80}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-[#E6D6CF] rounded-2xl text-[#2B2523] placeholder:text-[#A39590] focus:outline-none focus:ring-2 focus:ring-rose-400/25 focus:border-rose-400"
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label
                htmlFor="new-event-deadline"
                className="block text-xs font-medium text-[#5C514E]"
              >
                回答締切日時（任意）
              </label>
              {responseDeadline && (
                <button
                  type="button"
                  onClick={() => setResponseDeadline('')}
                  className="text-[11px] text-[#7C6F6B] hover:text-[#2B2523] underline cursor-pointer"
                >
                  締切なしにする
                </button>
              )}
            </div>
            <input
              id="new-event-deadline"
              type="datetime-local"
              value={responseDeadline}
              onChange={(e) => setResponseDeadline(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-[#E6D6CF] rounded-2xl text-[#2B2523] font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-rose-400/25 focus:border-rose-400"
            />
          </div>

          {formError && (
            <p className="text-xs font-medium text-rose-600" role="alert">
              {formError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setShowCreateForm(false);
                setFormError(null);
              }}
              className="min-h-[44px] px-4 py-2 text-xs font-medium text-[#7C6F6B] hover:text-[#2B2523] rounded-2xl cursor-pointer"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={isCreating}
              className="min-h-[44px] px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-2xl transition-colors cursor-pointer disabled:opacity-60"
            >
              {isCreating ? '追加中...' : 'イベントを登録'}
            </button>
          </div>
        </form>
      )}

      <div
        role="tablist"
        aria-label="今後の予定と過去の活動の切り替え"
        className="px-4 py-2.5 bg-[#FFFBF9] border-b border-[#F5ECE8] grid grid-cols-2 gap-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'upcoming'}
          onClick={() => setActiveTab('upcoming')}
          className={`min-h-[40px] px-3 py-2 rounded-2xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500 ${
            activeTab === 'upcoming'
              ? 'bg-white text-[#2B2523] border border-[#E6D6CF] shadow-xs'
              : 'text-[#6E605C] hover:text-[#2B2523] hover:bg-white/70 border border-transparent'
          }`}
        >
          今後の予定（{upcomingEvents.length}件）
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'past'}
          onClick={() => setActiveTab('past')}
          className={`min-h-[40px] px-3 py-2 rounded-2xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500 ${
            activeTab === 'past'
              ? 'bg-white text-[#2B2523] border border-[#E6D6CF] shadow-xs'
              : 'text-[#6E605C] hover:text-[#2B2523] hover:bg-white/70 border border-transparent'
          }`}
        >
          過去の活動（{pastEvents.length}件）
        </button>
      </div>

      {isLoading ? (
        <div className="divide-y divide-[#F5ECE8]">
          {[1, 2, 3].map((idx) => (
            <div key={idx} className="p-4 flex items-center gap-3.5">
              <div className="h-12 w-12 rounded-2xl bg-[#F5ECE8] animate-pulse shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-3/4 rounded-lg bg-[#F5ECE8] animate-pulse" />
                <div className="h-3 w-1/2 rounded-lg bg-[#F5ECE8] animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="p-8 text-center space-y-3">
          <p className="font-cute text-sm font-bold text-[#4A3F3D]">
            まだイベントが登録されていません
          </p>
          <p className="text-xs text-[#7C6F6B]">
            「イベント追加」ボタンから定例練習やミーティングを登録してください。
          </p>
          <button
            type="button"
            onClick={() => setShowCreateForm(true)}
            className="min-h-[44px] px-5 py-2 text-xs font-semibold text-white bg-rose-500 hover:bg-rose-600 rounded-2xl transition-colors cursor-pointer"
          >
            最初のイベントを作成
          </button>
        </div>
      ) : displayedEvents.length === 0 ? (
        <div className="p-8 text-center space-y-3">
          <p className="font-cute text-sm font-bold text-[#4A3F3D]">
            {activeTab === 'upcoming'
              ? '今後の予定はまだありません'
              : '過去の活動はまだありません'}
          </p>
          <p className="text-xs text-[#7C6F6B]">
            {activeTab === 'upcoming'
              ? pastEvents.length > 0
                ? '「イベント追加」から新しい予定を登録するか、「過去の活動」タブで以前の記録を確認できます。'
                : '「イベント追加」ボタンから新しい予定を登録できます。'
              : '開催日時を過ぎたイベントは自動的にこちらへ移動します。'}
          </p>
          {activeTab === 'upcoming' && (
            <button
              type="button"
              onClick={() => setShowCreateForm(true)}
              className="min-h-[44px] px-5 py-2 text-xs font-semibold text-white bg-rose-500 hover:bg-rose-600 rounded-2xl transition-colors cursor-pointer"
            >
              新しい予定を追加
            </button>
          )}
        </div>
      ) : (
        <ul className="divide-y divide-[#F5ECE8]">
          {displayedEvents.map((event) => {
            const parts = formatEventDateParts(event.event_date);
            const deadline = getDeadlineStatus(event.response_deadline);
            const responses = attendancesByEvent[event.id] || [];
            const myResponse = responses.find(
              (r) => r.line_user_id === currentUser.userId
            );
            const hasReminder = Boolean(remindersByEvent[event.id]);
            const isSelected = event.id === selectedEventId;
            const isPastTab = activeTab === 'past';

            return (
              <li key={event.id}>
                <button
                  type="button"
                  onClick={() => onSelectEvent(event.id)}
                  className={`w-full text-left px-4 py-3.5 min-h-[76px] flex items-center gap-3.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-rose-500 ${
                    isSelected
                      ? 'bg-[#FFF2EF]'
                      : 'bg-white hover:bg-[#FDF8F6]'
                  }`}
                >
                  {/* Cute Mini Desk-Calendar Tile */}
                  <div
                    className={`w-12 h-13 rounded-2xl border overflow-hidden flex flex-col shrink-0 tabular-nums transition-colors ${
                      isSelected
                        ? 'border-rose-300 bg-white shadow-xs'
                        : isPastTab || parts.isPast
                        ? 'border-[#EFE3DD] bg-[#FAF6F4] opacity-80'
                        : 'border-[#EFE3DD] bg-white'
                    }`}
                  >
                    <span
                      className={`text-[10px] font-bold leading-none py-1 text-center ${
                        isSelected
                          ? 'bg-rose-500 text-white'
                          : 'bg-[#FBEAE5] text-rose-800'
                      }`}
                    >
                      {parts.monthLabel}
                    </span>
                    <span className="flex-1 flex items-center justify-center font-cute text-base font-bold text-[#2B2523]">
                      {parts.dayNumber}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <h3
                        className={`font-cute text-sm font-bold truncate ${
                          isSelected ? 'text-rose-950' : 'text-[#2B2523]'
                        }`}
                      >
                        {event.title}
                      </h3>
                      {hasReminder && (
                        <Bell
                          aria-label="リマインド予約済み"
                          className="h-3.5 w-3.5 text-amber-500 shrink-0"
                        />
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#7C6F6B]">
                      <span className="font-mono tabular-nums text-[#5C514E]">
                        {parts.weekday} {parts.timeText}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 truncate max-w-[150px]">
                        <MapPin className="h-3 w-3 shrink-0 text-[#A39590]" />
                        <span className="truncate">{event.location}</span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        回答 {responses.length}名
                      </span>
                      {deadline.hasDeadline && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`tabular-nums font-medium ${
                              deadline.isExpired
                                ? 'text-rose-600'
                                : deadline.isSoon
                                ? 'text-amber-700'
                                : 'text-[#7C6F6B]'
                            }`}
                          >
                            {deadline.isExpired
                              ? '締切済み'
                              : `締切 ${deadline.formatted}`}
                          </span>
                        </>
                      )}
                      {myResponse && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
                              STATUS_STYLES[myResponse.status].text
                            }`}
                          >
                            自分: {myResponse.status}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <ChevronRight
                    className={`h-4 w-4 shrink-0 transition-transform ${
                      isSelected
                        ? 'text-rose-500 translate-x-0.5'
                        : 'text-[#C2B5B0]'
                    }`}
                  />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
