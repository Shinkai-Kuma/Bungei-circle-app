export type AttendanceStatus = '出席' | '遅刻' | '早退' | '欠席';

export const ATTENDANCE_STATUSES: AttendanceStatus[] = ['出席', '遅刻', '早退', '欠席'];

export interface UserIdentity {
  userId: string;
  displayName: string;
  pictureUrl?: string;
  mode: 'liff' | 'guest';
}

export interface KeyHolder {
  id: number;
  holder_name: string;
  line_user_id: string;
  updated_at: string;
}

export type KeyActionType = 'claim' | 'return';

export interface KeyHistoryEntry {
  id: string;
  action: KeyActionType;
  holder_name: string;
  line_user_id: string;
  actor_name: string;
  actor_id: string;
  recorded_at: string;
}

export interface ClubEvent {
  id: string;
  title: string;
  event_date: string;
  location: string;
  response_deadline?: string | null;
  created_at?: string;
}

export interface AttendanceRecord {
  id?: string;
  event_id: string;
  line_user_id: string;
  user_name: string;
  picture_url?: string | null;
  status: AttendanceStatus;
  note: string;
  updated_at: string;
}

export interface ClubMember {
  line_user_id: string;
  display_name: string;
  picture_url?: string | null;
  role: string;
  bio: string;
  last_seen_at: string;
}

export interface DirectMessage {
  id: string;
  sender_id: string;
  sender_name: string;
  receiver_id: string;
  receiver_name: string;
  body: string;
  created_at: string;
}

export type ReminderLeadTime = '1h_before' | 'morning_of' | 'evening_before';

export interface EventReminderPreference {
  eventId: string;
  leadTime: ReminderLeadTime;
  remindAt: string;
  createdAt: string;
}

export type DataSourceMode = 'supabase' | 'local_demo';
