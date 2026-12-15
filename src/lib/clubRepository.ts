import { supabase } from './supabase';
import type {
  AttendanceRecord,
  AttendanceStatus,
  ClubEvent,
  ClubMember,
  DataSourceMode,
  DirectMessage,
  KeyActionType,
  KeyHistoryEntry,
  KeyHolder,
  UserIdentity,
} from '../types/club';

const STORAGE_KEYS = {
  KEY_HOLDER: 'circlelink_demo_key_holder_v1',
  KEY_HISTORY: 'circlelink_demo_key_history_v1',
  EVENTS: 'circlelink_demo_events_v1',
  ATTENDANCES: 'circlelink_demo_attendances_v1',
  MEMBERS: 'circlelink_demo_members_v1',
  DIRECT_MESSAGES: 'circlelink_demo_direct_messages_v1',
};

export const SUPABASE_SCHEMA_SQL = `-- 1. カギ管理テーブル (id=1 を単一レコードとして利用)
CREATE TABLE IF NOT EXISTS public.key_holder (
  id INTEGER PRIMARY KEY DEFAULT 1,
  holder_name TEXT NOT NULL,
  line_user_id TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT single_row CHECK (id = 1)
);

-- 2. イベント一覧テーブル (回答締切 response_deadline 付き)
CREATE TABLE IF NOT EXISTS public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  event_date TIMESTAMPTZ NOT NULL,
  location TEXT NOT NULL,
  response_deadline TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 既存テーブルに締切カラムを追加する場合
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS response_deadline TIMESTAMPTZ;

-- 3. 出欠回答テーブル (event_id と line_user_id の複合ユニーク制約で upsert 対応)
CREATE TABLE IF NOT EXISTS public.attendances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  line_user_id TEXT NOT NULL,
  user_name TEXT NOT NULL,
  picture_url TEXT,
  status TEXT NOT NULL CHECK (status IN ('出席', '遅刻', '早退', '欠席')),
  note TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (event_id, line_user_id)
);

-- 4. 所属部員名簿テーブル
CREATE TABLE IF NOT EXISTS public.members (
  line_user_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  picture_url TEXT,
  role TEXT NOT NULL DEFAULT '部員',
  bio TEXT NOT NULL DEFAULT '',
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. 個人間メッセージ（DM）テーブル
CREATE TABLE IF NOT EXISTS public.direct_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  receiver_id TEXT NOT NULL,
  receiver_name TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. カギ状況履歴テーブル (受取・返却の日時と人物を記録)
CREATE TABLE IF NOT EXISTS public.key_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  action TEXT NOT NULL CHECK (action IN ('claim', 'return')),
  holder_name TEXT NOT NULL,
  line_user_id TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS (サークル内LIFF利用向けのシンプルなポリシー例)
ALTER TABLE public.key_holder ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.direct_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.key_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read/write on key_holder" ON public.key_holder FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public read/write on events" ON public.events FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public read/write on attendances" ON public.attendances FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public read/write on members" ON public.members FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public read/write on direct_messages" ON public.direct_messages FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow public read/write on key_history" ON public.key_history FOR ALL USING (true) WITH CHECK (true);`;

function normalizeStatus(raw: string): AttendanceStatus {
  const s = (raw || '').trim().toLowerCase();
  if (s === '出席' || s === 'present' || s === 'attending') return '出席';
  if (s === '遅刻' || s === 'late') return '遅刻';
  if (s === '早退' || s === 'early' || s === 'early_leave') return '早退';
  if (s === '欠席' || s === 'absent') return '欠席';
  return '出席';
}

