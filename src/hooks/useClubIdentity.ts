import { useCallback, useEffect, useState } from 'react';
import liff from '@line/liff';
import type { UserIdentity } from '../types/club';

const GUEST_NAME_STORAGE_KEY = 'circlelink_guest_name_v1';
const DEFAULT_GUEST_NAME = 'ゲスト部員';

const PRESET_USER_IDS: Record<string, string> = {
  '高橋 颯太': 'demo_user_takahashi',
  '鈴木 結衣': 'demo_user_suzuki',
  '田中 蓮': 'demo_user_tanaka',
  '伊藤 美咲': 'demo_user_ito',
  '渡辺 翔': 'demo_user_watanabe',
  '佐藤 陽菜': 'guest_satohina',
};

function createGuestUserId(name: string): string {
  const normalized = name.trim() || DEFAULT_GUEST_NAME;
  if (PRESET_USER_IDS[normalized]) {
    return PRESET_USER_IDS[normalized];
  }
  let hash = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    hash = (hash * 31 + normalized.charCodeAt(i)) >>> 0;
  }
  return `guest_${hash.toString(36)}`;
}

function getStoredGuestName(): string {
  try {
    const saved = localStorage.getItem(GUEST_NAME_STORAGE_KEY);
    return saved && saved.trim() ? saved.trim() : DEFAULT_GUEST_NAME;
  } catch {
    return DEFAULT_GUEST_NAME;
  }
}

export type LiffConnectionState =
  | 'initializing'
  | 'liff_authenticated'
  | 'liff_logged_out'
  | 'guest_fallback';

export function useClubIdentity() {
  const [guestName, setGuestNameState] = useState<string>(() => getStoredGuestName());
  const [liffProfile, setLiffProfile] = useState<UserIdentity | null>(null);
  const [forceGuestMode, setForceGuestMode] = useState<boolean>(false);
  const [liffState, setLiffState] = useState<LiffConnectionState>('initializing');
  const [liffNote, setLiffNote] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const liffId = import.meta.env.VITE_LIFF_ID?.trim() || '';

    async function initLiff() {
      if (!liffId) {
        if (!active) return;
        setLiffState('guest_fallback');
        setLiffNote('VITE_LIFF_ID が未設定のため、テスト用ゲストモードで起動しました');
        return;
      }

      try {
        await liff.init({ liffId });
        if (!active) return;

        if (liff.isLoggedIn()) {
          const profile = await liff.getProfile();
          if (!active) return;
          setLiffProfile({
            userId: profile.userId,
            displayName: profile.displayName,
            pictureUrl: profile.pictureUrl,
            mode: 'liff',
          });
          setLiffState('liff_authenticated');
          setLiffNote(null);
        } else {
          setLiffState('liff_logged_out');
          setLiffNote('LINE未ログインのため、ゲストモードで操作できます');
        }
      } catch (err) {
        if (!active) return;
        const message = err instanceof Error ? err.message : 'LIFF初期化をスキップ';
        setLiffState('guest_fallback');
        setLiffNote(`LIFF外部環境としてゲストモードで動作中 (${message})`);
      }
    }

    initLiff();
    return () => {
      active = false;
    };
  }, []);

  const updateGuestName = useCallback((nextName: string) => {
    const cleaned = nextName.slice(0, 30);
    setGuestNameState(cleaned);
    try {
      if (cleaned.trim()) {
        localStorage.setItem(GUEST_NAME_STORAGE_KEY, cleaned.trim());
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const loginWithLine = useCallback(() => {
    const liffId = import.meta.env.VITE_LIFF_ID?.trim();
    if (!liffId) return;
    try {
      if (!liff.isLoggedIn()) {
        liff.login();
      }
    } catch {
      // ignore if outside LIFF context
    }
  }, []);

  const logoutLine = useCallback(() => {
    try {
      if (liff.isLoggedIn()) {
        liff.logout();
      }
    } catch {
      // ignore
    }
    setLiffProfile(null);
    setForceGuestMode(true);
    setLiffState('liff_logged_out');
  }, []);

  const effectiveGuestName = guestName.trim() || DEFAULT_GUEST_NAME;

  const currentUser: UserIdentity =
    liffProfile && !forceGuestMode
      ? liffProfile
      : {
          userId: createGuestUserId(effectiveGuestName),
          displayName: effectiveGuestName,
          mode: 'guest',
        };

  const canSwitchToLiff = Boolean(liffProfile);
  const canLoginWithLine = liffState === 'liff_logged_out' && Boolean(import.meta.env.VITE_LIFF_ID?.trim());

  return {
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
  };
}
