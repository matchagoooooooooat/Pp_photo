import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { PASSCODE_LENGTH } from '../lib/passcode';

type Props = {
  title: string;
  subtitle?: string;
  /**
   * Called when the user has entered a full code.
   * Return `true` to accept (parent will navigate away), or `false` to
   * reject — the pad shakes and clears so the user can try again.
   */
  onComplete: (code: string) => Promise<boolean> | boolean;
  /** Optional cancel handler; shows a "取消" button when provided. */
  onCancel?: () => void;
};

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];

export default function PasscodePad({ title, subtitle, onComplete, onCancel }: Props) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const shake = useSharedValue(0);

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shake.value }],
  }));

  useEffect(() => {
    if (code.length !== PASSCODE_LENGTH || busy) {
      return;
    }
    let cancelled = false;
    setBusy(true);
    Promise.resolve(onComplete(code))
      .then((ok) => {
        if (cancelled) {
          return;
        }
        if (!ok) {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          shake.value = withSequence(
            withTiming(-10, { duration: 50 }),
            withTiming(10, { duration: 50 }),
            withTiming(-8, { duration: 50 }),
            withTiming(8, { duration: 50 }),
            withTiming(0, { duration: 50 })
          );
        }
        // Always clear so the pad is ready for the next entry/step
        // (e.g. moving from "set passcode" to "confirm passcode").
        setCode('');
      })
      .finally(() => {
        if (!cancelled) {
          setBusy(false);
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const press = (key: string) => {
    if (busy) {
      return;
    }
    void Haptics.selectionAsync();
    if (key === 'del') {
      setCode((c) => c.slice(0, -1));
    } else if (key && code.length < PASSCODE_LENGTH) {
      setCode((c) => (c.length < PASSCODE_LENGTH ? c + key : c));
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.top}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}

        <Animated.View style={[styles.dots, shakeStyle]}>
          {Array.from({ length: PASSCODE_LENGTH }).map((_, i) => (
            <View key={i} style={[styles.dot, i < code.length && styles.dotFilled]} />
          ))}
        </Animated.View>
      </View>

      <View style={styles.pad}>
        {KEYS.map((key, i) => {
          if (key === '') {
            return <View key={i} style={styles.key} />;
          }
          return (
            <Pressable
              key={i}
              style={({ pressed }) => [styles.key, pressed && key !== 'del' && styles.keyPressed]}
              onPress={() => press(key)}
            >
              {key === 'del' ? (
                <Text style={styles.keyDelete}>⌫</Text>
              ) : (
                <Text style={styles.keyText}>{key}</Text>
              )}
            </Pressable>
          );
        })}
      </View>

      {onCancel ? (
        <Pressable style={styles.cancel} onPress={onCancel} hitSlop={12}>
          <Text style={styles.cancelText}>取消</Text>
        </Pressable>
      ) : (
        <View style={styles.cancel} />
      )}
    </View>
  );
}

const KEY_SIZE = 74;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 48,
    backgroundColor: '#0b0b0c',
  },
  top: {
    alignItems: 'center',
    marginTop: 24,
  },
  title: {
    color: 'white',
    fontSize: 20,
    fontWeight: '600',
  },
  subtitle: {
    color: '#9ca3af',
    fontSize: 14,
    marginTop: 8,
  },
  dots: {
    flexDirection: 'row',
    gap: 20,
    marginTop: 36,
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: 'white',
  },
  dotFilled: {
    backgroundColor: 'white',
  },
  pad: {
    width: KEY_SIZE * 3 + 48,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 16,
  },
  key: {
    width: KEY_SIZE,
    height: KEY_SIZE,
    borderRadius: KEY_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyPressed: {
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  keyText: {
    color: 'white',
    fontSize: 32,
    fontWeight: '400',
  },
  keyDelete: {
    color: 'white',
    fontSize: 26,
  },
  cancel: {
    height: 24,
    justifyContent: 'center',
  },
  cancelText: {
    color: '#0a84ff',
    fontSize: 16,
  },
});