function getDefaultDemoData(): {
  keyHolder: KeyHolder;
  keyHistory: KeyHistoryEntry[];
  events: ClubEvent[];
  attendances: AttendanceRecord[];
  members: ClubMember[];
  directMessages: DirectMessage[];
} {
  const now = new Date();
  const addDays = (days: number, hours: number, minutes: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() + days);
    d.setHours(hours, minutes, 0, 0);
    return d.toISOString();
  };

  const keyHolder: KeyHolder = {
    id: 1,
    holder_name: '高橋 颯太',
    line_user_id: 'demo_user_takahashi',
    updated_at: new Date(now.getTime() - 1000 * 60 * 95).toISOString(),
  };

  const keyHistory: KeyHistoryEntry[] = [
    {
      id: 'kh-1',
      action: 'claim',
      holder_name: '高橋 颯太',
      line_user_id: 'demo_user_takahashi',
      actor_name: '高橋 颯太',
      actor_id: 'demo_user_takahashi',
      recorded_at: new Date(now.getTime() - 1000 * 60 * 95).toISOString(),
    },
    {
      id: 'kh-2',
      action: 'return',
      holder_name: '鈴木 結衣',
      line_user_id: 'demo_user_suzuki',
      actor_name: '鈴木 結衣',
      actor_id: 'demo_user_suzuki',
      recorded_at: addDays(-1, 20, 15),
    },
    {
      id: 'kh-3',
      action: 'claim',
      holder_name: '鈴木 結衣',
      line_user_id: 'demo_user_suzuki',
      actor_name: '鈴木 結衣',
      actor_id: 'demo_user_suzuki',
      recorded_at: addDays(-2, 16, 40),
    },
  ];

  const events: ClubEvent[] = [
    {
      id: 'evt-weekly-practice',
      title: '定例合評会 ＆ 部誌企画ミーティング',
      event_date: addDays(2, 18, 30),
      location: '学生会館 3階 部室302',
      response_deadline: addDays(1, 23, 59),
    },
    {
      id: 'evt-welcome-prep',
      title: '冬号ZINE 入稿・校正作業会',
      event_date: addDays(5, 17, 0),
      location: '共通教育棟 B204教室',
      response_deadline: addDays(4, 21, 0),
    },
    {
      id: 'evt-year-end',
      title: '年末ブックトーク ＆ 打ち上げ',
      event_date: addDays(11, 15, 0),
      location: '学生会館 部室302 → 駅前カフェ集合',
      response_deadline: addDays(8, 23, 59),
    },
  ];

  const attendances: AttendanceRecord[] = [
    {
      id: 'att-1',
      event_id: 'evt-weekly-practice',
      line_user_id: 'demo_user_takahashi',
      user_name: '高橋 颯太',
      status: '出席',
      note: '18:15に部室開けます！',
      updated_at: new Date(now.getTime() - 1000 * 60 * 90).toISOString(),
    },
    {
      id: 'att-2',
      event_id: 'evt-weekly-practice',
      line_user_id: 'demo_user_suzuki',
      user_name: '鈴木 結衣',
      status: '遅刻',
      note: '5限の演習が伸びそうで19:00頃合流します',
      updated_at: new Date(now.getTime() - 1000 * 60 * 65).toISOString(),
    },
    {
      id: 'att-3',
      event_id: 'evt-weekly-practice',
      line_user_id: 'demo_user_tanaka',
      user_name: '田中 蓮',
      status: '出席',
      note: '合評用の原稿コピー持っていきます',
      updated_at: new Date(now.getTime() - 1000 * 60 * 42).toISOString(),
    },
    {
      id: 'att-4',
      event_id: 'evt-weekly-practice',
      line_user_id: 'demo_user_ito',
      user_name: '伊藤 美咲',
      status: '早退',
      note: 'バイトのため19:30で抜けます',
      updated_at: new Date(now.getTime() - 1000 * 60 * 25).toISOString(),
    },
    {
      id: 'att-5',
      event_id: 'evt-weekly-practice',
      line_user_id: 'demo_user_watanabe',
      user_name: '渡辺 翔',
      status: '欠席',
      note: 'ゼミ発表準備のためお休みします',
      updated_at: new Date(now.getTime() - 1000 * 60 * 12).toISOString(),
    },
    {
      id: 'att-6',
      event_id: 'evt-welcome-prep',
      line_user_id: 'demo_user_takahashi',
      user_name: '高橋 颯太',
      status: '出席',
      note: '校正赤入れペン持参します',
      updated_at: new Date(now.getTime() - 1000 * 60 * 80).toISOString(),
    },
    {
      id: 'att-7',
      event_id: 'evt-welcome-prep',
      line_user_id: 'demo_user_suzuki',
      user_name: '鈴木 結衣',
      status: '出席',
      note: '',
      updated_at: new Date(now.getTime() - 1000 * 60 * 30).toISOString(),
    },
  ];

  const members: ClubMember[] = [
    {
      line_user_id: 'demo_user_takahashi',
      display_name: '高橋 颯太',
      role: '部長',
      bio: '現代小説・短編 / 3年',
      last_seen_at: new Date(now.getTime() - 1000 * 60 * 20).toISOString(),
    },
    {
      line_user_id: 'demo_user_suzuki',
      display_name: '鈴木 結衣',
      role: '副部長',
      bio: '詩・短歌・エッセイ / 3年',
      last_seen_at: new Date(now.getTime() - 1000 * 60 * 35).toISOString(),
    },
    {
      line_user_id: 'demo_user_tanaka',
      display_name: '田中 蓮',
      role: '編集長',
      bio: 'ミステリ・ZINE組版 / 2年',
      last_seen_at: new Date(now.getTime() - 1000 * 60 * 48).toISOString(),
    },
    {
      line_user_id: 'demo_user_ito',
      display_name: '伊藤 美咲',
      role: '会計',
      bio: '書評・純文学 / 2年',
      last_seen_at: new Date(now.getTime() - 1000 * 60 * 70).toISOString(),
    },
    {
      line_user_id: 'demo_user_watanabe',
      display_name: '渡辺 翔',
      role: '部員',
      bio: 'SF・掌編 / 1年',
      last_seen_at: new Date(now.getTime() - 1000 * 60 * 110).toISOString(),
    },
    {
      line_user_id: 'guest_satohina',
      display_name: '佐藤 陽菜',
      role: '部員',
      bio: '随筆・装丁デザイン / 1年',
      last_seen_at: new Date(now.getTime() - 1000 * 60 * 140).toISOString(),
    },
  ];

  const directMessages: DirectMessage[] = [
    {
      id: 'dm-1',
      sender_id: 'demo_user_takahashi',
      sender_name: '高橋 颯太',
      receiver_id: 'demo_user_suzuki',
      receiver_name: '鈴木 結衣',
      body: '次の合評会の原稿、印刷部数って何部くらいになりそう？',
      created_at: new Date(now.getTime() - 1000 * 60 * 55).toISOString(),
    },
    {
      id: 'dm-2',
      sender_id: 'demo_user_suzuki',
      sender_name: '鈴木 結衣',
      receiver_id: 'demo_user_takahashi',
      receiver_name: '高橋 颯太',
      body: 'いま出席予定が3〜4人なので、予備込みで8部刷っておきますね！',
      created_at: new Date(now.getTime() - 1000 * 60 * 48).toISOString(),
    },
  ];

  return { keyHolder, keyHistory, events, attendances, members, directMessages };
}

