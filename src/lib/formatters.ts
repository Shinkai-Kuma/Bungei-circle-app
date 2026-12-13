import type { AttendanceStatus } from '../types/club';

const WEEKDAYS_JA = ['日', '月', '火', '水', '木', '金', '土'];

export function formatEventDateParts(isoString: string): {
  monthLabel: string;
  dayNumber: string;
  weekday: string;
  timeText: string;
  fullText: string;
  isPast: boolean;
} {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return {
      monthLabel: '--',
      dayNumber: '--',
      weekday: '-',
      timeText: '--:--',
      fullText: isoString,
      isPast: false,
    };
  }

  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const weekday = WEEKDAYS_JA[date.getDay()];
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');

  return {
    monthLabel: `${month}月`,
    dayNumber: String(day).padStart(2, '0'),
    weekday,
    timeText: `${hours}:${minutes}`,
    fullText: `${year}/${String(month).padStart(2, '0')}/${String(day).padStart(2, '0')} (${weekday}) ${hours}:${minutes}`,
    isPast: date.getTime() < Date.now() - 1000 * 60 * 60 * 6,
  };
}

export function formatUpdatedTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';

  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');

  return `${month}/${day} ${hours}:${minutes}`;
}

export function formatRelativeTimeJa(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';

  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'たった今';
  if (diffMin < 60) return `${diffMin}分前`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}時間前`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}日前`;
}

export function toDateTimeLocalValue(isoString?: string | null): string {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function getDeadlineStatus(deadlineIso?: string | null): {
  hasDeadline: boolean;
  isExpired: boolean;
  isSoon: boolean;
  formatted: string;
} {
  if (!deadlineIso) {
    return { hasDeadline: false, isExpired: false, isSoon: false, formatted: '' };
  }
  const date = new Date(deadlineIso);
  if (Number.isNaN(date.getTime())) {
    return { hasDeadline: false, isExpired: false, isSoon: false, formatted: '' };
  }
  const diffMs = date.getTime() - Date.now();
  return {
    hasDeadline: true,
    isExpired: diffMs < 0,
    isSoon: diffMs >= 0 && diffMs <= 1000 * 60 * 60 * 24,
    formatted: formatUpdatedTimestamp(deadlineIso),
  };
}

export function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '?';
  const parts = trimmed.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
  }
  return trimmed.slice(0, 2).toUpperCase();
}

export function getAvatarTone(seed: string): string {
  const tones = [
    'bg-rose-100 text-rose-800',
    'bg-emerald-100 text-emerald-800',
    'bg-amber-100 text-amber-800',
    'bg-sky-100 text-sky-800',
    'bg-orange-100 text-orange-800',
    'bg-teal-100 text-teal-800',
  ];
  let sum = 0;
  for (let i = 0; i < seed.length; i += 1) {
    sum += seed.charCodeAt(i);
  }
  return tones[sum % tones.length];
}

export const STATUS_STYLES: Record<
  AttendanceStatus,
  {
    text: string;
    bg: string;
    border: string;
    activeBg: string;
    activeBorder: string;
    activeText: string;
    iconBg: string;
    shortDesc: string;
  }
> = {
  出席: {
    text: 'text-emerald-800',
    bg: 'bg-emerald-50/90',
    border: 'border-emerald-200',
    activeBg: 'bg-emerald-600',
    activeBorder: 'border-emerald-600',
    activeText: 'text-white',
    iconBg: 'bg-emerald-100 text-emerald-700',
    shortDesc: '定刻で参加',
  },
  遅刻: {
    text: 'text-amber-800',
    bg: 'bg-amber-50/90',
    border: 'border-amber-200',
    activeBg: 'bg-amber-500',
    activeBorder: 'border-amber-500',
    activeText: 'text-white',
    iconBg: 'bg-amber-100 text-amber-700',
    shortDesc: '少し遅れて合流',
  },
  早退: {
    text: 'text-sky-800',
    bg: 'bg-sky-50/90',
    border: 'border-sky-200',
    activeBg: 'bg-sky-600',
    activeBorder: 'border-sky-600',
    activeText: 'text-white',
    iconBg: 'bg-sky-100 text-sky-700',
    shortDesc: '途中で早退',
  },
  欠席: {
    text: 'text-rose-800',
    bg: 'bg-rose-50/90',
    border: 'border-rose-200',
    activeBg: 'bg-rose-500',
    activeBorder: 'border-rose-500',
    activeText: 'text-white',
    iconBg: 'bg-rose-100 text-rose-700',
    shortDesc: '今回はお休み',
  },
};
