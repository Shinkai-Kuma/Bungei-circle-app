import type { DirectMessage } from '../types/club';

const READ_AT_STORAGE_KEY = 'circlelink_dm_read_at_v1';
const NOTIFY_ENABLED_KEY = 'circlelink_dm_notify_enabled_v1';

export type ReadAtMap = Record<string, string>;

export function makeThreadKey(viewerId: string, partnerId: string): string {
  return `${viewerId}::${partnerId}`;
}

export function loadDmReadAtMap(): ReadAtMap {
  try {
    const raw = localStorage.getItem(READ_AT_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ReadAtMap) : {};
  } catch {
    return {};
  }
}

export function markThreadRead(
  viewerId: string,
  partnerId: string,
  timestampIso = new Date().toISOString()
): ReadAtMap {
  const current = loadDmReadAtMap();
  const key = makeThreadKey(viewerId, partnerId);
  const prevMs = current[key] ? new Date(current[key]).getTime() : 0;
  const nextMs = new Date(timestampIso).getTime();
  const finalIso = nextMs > prevMs ? timestampIso : current[key] || timestampIso;

  const updated: ReadAtMap = {
    ...current,
    [key]: finalIso,
  };
  try {
    localStorage.setItem(READ_AT_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage errors
  }
  return updated;
}

export function getUnreadCountByPartner(
  messages: DirectMessage[],
  viewerId: string,
  readAtMap: ReadAtMap
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const msg of messages) {
    if (msg.receiver_id !== viewerId) continue;
    const key = makeThreadKey(viewerId, msg.sender_id);
    const readMs = readAtMap[key] ? new Date(readAtMap[key]).getTime() : 0;
    const msgMs = new Date(msg.created_at).getTime();
    if (msgMs > readMs) {
      counts[msg.sender_id] = (counts[msg.sender_id] || 0) + 1;
    }
  }
  return counts;
}

export function loadBrowserNotifyEnabled(): boolean {
  try {
    const raw = localStorage.getItem(NOTIFY_ENABLED_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function saveBrowserNotifyEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(NOTIFY_ENABLED_KEY, String(enabled));
  } catch {
    // ignore
  }
}

export function sendDmBrowserNotification(msg: DirectMessage): void {
  if (typeof Notification === 'undefined') return;
  if (Notification.permission !== 'granted') return;

  try {
    new Notification(`${msg.sender_name}さんからDMが届きました`, {
      body: msg.body,
      tag: `dm-${msg.sender_id}`,
    });
  } catch {
    // ignore environments where Notification constructor is restricted
  }
}