function readLocalStore<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(fallback));
      return fallback;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalStore<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota failures
  }
}

function mapEventRow(row: Record<string, unknown>): ClubEvent {
  return {
    id: String(row.id),
    title: String(row.title),
    event_date: String(row.event_date),
    location: String(row.location),
    response_deadline: row.response_deadline
      ? String(row.response_deadline)
      : null,
    created_at: row.created_at ? String(row.created_at) : undefined,
  };
}

function mapMemberRow(row: Record<string, unknown>): ClubMember {
  return {
    line_user_id: String(row.line_user_id),
    display_name: String(row.display_name || ''),
    picture_url: row.picture_url ? String(row.picture_url) : null,
    role: String(row.role || '部員'),
    bio: String(row.bio || ''),
    last_seen_at: String(row.last_seen_at || new Date().toISOString()),
  };
}

function mapMessageRow(row: Record<string, unknown>): DirectMessage {
  return {
    id: String(row.id),
    sender_id: String(row.sender_id),
    sender_name: String(row.sender_name || ''),
    receiver_id: String(row.receiver_id),
    receiver_name: String(row.receiver_name || ''),
    body: String(row.body || ''),
    created_at: String(row.created_at || new Date().toISOString()),
  };
}

function mapKeyHistoryRow(row: Record<string, unknown>): KeyHistoryEntry {
  const rawAction = String(row.action || 'claim');
  const action: KeyActionType = rawAction === 'return' ? 'return' : 'claim';
  return {
    id: String(row.id),
    action,
    holder_name: String(row.holder_name || ''),
    line_user_id: String(row.line_user_id || ''),
    actor_name: String(row.actor_name || row.holder_name || ''),
    actor_id: String(row.actor_id || row.line_user_id || ''),
    recorded_at: String(row.recorded_at || new Date().toISOString()),
  };
}

function isMissingKeyHistoryTableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = 'code' in err && typeof err.code === 'string' ? err.code : '';
  const msg = 'message' in err && typeof err.message === 'string' ? err.message : '';
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('key_history')
  );
}

function isMissingDeadlineColumnError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const msg =
    'message' in err && typeof err.message === 'string'
      ? err.message
      : '';
  return msg.includes('response_deadline');
}

export interface RepositoryResult<T> {
  data: T;
  source: DataSourceMode;
  supabaseError?: string;
}

export interface KeyMutationResult extends RepositoryResult<KeyHolder> {
  historyEntry: KeyHistoryEntry;
}

export async function fetchKeyHolder(): Promise<RepositoryResult<KeyHolder | null>> {
  const defaults = getDefaultDemoData();

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('key_holder')
        .select('id, holder_name, line_user_id, updated_at')
        .eq('id', 1)
        .maybeSingle();

      if (error) throw error;

      return {
        data: data
          ? {
              id: Number(data.id),
              holder_name: String(data.holder_name || ''),
              line_user_id: String(data.line_user_id || ''),
              updated_at: String(data.updated_at || new Date().toISOString()),
            }
          : null,
        source: 'supabase',
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Supabase key_holder fetch failed';
      return {
        data: readLocalStore(STORAGE_KEYS.KEY_HOLDER, defaults.keyHolder),
        source: 'local_demo',
        supabaseError: message,
      };
    }
  }

  return {
    data: readLocalStore(STORAGE_KEYS.KEY_HOLDER, defaults.keyHolder),
    source: 'local_demo',
  };
}

export async function fetchKeyHistory(): Promise<RepositoryResult<KeyHistoryEntry[]>> {
  const defaults = getDefaultDemoData();

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('key_history')
        .select('id, action, holder_name, line_user_id, actor_name, actor_id, recorded_at')
        .order('recorded_at', { ascending: false })
        .limit(50);

      if (error) {
        if (isMissingKeyHistoryTableError(error)) {
          return {
            data: readLocalStore(STORAGE_KEYS.KEY_HISTORY, []),
            source: 'local_demo',
          };
        }
        throw error;
      }

      return {
        data: (data || []).map((row) =>
          mapKeyHistoryRow(row as Record<string, unknown>)
        ),
        source: 'supabase',
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Supabase key_history fetch failed';
      return {
        data: readLocalStore(STORAGE_KEYS.KEY_HISTORY, defaults.keyHistory),
        source: 'local_demo',
        supabaseError: message,
      };
    }
  }

  const localHistory = readLocalStore(STORAGE_KEYS.KEY_HISTORY, defaults.keyHistory);
  return {
    data: [...localHistory].sort(
      (a, b) => new Date(b.recorded_at).getTime() - new Date(a.recorded_at).getTime()
    ),
    source: 'local_demo',
  };
}

