import liff from '@line/liff';
import { formatEventDateParts, getDeadlineStatus } from './formatters';
import type {
  AttendanceRecord,
  ClubEvent,
  ClubMember,
  EventReminderPreference,
  KeyHolder,
  ReminderLeadTime,
} from '../types/club';

const REMINDER_STORAGE_KEY = 'circlelink_event_reminders_v1';

export function buildLineReminderMessage(params: {
  event: ClubEvent;
  attendances: AttendanceRecord[];
  keyHolder: KeyHolder | null;
  includeStatusSummary?: boolean;
}): string {
  const { event, attendances, keyHolder, includeStatusSummary = true } = params;
  const dateParts = formatEventDateParts(event.event_date);
  const deadline = getDeadlineStatus(event.response_deadline);

  const lines: string[] = [
    `【サークルリマインド】`,
    `イベント: ${event.title}`,
    `日時: ${dateParts.fullText}`,
    `場所: ${event.location}`,
  ];

  if (deadline.hasDeadline) {
    lines.push(
      `回答締切: ${deadline.formatted}${deadline.isExpired ? '（締切済み）' : ''}`
    );
  }

  if (
    keyHolder &&
    keyHolder.line_user_id !== 'init' &&
    keyHolder.holder_name !== '未設定'
  ) {
    lines.push(`現在のカギ所持: ${keyHolder.holder_name}さん`);
  } else if (keyHolder) {
    lines.push(`現在のカギ所持: 鍵を持っている人はいません`);
  }

  if (includeStatusSummary) {
    const counts = { 出席: 0, 遅刻: 0, 早退: 0, 欠席: 0 };
    for (const r of attendances) {
      counts[r.status] = (counts[r.status] || 0) + 1;
    }
    lines.push(
      `現在の回答(${attendances.length}名): 出席${counts['出席']} / 遅刻${counts['遅刻']} / 早退${counts['早退']} / 欠席${counts['欠席']}`
    );
  }

  lines.push('');
  lines.push('まだ回答していない方は出欠の入力をお願いします！');

  if (typeof window !== 'undefined' && window.location?.href) {
    lines.push(window.location.href);
  }

  return lines.join('\n');
}

export function buildUnansweredNudgeMessage(params: {
  event: ClubEvent;
  unansweredMembers: ClubMember[];
}): string {
  const { event, unansweredMembers } = params;
  const dateParts = formatEventDateParts(event.event_date);
  const deadline = getDeadlineStatus(event.response_deadline);

  const lines: string[] = [
    `【出欠回答のお願い】`,
    `「${event.title}」の出欠入力をお願いします！`,
    `日時: ${dateParts.fullText}`,
    `場所: ${event.location}`,
  ];

  if (deadline.hasDeadline) {
    lines.push(
      `回答締切: ${deadline.formatted}${deadline.isExpired ? '（締切済み）' : ''}`
    );
  }

  if (unansweredMembers.length > 0) {
    lines.push('');
    lines.push(`未回答（${unansweredMembers.length}名）:`);
    for (const member of unansweredMembers) {
      lines.push(`・${member.display_name}さん`);
    }
  }

  lines.push('');
  lines.push('ご確認のうえ、お早めに回答をお願いいたします！');

  if (typeof window !== 'undefined' && window.location?.href) {
    lines.push(window.location.href);
  }

  return lines.join('\n');
}

export async function sendLiffChatReminder(
  text: string
): Promise<{ sent: boolean; reason?: string }> {
  try {
    if (!liff.isInClient()) {
      return {
        sent: false,
        reason: 'LINEアプリ内ブラウザ以外では「LINEで送る」または「コピー」をご利用ください。',
      };
    }
    await liff.sendMessages([{ type: 'text', text }]);
    return { sent: true };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'トーク送信に失敗しました（LIFFのchat_message.write権限を確認してください）。';
    return { sent: false, reason: message };
  }
}

export function getLineShareHref(text: string): string {
  return `https://line.me/R/share?text=${encodeURIComponent(text)}`;
}

export function downloadEventIcs(event: ClubEvent): void {
  const start = new Date(event.event_date);
  if (Number.isNaN(start.getTime())) return;
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);

  const toIcsDate = (d: Date) =>
    d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

  const escapeIcs = (str: string) =>
    str
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\n/g, '\\n');

  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CircleLink//Club Attendance//JA',
    'BEGIN:VEVENT',
    `UID:${event.id}@circlelink`,
    `DTSTAMP:${toIcsDate(new Date())}`,
    `DTSTART:${toIcsDate(start)}`,
    `DTEND:${toIcsDate(end)}`,
    `SUMMARY:${escapeIcs(event.title)}`,
    `LOCATION:${escapeIcs(event.location)}`,
    `DESCRIPTION:${escapeIcs('文芸サークル　メンバーアプリ イベント')}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT60M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcs(`${event.title} の1時間前です`)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${event.title.slice(0, 24).replace(/[^\w\u3040-\u30ff\u4e00-\u9faf-]/g, '_')}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function computeReminderTimestamp(
  eventDateIso: string,
  leadTime: ReminderLeadTime
): string {
  const eventDate = new Date(eventDateIso);
  if (Number.isNaN(eventDate.getTime())) {
    return new Date().toISOString();
  }

  const remind = new Date(eventDate);
  if (leadTime === '1h_before') {
    remind.setHours(remind.getHours() - 1);
  } else if (leadTime === 'morning_of') {
    remind.setHours(9, 0, 0, 0);
  } else if (leadTime === 'evening_before') {
    remind.setDate(remind.getDate() - 1);
    remind.setHours(20, 0, 0, 0);
  }
  return remind.toISOString();
}

export function loadSavedReminders(): Record<string, EventReminderPreference> {
  try {
    const raw = localStorage.getItem(REMINDER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, EventReminderPreference>) : {};
  } catch {
    return {};
  }
}

export function saveReminderPreference(
  pref: EventReminderPreference | null,
  eventId: string
): Record<string, EventReminderPreference> {
  const current = loadSavedReminders();
  const next = { ...current };
  if (pref) {
    next[eventId] = pref;
  } else {
    delete next[eventId];
  }
  try {
    localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
