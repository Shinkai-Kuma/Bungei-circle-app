import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BellRing, MessageCircle, RefreshCw, X } from 'lucide-react';
import { DirectMessagePanel } from './components/DirectMessagePanel';
import { EventDetailPanel } from './components/EventDetailPanel';
import { EventSidebar } from './components/EventSidebar';
import { GuestIdentityBar } from './components/GuestIdentityBar';
import { KeyHolderBanner } from './components/KeyHolderBanner';
import { MemberDirectory } from './components/MemberDirectory';
import { SetupGuideModal } from './components/SetupGuideModal';
import { WithdrawCompleteView } from './components/WithdrawCompleteView';
import { WithdrawModal } from './components/WithdrawModal';
import { useClubIdentity } from './hooks/useClubIdentity';
import {
  claimKeyHolder,
  createEvent,
  deleteEvent,
  fetchAllAttendances,
  fetchDirectMessages,
  fetchEvents,
  fetchKeyHistory,
  fetchKeyHolder,
  fetchMembers,
  returnKeyHolder,
  sendDirectMessage,
  updateEvent,
  upsertAttendance,
  upsertMember,
  withdrawFromClub,
} from './lib/clubRepository';
import {
  getUnreadCountByPartner,
  loadBrowserNotifyEnabled,
  loadDmReadAtMap,
  markThreadRead,
  saveBrowserNotifyEnabled,
  sendDmBrowserNotification,
  type ReadAtMap,
} from './lib/dmNotifications';
import { formatEventDateParts } from './lib/formatters';
import {
  computeReminderTimestamp,
  loadSavedReminders,
  saveReminderPreference,
} from './lib/reminders';
import { supabase } from './lib/supabase';
import type {
  AttendanceRecord,
  AttendanceStatus,
  ClubEvent,
  ClubMember,
  DataSourceMode,
  DirectMessage,
  EventReminderPreference,
  KeyHistoryEntry,
  KeyHolder,
  ReminderLeadTime,
} from './types/club';

const BASE_DOCUMENT_TITLE = '文芸サークル　メンバーアプリ';