async function appendKeyHistory(entryInput: Omit<KeyHistoryEntry, 'id'>): Promise<KeyHistoryEntry> {
  const localEntry: KeyHistoryEntry = {
    id: `kh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ...entryInput,
  };

  const defaults = getDefaultDemoData();
  const saveLocally = (entry: KeyHistoryEntry) => {
    const existing = readLocalStore(
      STORAGE_KEYS.KEY_HISTORY,
      supabase ? [] : defaults.keyHistory
    );
    const next = [entry, ...existing].slice(0, 50);
    writeLocalStore(STORAGE_KEYS.KEY_HISTORY, next);
  };

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('key_history')
        .insert(entryInput)
        .select('id, action, holder_name, line_user_id, actor_name, actor_id, recorded_at')
        .single();

      if (error) {
        saveLocally(localEntry);
        return localEntry;
      }

      const saved = mapKeyHistoryRow(data as Record<string, unknown>);
      return saved;
    } catch {
      saveLocally(localEntry);
      return localEntry;
    }
  }

  saveLocally(localEntry);
  return localEntry;
}

export async function claimKeyHolder(user: UserIdentity): Promise<KeyMutationResult> {
  const nowIso = new Date().toISOString();
  const payload: KeyHolder = {
    id: 1,
    holder_name: user.displayName,
    line_user_id: user.userId,
    updated_at: nowIso,
  };

  const historyInput: Omit<KeyHistoryEntry, 'id'> = {
    action: 'claim',
    holder_name: user.displayName,
    line_user_id: user.userId,
    actor_name: user.displayName,
    actor_id: user.userId,
    recorded_at: nowIso,
  };

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('key_holder')
        .upsert(payload, { onConflict: 'id' })
        .select('id, holder_name, line_user_id, updated_at')
        .single();

      if (error) throw error;

      const updated: KeyHolder = {
        id: Number(data.id),
        holder_name: String(data.holder_name),
        line_user_id: String(data.line_user_id),
        updated_at: String(data.updated_at),
      };
      const historyEntry = await appendKeyHistory({
        ...historyInput,
        recorded_at: updated.updated_at,
      });

      return {
        data: updated,
        historyEntry,
        source: 'supabase',
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Supabase key_holder update failed';
      writeLocalStore(STORAGE_KEYS.KEY_HOLDER, payload);
      const historyEntry = await appendKeyHistory(historyInput);
      return { data: payload, historyEntry, source: 'local_demo', supabaseError: message };
    }
  }

  writeLocalStore(STORAGE_KEYS.KEY_HOLDER, payload);
  const historyEntry = await appendKeyHistory(historyInput);
  return { data: payload, historyEntry, source: 'local_demo' };
}

export async function returnKeyHolder(
  actor?: UserIdentity,
  previousHolder?: KeyHolder | null
): Promise<KeyMutationResult> {
  const nowIso = new Date().toISOString();
  const payload: KeyHolder = {
    id: 1,
    holder_name: '未設定',
    line_user_id: 'init',
    updated_at: nowIso,
  };

  const hasPreviousHolder =
    Boolean(previousHolder) &&
    previousHolder?.line_user_id !== 'init' &&
    previousHolder?.holder_name !== '未設定';

  const historyInput: Omit<KeyHistoryEntry, 'id'> = {
    action: 'return',
    holder_name: hasPreviousHolder
      ? String(previousHolder?.holder_name)
      : actor?.displayName || 'メンバー',
    line_user_id: hasPreviousHolder
      ? String(previousHolder?.line_user_id)
      : actor?.userId || 'unknown',
    actor_name: actor?.displayName || (hasPreviousHolder ? String(previousHolder?.holder_name) : 'メンバー'),
    actor_id: actor?.userId || (hasPreviousHolder ? String(previousHolder?.line_user_id) : 'unknown'),
    recorded_at: nowIso,
  };

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('key_holder')
        .upsert(payload, { onConflict: 'id' })
        .select('id, holder_name, line_user_id, updated_at')
        .single();

      if (error) throw error;

      const updated: KeyHolder = {
        id: Number(data.id),
        holder_name: String(data.holder_name),
        line_user_id: String(data.line_user_id),
        updated_at: String(data.updated_at),
      };
      const historyEntry = await appendKeyHistory({
        ...historyInput,
        recorded_at: updated.updated_at,
      });

      return {
        data: updated,
        historyEntry,
        source: 'supabase',
      };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Supabase key_holder return failed';
      writeLocalStore(STORAGE_KEYS.KEY_HOLDER, payload);
      const historyEntry = await appendKeyHistory(historyInput);
      return { data: payload, historyEntry, source: 'local_demo', supabaseError: message };
    }
  }

  writeLocalStore(STORAGE_KEYS.KEY_HOLDER, payload);
  const historyEntry = await appendKeyHistory(historyInput);
  return { data: payload, historyEntry, source: 'local_demo' };
}

export async function fetchEvents(): Promise<RepositoryResult<ClubEvent[]>> {
  const defaults = getDefaultDemoData();

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('events')
        .select('id, title, event_date, location, response_deadline, created_at')
        .order('event_date', { ascending: true });

      if (error) {
        if (isMissingDeadlineColumnError(error)) {
          const fallbackRes = await supabase
            .from('events')
            .select('id, title, event_date, location, created_at')
            .order('event_date', { ascending: true });
          if (fallbackRes.error) throw fallbackRes.error;
          return {
            data: (fallbackRes.data || []).map((row) =>
              mapEventRow(row as Record<string, unknown>)
            ),
            source: 'supabase',
          };
        }
        throw error;
      }

      return {
        data: (data || []).map((row) => mapEventRow(row as Record<string, unknown>)),
        source: 'supabase',
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Supabase events fetch failed';
      const localEvents = readLocalStore(STORAGE_KEYS.EVENTS, defaults.events).sort(
        (a, b) => new Date(a.event_date).getTime() - new Date(b.event_date).getTime()
      );
      return { data: localEvents, source: 'local_demo', supabaseError: message };
    }
  }

  const localEvents = readLocalStore(STORAGE_KEYS.EVENTS, defaults.events).sort(
    (a, b) => new Date(a.event_date).getTime() - new Date(b.event_date).getTime()
  );
  return { data: localEvents, source: 'local_demo' };
}

export interface EventInputPayload {
  title: string;
  event_date: string;
  location: string;
  response_deadline?: string | null;
}

export async function createEvent(
  input: EventInputPayload
): Promise<RepositoryResult<ClubEvent>> {
  const isoDate = new Date(input.event_date).toISOString();
  const isoDeadline = input.response_deadline
    ? new Date(input.response_deadline).toISOString()
    : null;

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('events')
        .insert({
          title: input.title.trim(),
          event_date: isoDate,
          location: input.location.trim(),
          response_deadline: isoDeadline,
        })
        .select('id, title, event_date, location, response_deadline, created_at')
        .single();

      if (error) {
        if (isMissingDeadlineColumnError(error)) {
          const fallbackRes = await supabase
            .from('events')
            .insert({
              title: input.title.trim(),
              event_date: isoDate,
              location: input.location.trim(),
            })
            .select('id, title, event_date, location, created_at')
            .single();
          if (fallbackRes.error) throw fallbackRes.error;
          return {
            data: mapEventRow(fallbackRes.data as Record<string, unknown>),
            source: 'supabase',
          };
        }
        throw error;
      }

      return {
        data: mapEventRow(data as Record<string, unknown>),
        source: 'supabase',
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Supabase event creation failed';
      const newEvent: ClubEvent = {
        id: `evt-${Date.now()}`,
        title: input.title.trim(),
        event_date: isoDate,
        location: input.location.trim(),
        response_deadline: isoDeadline,
        created_at: new Date().toISOString(),
      };
      const defaults = getDefaultDemoData();
      const existing = readLocalStore(STORAGE_KEYS.EVENTS, defaults.events);
      const next = [...existing, newEvent].sort(
        (a, b) => new Date(a.event_date).getTime() - new Date(b.event_date).getTime()
      );
      writeLocalStore(STORAGE_KEYS.EVENTS, next);
      return { data: newEvent, source: 'local_demo', supabaseError: message };
    }
  }

  const newEvent: ClubEvent = {
    id: `evt-${Date.now()}`,
    title: input.title.trim(),
    event_date: isoDate,
    location: input.location.trim(),
    response_deadline: isoDeadline,
    created_at: new Date().toISOString(),
  };
  const defaults = getDefaultDemoData();
  const existing = readLocalStore(STORAGE_KEYS.EVENTS, defaults.events);
  const next = [...existing, newEvent].sort(
    (a, b) => new Date(a.event_date).getTime() - new Date(b.event_date).getTime()
  );
  writeLocalStore(STORAGE_KEYS.EVENTS, next);
  return { data: newEvent, source: 'local_demo' };
}

export async function updateEvent(
  eventId: string,
  input: EventInputPayload
): Promise<RepositoryResult<ClubEvent>> {
  const isoDate = new Date(input.event_date).toISOString();
  const isoDeadline = input.response_deadline
    ? new Date(input.response_deadline).toISOString()
    : null;

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('events')
        .update({
          title: input.title.trim(),
          event_date: isoDate,
          location: input.location.trim(),
          response_deadline: isoDeadline,
        })
        .eq('id', eventId)
        .select('id, title, event_date, location, response_deadline, created_at')
        .single();

      if (error) {
        if (isMissingDeadlineColumnError(error)) {
          const fallbackRes = await supabase
            .from('events')
            .update({
              title: input.title.trim(),
              event_date: isoDate,
              location: input.location.trim(),
            })
            .eq('id', eventId)
            .select('id, title, event_date, location, created_at')
            .single();
          if (fallbackRes.error) throw fallbackRes.error;
          return {
            data: mapEventRow(fallbackRes.data as Record<string, unknown>),
            source: 'supabase',
          };
        }
        throw error;
      }

      return {
        data: mapEventRow(data as Record<string, unknown>),
        source: 'supabase',
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Supabase event update failed';
      const updated = updateLocalEvent(eventId, {
        title: input.title.trim(),
        event_date: isoDate,
        location: input.location.trim(),
        response_deadline: isoDeadline,
      });
      return { data: updated, source: 'local_demo', supabaseError: message };
    }
  }

  const updated = updateLocalEvent(eventId, {
    title: input.title.trim(),
    event_date: isoDate,
    location: input.location.trim(),
    response_deadline: isoDeadline,
  });
  return { data: updated, source: 'local_demo' };
}

function updateLocalEvent(
  eventId: string,
  fields: {
    title: string;
    event_date: string;
    location: string;
    response_deadline: string | null;
  }
): ClubEvent {
  const defaults = getDefaultDemoData();
  const existing = readLocalStore(STORAGE_KEYS.EVENTS, defaults.events);
  let updatedEvent: ClubEvent = { id: eventId, ...fields };
  const next = existing
    .map((evt) => {
      if (evt.id === eventId) {
        updatedEvent = { ...evt, ...fields };
        return updatedEvent;
      }
      return evt;
    })
    .sort(
      (a, b) => new Date(a.event_date).getTime() - new Date(b.event_date).getTime()
    );
  writeLocalStore(STORAGE_KEYS.EVENTS, next);
  return updatedEvent;
}

export async function deleteEvent(
  eventId: string
): Promise<RepositoryResult<{ deletedId: string }>> {
  if (supabase) {
    try {
      const { error } = await supabase.from('events').delete().eq('id', eventId);
      if (error) throw error;
      return { data: { deletedId: eventId }, source: 'supabase' };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Supabase event delete failed';
      deleteLocalEvent(eventId);
      return {
        data: { deletedId: eventId },
        source: 'local_demo',
        supabaseError: message,
      };
    }
  }

  deleteLocalEvent(eventId);
  return { data: { deletedId: eventId }, source: 'local_demo' };
}

function deleteLocalEvent(eventId: string): void {
  const defaults = getDefaultDemoData();
  const existingEvents = readLocalStore(STORAGE_KEYS.EVENTS, defaults.events);
  writeLocalStore(
    STORAGE_KEYS.EVENTS,
    existingEvents.filter((evt) => evt.id !== eventId)
  );
  const existingAttendances = readLocalStore(
    STORAGE_KEYS.ATTENDANCES,
    defaults.attendances
  );
  writeLocalStore(
    STORAGE_KEYS.ATTENDANCES,
    existingAttendances.filter((att) => att.event_id !== eventId)
  );
}

export async function fetchAllAttendances(): Promise<RepositoryResult<AttendanceRecord[]>> {
  const defaults = getDefaultDemoData();

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('attendances')
        .select('id, event_id, line_user_id, user_name, picture_url, status, note, updated_at')
        .order('updated_at', { ascending: false });

      if (error) throw error;

      return {
        data: (data || []).map((row) => ({
          id: row.id ? String(row.id) : undefined,
          event_id: String(row.event_id),
          line_user_id: String(row.line_user_id),
          user_name: String(row.user_name),
          picture_url: row.picture_url ? String(row.picture_url) : null,
          status: normalizeStatus(String(row.status)),
          note: String(row.note || ''),
          updated_at: String(row.updated_at || new Date().toISOString()),
        })),
        source: 'supabase',
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Supabase attendances fetch failed';
      const localList = readLocalStore(STORAGE_KEYS.ATTENDANCES, defaults.attendances);
      return { data: localList, source: 'local_demo', supabaseError: message };
    }
  }

  const localList = readLocalStore(STORAGE_KEYS.ATTENDANCES, defaults.attendances);
  return { data: localList, source: 'local_demo' };
}

export async function upsertAttendance(input: {
  event_id: string;
  user: UserIdentity;
  status: AttendanceStatus;
  note: string;
}): Promise<RepositoryResult<AttendanceRecord>> {
  const record: AttendanceRecord = {
    event_id: input.event_id,
    line_user_id: input.user.userId,
    user_name: input.user.displayName,
    picture_url: input.user.pictureUrl || null,
    status: input.status,
    note: input.note.trim(),
    updated_at: new Date().toISOString(),
  };

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('attendances')
        .upsert(record, { onConflict: 'event_id,line_user_id' })
        .select('id, event_id, line_user_id, user_name, picture_url, status, note, updated_at')
        .single();

      if (error) throw error;

      return {
        data: {
          id: data.id ? String(data.id) : undefined,
          event_id: String(data.event_id),
          line_user_id: String(data.line_user_id),
          user_name: String(data.user_name),
          picture_url: data.picture_url ? String(data.picture_url) : null,
          status: normalizeStatus(String(data.status)),
          note: String(data.note || ''),
          updated_at: String(data.updated_at),
        },
        source: 'supabase',
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Supabase attendance upsert failed';
      const saved = saveLocalAttendance(record);
      return { data: saved, source: 'local_demo', supabaseError: message };
    }
  }

  const saved = saveLocalAttendance(record);
  return { data: saved, source: 'local_demo' };
}

function saveLocalAttendance(record: AttendanceRecord): AttendanceRecord {
  const defaults = getDefaultDemoData();
  const list = readLocalStore(STORAGE_KEYS.ATTENDANCES, defaults.attendances);
  const existingIdx = list.findIndex(
    (item) =>
      item.event_id === record.event_id && item.line_user_id === record.line_user_id
  );
  const savedRecord: AttendanceRecord = {
    ...record,
    id: existingIdx >= 0 ? list[existingIdx].id : `att-${Date.now()}`,
  };
  const next =
    existingIdx >= 0
      ? list.map((item, idx) => (idx === existingIdx ? savedRecord : item))
      : [savedRecord, ...list];
  writeLocalStore(STORAGE_KEYS.ATTENDANCES, next);
  return savedRecord;
}

export async function fetchMembers(): Promise<RepositoryResult<ClubMember[]>> {
  const defaults = getDefaultDemoData();

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('members')
        .select('line_user_id, display_name, picture_url, role, bio, last_seen_at')
        .order('last_seen_at', { ascending: false });

      if (error) throw error;

      return {
        data: (data || []).map((row) => mapMemberRow(row as Record<string, unknown>)),
        source: 'supabase',
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Supabase members fetch failed';
      return {
        data: readLocalStore(STORAGE_KEYS.MEMBERS, defaults.members),
        source: 'local_demo',
        supabaseError: message,
      };
    }
  }

  return {
    data: readLocalStore(STORAGE_KEYS.MEMBERS, defaults.members),
    source: 'local_demo',
  };
}

export async function upsertMember(input: {
  line_user_id: string;
  display_name: string;
  picture_url?: string | null;
  role?: string;
  bio?: string;
}): Promise<RepositoryResult<ClubMember>> {
  const payload: ClubMember = {
    line_user_id: input.line_user_id,
    display_name: input.display_name.trim(),
    picture_url: input.picture_url || null,
    role: (input.role || '部員').trim(),
    bio: (input.bio || '').trim(),
    last_seen_at: new Date().toISOString(),
  };

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('members')
        .upsert(payload, { onConflict: 'line_user_id' })
        .select('line_user_id, display_name, picture_url, role, bio, last_seen_at')
        .single();

      if (error) throw error;

      return {
        data: mapMemberRow(data as Record<string, unknown>),
        source: 'supabase',
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Supabase member upsert failed';
      const saved = saveLocalMember(payload);
      return { data: saved, source: 'local_demo', supabaseError: message };
    }
  }

  const saved = saveLocalMember(payload);
  return { data: saved, source: 'local_demo' };
}

function saveLocalMember(member: ClubMember): ClubMember {
  const defaults = getDefaultDemoData();
  const list = readLocalStore(STORAGE_KEYS.MEMBERS, defaults.members);
  const idx = list.findIndex((m) => m.line_user_id === member.line_user_id);
  const next =
    idx >= 0
      ? list.map((m, i) => (i === idx ? member : m))
      : [member, ...list];
  writeLocalStore(STORAGE_KEYS.MEMBERS, next);
  return member;
}

export async function fetchDirectMessages(): Promise<RepositoryResult<DirectMessage[]>> {
  const defaults = getDefaultDemoData();

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('direct_messages')
        .select('id, sender_id, sender_name, receiver_id, receiver_name, body, created_at')
        .order('created_at', { ascending: true });

      if (error) throw error;

      return {
        data: (data || []).map((row) => mapMessageRow(row as Record<string, unknown>)),
        source: 'supabase',
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Supabase direct_messages fetch failed';
      return {
        data: readLocalStore(STORAGE_KEYS.DIRECT_MESSAGES, defaults.directMessages),
        source: 'local_demo',
        supabaseError: message,
      };
    }
  }

  return {
    data: readLocalStore(STORAGE_KEYS.DIRECT_MESSAGES, defaults.directMessages),
    source: 'local_demo',
  };
}

export async function sendDirectMessage(input: {
  sender: UserIdentity;
  receiver: { line_user_id: string; display_name: string };
  body: string;
}): Promise<RepositoryResult<DirectMessage>> {
  const trimmedBody = input.body.trim();
  const createdAt = new Date().toISOString();

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('direct_messages')
        .insert({
          sender_id: input.sender.userId,
          sender_name: input.sender.displayName,
          receiver_id: input.receiver.line_user_id,
          receiver_name: input.receiver.display_name,
          body: trimmedBody,
          created_at: createdAt,
        })
        .select('id, sender_id, sender_name, receiver_id, receiver_name, body, created_at')
        .single();

      if (error) throw error;

      return {
        data: mapMessageRow(data as Record<string, unknown>),
        source: 'supabase',
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Supabase direct message send failed';
      const saved = saveLocalDirectMessage({
        id: `dm-${Date.now()}`,
        sender_id: input.sender.userId,
        sender_name: input.sender.displayName,
        receiver_id: input.receiver.line_user_id,
        receiver_name: input.receiver.display_name,
        body: trimmedBody,
        created_at: createdAt,
      });
      return { data: saved, source: 'local_demo', supabaseError: message };
    }
  }

  const saved = saveLocalDirectMessage({
    id: `dm-${Date.now()}`,
    sender_id: input.sender.userId,
    sender_name: input.sender.displayName,
    receiver_id: input.receiver.line_user_id,
    receiver_name: input.receiver.display_name,
    body: trimmedBody,
    created_at: createdAt,
  });
  return { data: saved, source: 'local_demo' };
}

function saveLocalDirectMessage(msg: DirectMessage): DirectMessage {
  const defaults = getDefaultDemoData();
  const list = readLocalStore(STORAGE_KEYS.DIRECT_MESSAGES, defaults.directMessages);
  if (list.some((item) => item.id === msg.id)) {
    return msg;
  }
  const next = [...list, msg];
  writeLocalStore(STORAGE_KEYS.DIRECT_MESSAGES, next);
  return msg;
}

export async function withdrawFromClub(
  user: UserIdentity
): Promise<RepositoryResult<{ keyReset: boolean }>> {
  const nowIso = new Date().toISOString();

  if (supabase) {
    try {
      const [attRes, memRes, dmSenderRes, dmReceiverRes, keyRes] =
        await Promise.all([
          supabase
            .from('attendances')
            .delete()
            .eq('line_user_id', user.userId),
          supabase
            .from('members')
            .delete()
            .eq('line_user_id', user.userId),
          supabase
            .from('direct_messages')
            .delete()
            .eq('sender_id', user.userId),
          supabase
            .from('direct_messages')
            .delete()
            .eq('receiver_id', user.userId),
          supabase
            .from('key_holder')
            .update({
              holder_name: '未設定',
              line_user_id: 'init',
              updated_at: nowIso,
            })
            .eq('id', 1)
            .eq('line_user_id', user.userId)
            .select('id'),
        ]);

      const firstError =
        attRes.error ||
        memRes.error ||
        dmSenderRes.error ||
        dmReceiverRes.error ||
        keyRes.error;
      if (firstError) throw firstError;

      // Best-effort cleanup of key_history if table exists
      try {
        await Promise.all([
          supabase.from('key_history').delete().eq('line_user_id', user.userId),
          supabase.from('key_history').delete().eq('actor_id', user.userId),
        ]);
      } catch {
        // ignore if key_history table has not been created yet
      }

      const localRes = withdrawLocalUser(user.userId, nowIso);
      return {
        data: {
          keyReset: Boolean(keyRes.data && keyRes.data.length > 0) || localRes.keyReset,
        },
        source: 'supabase',
      };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Supabase withdrawal failed';
      const localRes = withdrawLocalUser(user.userId, nowIso);
      return {
        data: localRes,
        source: 'local_demo',
        supabaseError: message,
      };
    }
  }

  const localRes = withdrawLocalUser(user.userId, nowIso);
  return {
    data: localRes,
    source: 'local_demo',
  };
}

function withdrawLocalUser(
  userId: string,
  nowIso: string
): { keyReset: boolean } {
  const defaults = getDefaultDemoData();

  const existingAttendances = readLocalStore(
    STORAGE_KEYS.ATTENDANCES,
    defaults.attendances
  );
  writeLocalStore(
    STORAGE_KEYS.ATTENDANCES,
    existingAttendances.filter((a) => a.line_user_id !== userId)
  );

  const existingMembers = readLocalStore(STORAGE_KEYS.MEMBERS, defaults.members);
  writeLocalStore(
    STORAGE_KEYS.MEMBERS,
    existingMembers.filter((m) => m.line_user_id !== userId)
  );

  const existingDms = readLocalStore(
    STORAGE_KEYS.DIRECT_MESSAGES,
    defaults.directMessages
  );
  writeLocalStore(
    STORAGE_KEYS.DIRECT_MESSAGES,
    existingDms.filter(
      (dm) => dm.sender_id !== userId && dm.receiver_id !== userId
    )
  );

  const currentKey = readLocalStore(
    STORAGE_KEYS.KEY_HOLDER,
    defaults.keyHolder
  );
  let keyReset = false;
  if (currentKey && currentKey.line_user_id === userId) {
    writeLocalStore(STORAGE_KEYS.KEY_HOLDER, {
      id: 1,
      holder_name: '未設定',
      line_user_id: 'init',
      updated_at: nowIso,
    });
    keyReset = true;
  }

  const existingKeyHistory = readLocalStore(
    STORAGE_KEYS.KEY_HISTORY,
    defaults.keyHistory
  );
  writeLocalStore(
    STORAGE_KEYS.KEY_HISTORY,
    existingKeyHistory.filter(
      (entry) => entry.line_user_id !== userId && entry.actor_id !== userId
    )
  );

  return { keyReset };
}
