import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  CalendarPlus,
  Check,
  Copy,
  ExternalLink,
  Send,
} from 'lucide-react';
import { formatUpdatedTimestamp } from '../lib/formatters';
import {
  buildLineReminderMessage,
  computeReminderTimestamp,
  downloadEventIcs,
  getLineShareHref,
  sendLiffChatReminder,
} from '../lib/reminders';
import type {
  AttendanceRecord,
  ClubEvent,
  EventReminderPreference,
  KeyHolder,
  ReminderLeadTime,
} from '../types/club';

interface ReminderPanelProps {
  event: ClubEvent;
  attendances: AttendanceRecord[];
  keyHolder: KeyHolder | null;
  savedReminder: EventReminderPreference | null;
  onSetReminder: (
    eventId: string,
    leadTime: ReminderLeadTime | null
  ) => void;
}

const LEAD_TIME_OPTIONS: Array<{ value: ReminderLeadTime; label: string }> = [
  { value: 'evening_before', label: '前日 20:00' },
  { value: 'morning_of', label: '当日 09:00' },
  { value: '1h_before', label: '開始 1時間前' },
];

export function ReminderPanel({
  event,
  attendances,
  keyHolder,
  savedReminder,
  onSetReminder,
}: ReminderPanelProps) {
  const defaultMessage = useMemo(
    () =>
      buildLineReminderMessage({
        event,
        attendances,
        keyHolder,
      }),
    [event, attendances, keyHolder]
  );

  const [customMessage, setCustomMessage] = useState(defaultMessage);
  const [copied, setCopied] = useState(false);
  const [liffFeedback, setLiffFeedback] = useState<string | null>(null);
  const [isSendingLiff, setIsSendingLiff] = useState(false);

  useEffect(() => {
    setCustomMessage(defaultMessage);
    setCopied(false);
    setLiffFeedback(null);
  }, [defaultMessage]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(customMessage);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setLiffFeedback('コピーに失敗しました。テキストを選択してコピーしてください。');
    }
  };

  const handleSendLiff = async () => {
    setIsSendingLiff(true);
    setLiffFeedback(null);
    const res = await sendLiffChatReminder(customMessage);
    setIsSendingLiff(false);
    if (res.sent) {
      setLiffFeedback('LINEトークにリマインドを送信しました！');
    } else {
      setLiffFeedback(
        res.reason || 'LINEトーク送信が利用できない環境です。「LINEで送る」をお試しください。'
      );
    }
  };

  const handleEnableBrowserReminder = async (leadTime: ReminderLeadTime) => {
    if (
      typeof Notification !== 'undefined' &&
      Notification.permission === 'default'
    ) {
      try {
        await Notification.requestPermission();
      } catch {
        // ignore permission prompt error
      }
    }
    onSetReminder(event.id, leadTime);
  };

  const previewRemindAt = savedReminder
    ? formatUpdatedTimestamp(savedReminder.remindAt)
    : null;

  return (
    <div className="px-5 py-5 sm:px-6 border-b border-[#F5ECE8] bg-[#FFFDFC] space-y-5">
      {/* LINE Reminder Message Section */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-cute text-sm font-bold text-[#2B2523]">
              LINEグループ向けリマインド作成
            </h3>
            <p className="text-xs text-[#7C6F6B] mt-0.5">
              締切や回答状況入りの文面をそのままトークへ送れます
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCustomMessage(defaultMessage)}
            className="min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-medium text-[#6E605C] hover:bg-[#F8EFEA] cursor-pointer whitespace-nowrap"
          >
            最新集計でリセット
          </button>
        </div>

        <textarea
          aria-label="リマインドメッセージ本文"
          rows={5}
          value={customMessage}
          onChange={(e) => setCustomMessage(e.target.value)}
          className="w-full p-3.5 text-xs sm:text-sm bg-[#FDF8F6] border border-[#E6D6CF] rounded-2xl text-[#2B2523] leading-relaxed focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[44px] px-4 py-2 rounded-2xl border border-[#EFE3DD] bg-white hover:bg-[#FDF5F2] text-xs font-semibold text-[#2B2523] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-600" />
                <span>コピーしました</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 text-[#7C6F6B]" />
                <span>文面をコピー</span>
              </>
            )}
          </button>

          <a
            href={getLineShareHref(customMessage)}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-4 py-2 rounded-2xl bg-[#06C755] hover:bg-[#05b34c] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <ExternalLink className="h-4 w-4" />
            <span>LINEで送る</span>
          </a>

          <button
            type="button"
            onClick={handleSendLiff}
            disabled={isSendingLiff}
            className="min-h-[44px] px-4 py-2 rounded-2xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            <span>{isSendingLiff ? '送信中...' : 'LIFFトークへ直接送信'}</span>
          </button>
        </div>

        {liffFeedback && (
          <p className="text-xs font-medium text-[#5C514E] bg-[#FFF5F3] border border-[#EFE3DD] rounded-xl px-3 py-2">
            {liffFeedback}
          </p>
        )}
      </div>

      {/* Personal Notification & Calendar Reminder Section */}
      <div className="pt-4 border-t border-[#F5ECE8] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-xs font-bold font-cute text-[#2B2523]">
            <Bell className="h-3.5 w-3.5 text-amber-600" />
            <span>自分用の開催前リマインド通知</span>
          </div>
          <p className="text-xs text-[#7C6F6B] tabular-nums">
            {savedReminder
              ? `通知予約中: ${previewRemindAt}（画面を開いている間に通知＆カレンダー登録も可能）`
              : 'タイミングを選ぶと通知予約またはカレンダー登録ができます'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {LEAD_TIME_OPTIONS.map((opt) => {
            const active = savedReminder?.leadTime === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() =>
                  handleEnableBrowserReminder(opt.value)
                }
                title={`予定通知時刻: ${formatUpdatedTimestamp(
                  computeReminderTimestamp(event.event_date, opt.value)
                )}`}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-amber-500 text-white border-amber-500'
                    : 'bg-white text-[#5C514E] border-[#EFE3DD] hover:bg-[#FFF8EE]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}

          {savedReminder && (
            <button
              type="button"
              onClick={() => onSetReminder(event.id, null)}
              aria-label="通知予約を解除"
              className="min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-medium border border-[#EFE3DD] bg-white text-[#7C6F6B] hover:text-rose-600 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <BellOff className="h-3.5 w-3.5" />
              <span>解除</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => downloadEventIcs(event)}
            className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border border-[#EFE3DD] bg-[#FDF8F6] hover:bg-[#F8EFEA] text-[#2B2523] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <CalendarPlus className="h-3.5 w-3.5 text-rose-500" />
            <span>カレンダーに追加(.ics)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
