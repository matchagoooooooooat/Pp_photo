import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, AppStateStatus, StyleSheet, View } from 'react-native';

import { hasPasscode, setPasscode, verifyPasscode } from '../lib/passcode';
import PasscodePad from './PasscodePad';

type Phase = 'loading' | 'setup-first' | 'setup-confirm' | 'locked' | 'unlocked' | 'relock';

export default function LockGate({ children }: { children: React.ReactNode }) {
  const [phase, setPhase] = useState<Phase>('loading');
  const firstCode = useRef('');

  useEffect(() => {
    let mounted = true;
    hasPasscode().then((exists) => {
      if (mounted) {
        setPhase(exists ? 'locked' : 'setup-first');
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Re-lock whenever the app leaves the foreground.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'background' || state === 'inactive') {
        setPhase((p) => (p === 'unlocked' ? 'relock' : p));
      }
    });
    return () => sub.remove();
  }, []);

  // Resolve the transient 'relock' marker into a real locked state, but only
  // if a passcode is actually set (otherwise stay unlocked).
  useEffect(() => {
    if (phase === 'relock') {
      hasPasscode().then((exists) => setPhase(exists ? 'locked' : 'unlocked'));
    }
  }, [phase]);

  const handleFirst = useCallback((code: string) => {
    firstCode.current = code;
    setPhase('setup-confirm');
    return true;
  }, []);

  const handleConfirm = useCallback(async (code: string) => {
    if (code !== firstCode.current) {
      return false;
    }
    await setPasscode(code);
    setPhase('unlocked');
    return true;
  }, []);

  const handleUnlock = useCallback(async (code: string) => {
    const ok = await verifyPasscode(code);
    if (ok) {
      setPhase('unlocked');
    }
    return ok;
  }, []);

  if (phase === 'loading' || phase === 'relock') {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color="white" />
      </View>
    );
  }

  if (phase === 'setup-first') {
    return (
      <PasscodePad
        key="setup-first"
        title="設定密碼"
        subtitle="輸入 4 位數字密碼"
        onComplete={handleFirst}
      />
    );
  }

  if (phase === 'setup-confirm') {
    return (
      <PasscodePad
        key="setup-confirm"
        title="再次輸入密碼"
        subtitle="確認你的 4 位數字密碼"
        onComplete={handleConfirm}
        onCancel={() => setPhase('setup-first')}
      />
    );
  }

  if (phase === 'locked') {
    return (
      <PasscodePad key="locked" title="輸入密碼" subtitle="解鎖你的相簿" onComplete={handleUnlock} />
    );
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0b0b0c',
  },
});