export default function App() {
  const {
    currentUser,
    guestName,
    updateGuestName,
    liffState,
    liffNote,
    forceGuestMode,
    setForceGuestMode,
    canSwitchToLiff,
    canLoginWithLine,
    loginWithLine,
    logoutLine,
  } = useClubIdentity();

  const [keyHolder, setKeyHolder] = useState<KeyHolder | null>(null);
  const [keyHistory, setKeyHistory] = useState<KeyHistoryEntry[]>([]);
  const [events, setEvents] = useState<ClubEvent[]>([]);
  const [attendances, setAttendances] = useState<AttendanceRecord[]>([]);
  const [members, setMembers] = useState<ClubMember[]>([]);
  const [directMessages, setDirectMessages] = useState<DirectMessage[]>([]);

  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<'list' | 'detail'>('list');
  const [mobileDmView, setMobileDmView] = useState<'directory' | 'chat'>(
    'directory'
  );

  const [dmReadAtMap, setDmReadAtMap] = useState<ReadAtMap>(() =>
    loadDmReadAtMap()
  );
  const [incomingDmAlert, setIncomingDmAlert] =
    useState<DirectMessage | null>(null);
  const [browserNotifyEnabled, setBrowserNotifyEnabled] = useState<boolean>(
    () => loadBrowserNotifyEnabled()
  );
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() =>
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
  );

  const [remindersByEvent, setRemindersByEvent] = useState<
    Record<string, EventReminderPreference>
  >(() => loadSavedReminders());
  const [triggeredReminderEventIds, setTriggeredReminderEventIds] = useState<
    string[]
  >([]);
  const [activeAlertEvent, setActiveAlertEvent] = useState<ClubEvent | null>(
    null
  );

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isClaimingKey, setIsClaimingKey] = useState<boolean>(false);
  const [isReturningKey, setIsReturningKey] = useState<boolean>(false);
  const [isCreatingEvent, setIsCreatingEvent] = useState<boolean>(false);
  const [isUpdatingEvent, setIsUpdatingEvent] = useState<boolean>(false);
  const [isDeletingEvent, setIsDeletingEvent] = useState<boolean>(false);
  const [isSubmittingAttendance, setIsSubmittingAttendance] =
    useState<boolean>(false);
  const [isSavingMember, setIsSavingMember] = useState<boolean>(false);
  const [isSendingDm, setIsSendingDm] = useState<boolean>(false);

  const [dataSource, setDataSource] = useState<DataSourceMode>('local_demo');
  const [supabaseError, setSupabaseError] = useState<string | null>(null);
  const [isSetupModalOpen, setIsSetupModalOpen] = useState<boolean>(false);
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] =
    useState<boolean>(false);
  const [isWithdrawing, setIsWithdrawing] = useState<boolean>(false);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  const [isWithdrawnComplete, setIsWithdrawnComplete] =
    useState<boolean>(false);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;

  const selectedMemberIdRef = useRef(selectedMemberId);
  selectedMemberIdRef.current = selectedMemberId;

  const browserNotifyEnabledRef = useRef(browserNotifyEnabled);
  browserNotifyEnabledRef.current = browserNotifyEnabled;

  const showNotice = useCallback((msg: string) => {
    setNoticeMessage(msg);
    window.setTimeout(() => {
      setNoticeMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const handleIncomingDmNotification = useCallback((msg: DirectMessage) => {
    const viewerId = currentUserRef.current.userId;
    if (msg.receiver_id !== viewerId) return;

    const isViewingThisPartnerOnDesktop =
      typeof window !== 'undefined' &&
      window.innerWidth >= 1024 &&
      selectedMemberIdRef.current === msg.sender_id;

    if (isViewingThisPartnerOnDesktop) {
      setDmReadAtMap(markThreadRead(viewerId, msg.sender_id, msg.created_at));
      return;
    }

    setIncomingDmAlert(msg);
    if (browserNotifyEnabledRef.current) {
      sendDmBrowserNotification(msg);
    }
  }, []);

  const loadAllData = useCallback(async () => {
    setIsLoading(true);
    const [keyRes, keyHistoryRes, eventsRes, attRes, membersRes, dmRes] =
      await Promise.all([
        fetchKeyHolder(),
        fetchKeyHistory(),
        fetchEvents(),
        fetchAllAttendances(),
        fetchMembers(),
        fetchDirectMessages(),
      ]);

    setKeyHolder(keyRes.data);
    setKeyHistory(keyHistoryRes.data);
    setEvents(eventsRes.data);
    setAttendances(attRes.data);
    setMembers(membersRes.data);
    setDirectMessages(dmRes.data);

    const anyError =
      keyRes.supabaseError ||
      eventsRes.supabaseError ||
      attRes.supabaseError ||
      membersRes.supabaseError ||
      dmRes.supabaseError;
    setSupabaseError(anyError || null);

    if (
      keyRes.source === 'supabase' &&
      eventsRes.source === 'supabase' &&
      attRes.source === 'supabase' &&
      membersRes.source === 'supabase' &&
      dmRes.source === 'supabase'
    ) {
      setDataSource('supabase');
    } else {
      setDataSource('local_demo');
    }

    setSelectedEventId((prev) => {
      if (prev && eventsRes.data.some((e) => e.id === prev)) return prev;
      const now = Date.now();
      const firstUpcoming = eventsRes.data.find((e) => {
        const ms = new Date(e.event_date).getTime();
        return Number.isNaN(ms) || ms >= now;
      });
      return firstUpcoming?.id || eventsRes.data[0]?.id || null;
    });

    setIsLoading(false);
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Automatically sync LINE-authenticated users into the club member directory
  useEffect(() => {
    if (isLoading || currentUser.mode !== 'liff') return;
    const existing = members.find(
      (m) => m.line_user_id === currentUser.userId
    );
    if (
      !existing ||
      existing.display_name !== currentUser.displayName ||
      existing.picture_url !== (currentUser.pictureUrl || null)
    ) {
      upsertMember({
        line_user_id: currentUser.userId,
        display_name: currentUser.displayName,
        picture_url: currentUser.pictureUrl || null,
        role: existing?.role || '部員',
        bio: existing?.bio || '',
      }).then((res) => {
        setMembers((prev) => {
          const idx = prev.findIndex(
            (m) => m.line_user_id === res.data.line_user_id
          );
          return idx >= 0
            ? prev.map((m, i) => (i === idx ? res.data : m))
            : [res.data, ...prev];
        });
      });
    }
  }, [isLoading, currentUser, members]);

  // Supabase Realtime sync for live updates and incoming DM alerts
  useEffect(() => {
    const client = supabase;
    if (!client || dataSource !== 'supabase') return;

    const channel = client
      .channel('circlelink-live-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'key_holder' },
        () => {
          fetchKeyHolder().then((res) => setKeyHolder(res.data));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'key_history' },
        () => {
          fetchKeyHistory().then((res) => setKeyHistory(res.data));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'events' },
        () => {
          fetchEvents().then((res) => setEvents(res.data));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'attendances' },
        () => {
          fetchAllAttendances().then((res) => setAttendances(res.data));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'members' },
        () => {
          fetchMembers().then((res) => setMembers(res.data));
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'direct_messages' },
        (payload) => {
          const row = payload.new as Record<string, unknown>;
          if (!row || !row.id) return;
          const incoming: DirectMessage = {
            id: String(row.id),
            sender_id: String(row.sender_id),
            sender_name: String(row.sender_name || ''),
            receiver_id: String(row.receiver_id),
            receiver_name: String(row.receiver_name || ''),
            body: String(row.body || ''),
            created_at: String(row.created_at || new Date().toISOString()),
          };
          setDirectMessages((prev) => {
            if (prev.some((m) => m.id === incoming.id)) return prev;
            return [...prev, incoming];
          });
          handleIncomingDmNotification(incoming);
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [dataSource, handleIncomingDmNotification]);

  // Cross-tab storage listener so multi-tab guest testing triggers real DM notifications
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'circlelink_demo_direct_messages_v1' && e.newValue) {
        try {
          const updated = JSON.parse(e.newValue) as DirectMessage[];
          setDirectMessages((prev) => {
            const prevIds = new Set(prev.map((m) => m.id));
            const newMsgs = updated.filter((m) => !prevIds.has(m.id));
            for (const msg of newMsgs) {
              handleIncomingDmNotification(msg);
            }
            return updated;
          });
        } catch {
          // ignore malformed storage
        }
      }
      if (e.key === 'circlelink_demo_key_holder_v1' && e.newValue) {
        try {
          setKeyHolder(JSON.parse(e.newValue) as KeyHolder);
        } catch {
          // ignore malformed storage
        }
      }
      if (e.key === 'circlelink_demo_key_history_v1' && e.newValue) {
        try {
          setKeyHistory(JSON.parse(e.newValue) as KeyHistoryEntry[]);
        } catch {
          // ignore malformed storage
        }
      }
      if (e.key === 'circlelink_dm_read_at_v1') {
        setDmReadAtMap(loadDmReadAtMap());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [handleIncomingDmNotification]);

  // Scheduled event reminder check
  useEffect(() => {
    const checkDueReminders = () => {
      const now = Date.now();
      for (const evt of events) {
        const pref = remindersByEvent[evt.id];
        if (!pref) continue;
        if (triggeredReminderEventIds.includes(evt.id)) continue;

        const remindAtMs = new Date(pref.remindAt).getTime();
        const eventMs = new Date(evt.event_date).getTime();

        if (
          !Number.isNaN(remindAtMs) &&
          now >= remindAtMs &&
          now <= eventMs + 3600000
        ) {
          setTriggeredReminderEventIds((prev) => [...prev, evt.id]);
          setActiveAlertEvent(evt);

          if (
            typeof Notification !== 'undefined' &&
            Notification.permission === 'granted'
          ) {
            const parts = formatEventDateParts(evt.event_date);
            new Notification(`${BASE_DOCUMENT_TITLE} リマインド: ${evt.title}`, {
              body: `${parts.fullText} · ${evt.location}`,
            });
          }
          break;
        }
      }
    };

    checkDueReminders();
    const timer = window.setInterval(checkDueReminders, 30000);
    return () => window.clearInterval(timer);
  }, [events, remindersByEvent, triggeredReminderEventIds]);

  const unreadCountByPartner = useMemo(
    () =>
      getUnreadCountByPartner(directMessages, currentUser.userId, dmReadAtMap),
    [directMessages, currentUser.userId, dmReadAtMap]
  );

  const totalUnreadCount = useMemo(
    () =>
      Object.values(unreadCountByPartner).reduce((sum, count) => sum + count, 0),
    [unreadCountByPartner]
  );

  // Reflect unread DM count in browser tab title
  useEffect(() => {
    document.title =
      totalUnreadCount > 0
        ? `(${totalUnreadCount}) ${BASE_DOCUMENT_TITLE}`
        : BASE_DOCUMENT_TITLE;
  }, [totalUnreadCount]);

  // Clear incoming top alert when switching to an identity where it's no longer relevant
  useEffect(() => {
    if (incomingDmAlert && incomingDmAlert.receiver_id !== currentUser.userId) {
      setIncomingDmAlert(null);
    }
  }, [currentUser.userId, incomingDmAlert]);

  const attendancesByEvent = useMemo(() => {
    const grouped: Record<string, AttendanceRecord[]> = {};
    for (const row of attendances) {
      if (!grouped[row.event_id]) {
        grouped[row.event_id] = [];
      }
      grouped[row.event_id].push(row);
    }
    return grouped;
  }, [attendances]);

  // Merge registered members with any names appearing in attendances, keyHolder, or DMs
  const mergedMembers = useMemo(() => {
    const map = new Map<string, ClubMember>();
    for (const m of members) {
      map.set(m.line_user_id, m);
    }
    for (const att of attendances) {
      if (!map.has(att.line_user_id)) {
        map.set(att.line_user_id, {
          line_user_id: att.line_user_id,
          display_name: att.user_name,
          picture_url: att.picture_url || null,
          role: '部員',
          bio: '',
          last_seen_at: att.updated_at,
        });
      }
    }
    if (
      keyHolder &&
      keyHolder.line_user_id !== 'init' &&
      !map.has(keyHolder.line_user_id)
    ) {
      map.set(keyHolder.line_user_id, {
        line_user_id: keyHolder.line_user_id,
        display_name: keyHolder.holder_name,
        picture_url: null,
        role: '部員',
        bio: '',
        last_seen_at: keyHolder.updated_at,
      });
    }
    for (const dm of directMessages) {
      if (!map.has(dm.sender_id)) {
        map.set(dm.sender_id, {
          line_user_id: dm.sender_id,
          display_name: dm.sender_name,
          picture_url: null,
          role: '部員',
          bio: '',
          last_seen_at: dm.created_at,
        });
      }
      if (!map.has(dm.receiver_id)) {
        map.set(dm.receiver_id, {
          line_user_id: dm.receiver_id,
          display_name: dm.receiver_name,
          picture_url: null,
          role: '部員',
          bio: '',
          last_seen_at: dm.created_at,
        });
      }
    }
    return Array.from(map.values());
  }, [members, attendances, keyHolder, directMessages]);

  const selectedEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId) || null,
    [events, selectedEventId]
  );

  const selectedEventAttendances = useMemo(
    () => (selectedEventId ? attendancesByEvent[selectedEventId] || [] : []),
    [attendancesByEvent, selectedEventId]
  );

  const selectedPartner = useMemo(() => {
    if (!selectedMemberId) return null;
    return (
      mergedMembers.find((m) => m.line_user_id === selectedMemberId) || null
    );
  }, [mergedMembers, selectedMemberId]);

  const handleToggleBrowserNotify = async () => {
    if (typeof Notification === 'undefined') {
      setNotificationPermission('unsupported');
      return;
    }

    if (Notification.permission === 'default') {
      try {
        const perm = await Notification.requestPermission();
        setNotificationPermission(perm);
        if (perm === 'granted') {
          setBrowserNotifyEnabled(true);
          saveBrowserNotifyEnabled(true);
          showNotice('新着DMのブラウザ通知をONにしました');
        }
      } catch {
        // ignore prompt errors
      }
      return;
    }

    if (Notification.permission === 'denied') {
      setNotificationPermission('denied');
      showNotice('ブラウザ設定から通知を許可するとデスクトップ通知が届きます');
      return;
    }

    const next = !browserNotifyEnabled;
    setBrowserNotifyEnabled(next);
    saveBrowserNotifyEnabled(next);
    showNotice(
      next
        ? '新着DMのブラウザ通知をONにしました'
        : '新着DMのブラウザ通知をOFFにしました'
    );
  };

  const handleClaimKey = async () => {
    setIsClaimingKey(true);
    const result = await claimKeyHolder(currentUser);
    setKeyHolder(result.data);
    setKeyHistory((prev) =>
      [result.historyEntry, ...prev.filter((h) => h.id !== result.historyEntry.id)].slice(
        0,
        50
      )
    );
    if (result.supabaseError) {
      setSupabaseError(result.supabaseError);
    }
    setIsClaimingKey(false);
    showNotice(`${currentUser.displayName} さんがカギを受け取りました`);
  };

  const handleReturnKey = async () => {
    setIsReturningKey(true);
    const result = await returnKeyHolder(currentUser, keyHolder);
    setKeyHolder(result.data);
    setKeyHistory((prev) =>
      [result.historyEntry, ...prev.filter((h) => h.id !== result.historyEntry.id)].slice(
        0,
        50
      )
    );
    if (result.supabaseError) {
      setSupabaseError(result.supabaseError);
    }
    setIsReturningKey(false);
    showNotice('カギを返却しました（鍵を持っている人はいません）');
  };

  const handleSelectEvent = (eventId: string) => {
    setSelectedEventId(eventId);
    setMobileView('detail');
  };

  const handleCreateEvent = async (input: {
    title: string;
    event_date: string;
    location: string;
    response_deadline?: string | null;
  }): Promise<boolean> => {
    setIsCreatingEvent(true);
    const result = await createEvent(input);
    setEvents((prev) =>
      [...prev, result.data].sort(
        (a, b) =>
          new Date(a.event_date).getTime() - new Date(b.event_date).getTime()
      )
    );
    setSelectedEventId(result.data.id);
    setMobileView('detail');
    if (result.supabaseError) {
      setSupabaseError(result.supabaseError);
    }
    setIsCreatingEvent(false);
    showNotice(`「${result.data.title}」を作成しました`);
    return true;
  };

  const handleUpdateEvent = async (
    eventId: string,
    input: {
      title: string;
      event_date: string;
      location: string;
      response_deadline?: string | null;
    }
  ): Promise<boolean> => {
    setIsUpdatingEvent(true);
    const result = await updateEvent(eventId, input);
    setEvents((prev) =>
      prev
        .map((evt) => (evt.id === eventId ? result.data : evt))
        .sort(
          (a, b) =>
            new Date(a.event_date).getTime() - new Date(b.event_date).getTime()
        )
    );

    const existingReminder = remindersByEvent[eventId];
    if (existingReminder) {
      const updatedPref: EventReminderPreference = {
        ...existingReminder,
        remindAt: computeReminderTimestamp(
          result.data.event_date,
          existingReminder.leadTime
        ),
      };
      setRemindersByEvent(saveReminderPreference(updatedPref, eventId));
    }

    if (result.supabaseError) {
      setSupabaseError(result.supabaseError);
    }
    setIsUpdatingEvent(false);
    showNotice(`「${result.data.title}」を更新しました`);
    return true;
  };

  const handleDeleteEvent = async (eventId: string): Promise<boolean> => {
    setIsDeletingEvent(true);
    const targetTitle =
      events.find((e) => e.id === eventId)?.title || 'イベント';
    const result = await deleteEvent(eventId);

    const remaining = events.filter((e) => e.id !== eventId);
    setEvents(remaining);
    setAttendances((prev) => prev.filter((a) => a.event_id !== eventId));
    setRemindersByEvent(saveReminderPreference(null, eventId));
    const now = Date.now();
    const nextUpcoming = remaining.find((e) => {
      const ms = new Date(e.event_date).getTime();
      return Number.isNaN(ms) || ms >= now;
    });
    setSelectedEventId(nextUpcoming?.id || remaining[0]?.id || null);
    setMobileView('list');

    if (activeAlertEvent?.id === eventId) {
      setActiveAlertEvent(null);
    }
    if (result.supabaseError) {
      setSupabaseError(result.supabaseError);
    }
    setIsDeletingEvent(false);
    showNotice(`「${targetTitle}」を削除しました`);
    return true;
  };

  const handleSetReminder = (
    eventId: string,
    leadTime: ReminderLeadTime | null
  ) => {
    const targetEvent = events.find((e) => e.id === eventId);
    if (!leadTime || !targetEvent) {
      setRemindersByEvent(saveReminderPreference(null, eventId));
      setTriggeredReminderEventIds((prev) => prev.filter((id) => id !== eventId));
      showNotice('リマインド予約を解除しました');
      return;
    }

    const pref: EventReminderPreference = {
      eventId,
      leadTime,
      remindAt: computeReminderTimestamp(targetEvent.event_date, leadTime),
      createdAt: new Date().toISOString(),
    };
    setRemindersByEvent(saveReminderPreference(pref, eventId));
    setTriggeredReminderEventIds((prev) => prev.filter((id) => id !== eventId));
    showNotice(`「${targetEvent.title}」のリマインドを予約しました`);
  };

  const handleSubmitAttendance = async (input: {
    event_id: string;
    status: AttendanceStatus;
    note: string;
  }): Promise<boolean> => {
    setIsSubmittingAttendance(true);
    const result = await upsertAttendance({
      event_id: input.event_id,
      user: currentUser,
      status: input.status,
      note: input.note,
    });

    setAttendances((prev) => {
      const idx = prev.findIndex(
        (item) =>
          item.event_id === result.data.event_id &&
          item.line_user_id === result.data.line_user_id
      );
      if (idx >= 0) {
        return prev.map((item, i) => (i === idx ? result.data : item));
      }
      return [result.data, ...prev];
    });

    if (result.supabaseError) {
      setSupabaseError(result.supabaseError);
    }
    setIsSubmittingAttendance(false);
    showNotice(`出欠を「${result.data.status}」で登録しました`);
    return true;
  };

  const handleSelectMember = useCallback(
    (memberId: string) => {
      setSelectedMemberId(memberId);
      setMobileDmView('chat');
      setDmReadAtMap(markThreadRead(currentUser.userId, memberId));
      if (incomingDmAlert?.sender_id === memberId) {
        setIncomingDmAlert(null);
      }
    },
    [currentUser.userId, incomingDmAlert?.sender_id]
  );

  const handleOpenDmFromAlert = (senderId: string) => {
    handleSelectMember(senderId);
    const target = document.getElementById('direct-messages');
    target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleSaveMemberProfile = async (input: {
    line_user_id: string;
    display_name: string;
    picture_url?: string | null;
    role: string;
    bio: string;
  }): Promise<boolean> => {
    setIsSavingMember(true);
    const result = await upsertMember(input);
    setMembers((prev) => {
      const idx = prev.findIndex(
        (m) => m.line_user_id === result.data.line_user_id
      );
      return idx >= 0
        ? prev.map((m, i) => (i === idx ? result.data : m))
        : [result.data, ...prev];
    });
    if (result.supabaseError) {
      setSupabaseError(result.supabaseError);
    }
    setIsSavingMember(false);
    showNotice(`「${result.data.display_name}」を名簿に保存しました`);
    return true;
  };

  const handleSendDirectMessage = async (input: {
    receiver: ClubMember;
    body: string;
  }): Promise<boolean> => {
    setIsSendingDm(true);
    const result = await sendDirectMessage({
      sender: currentUser,
      receiver: input.receiver,
      body: input.body,
    });

    setDirectMessages((prev) =>
      prev.some((m) => m.id === result.data.id) ? prev : [...prev, result.data]
    );
    setDmReadAtMap(
      markThreadRead(currentUser.userId, input.receiver.line_user_id)
    );
    if (result.supabaseError) {
      setSupabaseError(result.supabaseError);
    }
    setIsSendingDm(false);
    return true;
  };

  const handleConfirmWithdraw = async () => {
    setIsWithdrawing(true);
    setWithdrawError(null);

    const result = await withdrawFromClub(currentUser);
    if (result.supabaseError && dataSource === 'supabase') {
      setWithdrawError(`削除処理中にエラーが発生しました: ${result.supabaseError}`);
      setIsWithdrawing(false);
      return;
    }

    setAttendances((prev) =>
      prev.filter((a) => a.line_user_id !== currentUser.userId)
    );
    setMembers((prev) =>
      prev.filter((m) => m.line_user_id !== currentUser.userId)
    );
    setDirectMessages((prev) =>
      prev.filter(
        (dm) =>
          dm.sender_id !== currentUser.userId &&
          dm.receiver_id !== currentUser.userId
      )
    );
    if (result.data.keyReset || keyHolder?.line_user_id === currentUser.userId) {
      setKeyHolder({
        id: 1,
        holder_name: '未設定',
        line_user_id: 'init',
        updated_at: new Date().toISOString(),
      });
    }
    setKeyHistory((prev) =>
      prev.filter(
        (entry) =>
          entry.line_user_id !== currentUser.userId &&
          entry.actor_id !== currentUser.userId
      )
    );
    if (selectedMemberId === currentUser.userId) {
      setSelectedMemberId(null);
    }
    setIncomingDmAlert(null);

    logoutLine();
    setIsWithdrawing(false);
    setIsWithdrawModalOpen(false);
    setIsWithdrawnComplete(true);
  };

  if (isWithdrawnComplete) {
    return (
      <WithdrawCompleteView
        onReturnToApp={() => {
          setIsWithdrawnComplete(false);
          loadAllData();
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FDF8F6] text-[#2B2523]">
      {/* Top Navigation Bar (Strict 3-Zone Contract) */}
      <header className="sticky top-0 z-30 bg-[#FFFDFC]/95 backdrop-blur-md border-b border-[#EFE3DD]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          <a
            href="#key-status"
            className="font-cute text-base sm:text-lg font-bold tracking-tight text-[#2B2523] whitespace-nowrap shrink-0 inline-flex items-center gap-2"
          >
            <span
              aria-hidden="true"
              className="h-7 w-7 rounded-xl bg-[#FFF0ED] border border-[#F5D5CE] flex items-center justify-center shrink-0"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none">
                <path
                  d="M4 6.5C4 5.4 4.9 4.5 6 4.5H11C11.6 4.5 12 4.9 12 5.5V19C12 18.2 11.2 17.5 10.2 17.5H6C4.9 17.5 4 16.6 4 15.5V6.5Z"
                  fill="#FFE4E6"
                  stroke="#E11D48"
                  strokeWidth="1.7"
                />
                <path
                  d="M20 6.5C20 5.4 19.1 4.5 18 4.5H13C12.4 4.5 12 4.9 12 5.5V19C12 18.2 12.8 17.5 13.8 17.5H18C19.1 17.5 20 16.6 20 15.5V6.5Z"
                  fill="#FFFFFF"
                  stroke="#E11D48"
                  strokeWidth="1.7"
                />
              </svg>
            </span>
            <span>文芸サークル　メンバーアプリ</span>
          </a>

          <nav
            aria-label="セクション移動"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#6E605C]"
          >
            <a
              href="#key-status"
              className="hover:text-[#2B2523] transition-colors whitespace-nowrap shrink-0"
            >
              カギ管理
            </a>
            <a
              href="#events-list"
              className="hover:text-[#2B2523] transition-colors whitespace-nowrap shrink-0"
            >
              イベント一覧
            </a>
            <a
              href="#attendance-section"
              className="hover:text-[#2B2523] transition-colors whitespace-nowrap shrink-0"
            >
              出欠回答
            </a>
            <a
              href="#members-directory"
              className={`hover:text-[#2B2523] transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                totalUnreadCount > 0 ? 'font-bold text-rose-600' : ''
              }`}
            >
              部員名簿・DM{totalUnreadCount > 0 ? ` (${totalUnreadCount})` : ''}
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setIsSetupModalOpen(true)}
              className="min-h-[40px] px-3.5 py-2 rounded-2xl border border-[#EFE3DD] bg-white hover:bg-[#FDF5F2] text-xs font-semibold text-[#5C514E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              連携設定・SQL
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-6">
        {/* Live Incoming DM Notification Banner */}
        {incomingDmAlert && (
          <div
            role="alert"
            className="bg-[#FFF2EF] border border-rose-200 rounded-3xl px-5 py-3.5 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <MessageCircle className="h-5 w-5 text-rose-500 shrink-0" />
              <div className="min-w-0">
                <p className="font-cute text-sm font-bold text-[#2B2523] truncate">
                  {incomingDmAlert.sender_name}さんからチャットが届きました
                </p>
                <p className="text-xs text-[#5C514E] truncate">
                  {incomingDmAlert.body}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleOpenDmFromAlert(incomingDmAlert.sender_id)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                返信する
              </button>
              <button
                type="button"
                onClick={() => setIncomingDmAlert(null)}
                aria-label="DM通知を閉じる"
                className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#7C6F6B] hover:bg-rose-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Scheduled Event Reminder Alert Banner */}
        {activeAlertEvent && (
          <div
            role="alert"
            className="bg-[#FFF5E6] border border-[#F5DCB8] rounded-3xl px-5 py-3.5 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <BellRing className="h-5 w-5 text-amber-600 shrink-0" />
              <div className="min-w-0">
                <p className="font-cute text-sm font-bold text-[#2B2523] truncate">
                  まもなく開催：{activeAlertEvent.title}
                </p>
                <p className="text-xs text-[#6E605C] font-mono tabular-nums truncate">
                  {formatEventDateParts(activeAlertEvent.event_date).fullText} ·{' '}
                  {activeAlertEvent.location}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  handleSelectEvent(activeAlertEvent.id);
                  setActiveAlertEvent(null);
                }}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                詳細を開く
              </button>
              <button
                type="button"
                onClick={() => setActiveAlertEvent(null)}
                aria-label="通知を閉じる"
                className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#7C6F6B] hover:bg-amber-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Top Focal Anchor: Clubroom Key Status */}
        <KeyHolderBanner
          keyHolder={keyHolder}
          keyHistory={keyHistory}
          clubMembers={mergedMembers}
          currentUser={currentUser}
          isLoading={isLoading}
          isClaiming={isClaimingKey}
          isReturning={isReturningKey}
          onClaimKey={handleClaimKey}
          onReturnKey={handleReturnKey}
        />

        {/* Identity & Test Guest Mode Bar */}
        <GuestIdentityBar
          currentUser={currentUser}
          guestName={guestName}
          liffState={liffState}
          liffNote={liffNote}
          forceGuestMode={forceGuestMode}
          canSwitchToLiff={canSwitchToLiff}
          canLoginWithLine={canLoginWithLine}
          onUpdateGuestName={updateGuestName}
          onToggleForceGuest={setForceGuestMode}
          onLoginWithLine={loginWithLine}
          onOpenWithdraw={() => {
            setWithdrawError(null);
            setIsWithdrawModalOpen(true);
          }}
        />

        {/* Workspace Header Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#7C6F6B] px-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>
              データ保存:{' '}
              <strong className="font-semibold text-[#4A3F3D]">
                {dataSource === 'supabase'
                  ? 'Supabase 接続中'
                  : 'ローカルテスト保存'}
              </strong>
            </span>
            {noticeMessage && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  role="status"
                  className="font-semibold text-emerald-700"
                >
                  {noticeMessage}
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={loadAllData}
            className="min-h-[36px] px-2.5 py-1 rounded-xl hover:bg-[#F3E7E2] text-[#6E605C] hover:text-[#2B2523] inline-flex items-center gap-1.5 font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>再読み込み</span>
          </button>
        </div>

        {/* Master-Detail Events & Attendance Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div
            className={`lg:col-span-5 ${
              mobileView === 'detail' ? 'hidden lg:block' : 'block'
            }`}
          >
            <EventSidebar
              events={events}
              selectedEventId={selectedEventId}
              attendancesByEvent={attendancesByEvent}
              remindersByEvent={remindersByEvent}
              currentUser={currentUser}
              isLoading={isLoading}
              isCreating={isCreatingEvent}
              onSelectEvent={handleSelectEvent}
              onCreateEvent={handleCreateEvent}
            />
          </div>

          <div
            className={`lg:col-span-7 ${
              mobileView === 'list' ? 'hidden lg:block' : 'block'
            }`}
          >
            <EventDetailPanel
              event={selectedEvent}
              attendances={selectedEventAttendances}
              clubMembers={members}
              keyHolder={keyHolder}
              currentUser={currentUser}
              savedReminder={
                selectedEvent ? remindersByEvent[selectedEvent.id] || null : null
              }
              isSubmitting={isSubmittingAttendance}
              isUpdatingEvent={isUpdatingEvent}
              isDeletingEvent={isDeletingEvent}
              onBackToList={() => setMobileView('list')}
              onSubmitAttendance={handleSubmitAttendance}
              onUpdateEvent={handleUpdateEvent}
              onDeleteEvent={handleDeleteEvent}
              onSetReminder={handleSetReminder}
            />
          </div>
        </div>

        {/* Member Directory & 1-on-1 Direct Messaging Workspace */}
        <div className="pt-2 space-y-3">
          <div className="px-1 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-cute text-lg font-bold text-[#2B2523]">
                所属部員 ＆ 個人メッセージ
                {totalUnreadCount > 0 && (
                  <span className="ml-2 text-sm font-bold text-rose-600 tabular-nums">
                    （未読 {totalUnreadCount}件）
                  </span>
                )}
              </h2>
              <p className="text-xs text-[#7C6F6B] mt-0.5">
                サークルメンバーの確認と、1対1のやり取りができます
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div
              className={`lg:col-span-5 ${
                mobileDmView === 'chat' ? 'hidden lg:block' : 'block'
              }`}
            >
              <MemberDirectory
                members={mergedMembers}
                selectedMemberId={selectedPartner?.line_user_id || null}
                currentUser={currentUser}
                keyHolder={keyHolder}
                directMessages={directMessages}
                unreadCountByPartner={unreadCountByPartner}
                totalUnreadCount={totalUnreadCount}
                browserNotifyEnabled={browserNotifyEnabled}
                notificationPermission={notificationPermission}
                isLoading={isLoading}
                isSavingMember={isSavingMember}
                onSelectMember={handleSelectMember}
                onToggleBrowserNotify={handleToggleBrowserNotify}
                onSaveMemberProfile={handleSaveMemberProfile}
              />
            </div>

            <div
              className={`lg:col-span-7 ${
                mobileDmView === 'directory' ? 'hidden lg:block' : 'block'
              }`}
            >
              <DirectMessagePanel
                partner={selectedPartner}
                allMembers={mergedMembers}
                currentUser={currentUser}
                keyHolder={keyHolder}
                messages={directMessages}
                unreadCountByPartner={unreadCountByPartner}
                isSending={isSendingDm}
                onBackToMembers={() => setMobileDmView('directory')}
                onSelectPartner={handleSelectMember}
                onSendMessage={handleSendDirectMessage}
              />
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-[#EFE3DD] bg-white mt-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#7C6F6B]">
          <span>文芸サークル　メンバーアプリ — サークルカギ管理 ＆ 出欠確認</span>
          <button
            type="button"
            onClick={() => setIsSetupModalOpen(true)}
            className="hover:text-[#2B2523] underline underline-offset-2 cursor-pointer"
          >
            Supabase テーブル定義・環境変数を確認
          </button>
        </div>
      </footer>

      <SetupGuideModal
        isOpen={isSetupModalOpen}
        dataSource={dataSource}
        supabaseError={supabaseError}
        onClose={() => setIsSetupModalOpen(false)}
      />

      <WithdrawModal
        isOpen={isWithdrawModalOpen}
        currentUser={currentUser}
        isWithdrawing={isWithdrawing}
        errorMessage={withdrawError}
        onClose={() => setIsWithdrawModalOpen(false)}
        onConfirm={handleConfirmWithdraw}
      />
    </div>
  );
}
