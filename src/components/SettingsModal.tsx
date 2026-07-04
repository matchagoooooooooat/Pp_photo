import React, { useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { clearPasscode, setPasscode, verifyPasscode } from '../lib/passcode';
import PasscodePad from './PasscodePad';

type Props = {
  visible: boolean;
  onClose: () => void;
};

type Step = 'menu' | 'verify-old' | 'new' | 'confirm-new';

export default function SettingsModal({ visible, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<Step>('menu');
  const [newCode, setNewCode] = useState('');

  const reset = () => {
    setStep('menu');
    setNewCode('');
  };

  const close = () => {
    reset();
    onClose();
  };

  const onRemove = () => {
    Alert.alert('移除密碼', '確定要移除密碼？下次開啟 App 將不需要輸入密碼。', [
      { text: '取消', style: 'cancel' },
      {
        text: '移除',
        style: 'destructive',
        onPress: async () => {
          await clearPasscode();
          close();
        },
      },
    ]);
  };

  const renderPad = () => {
    if (step === 'verify-old') {
      return (
        <PasscodePad
          key="verify-old"
          title="輸入目前的密碼"
          onCancel={reset}
          onComplete={async (code) => {
            const ok = await verifyPasscode(code);
            if (ok) {
              setStep('new');
            }
            return ok;
          }}
        />
      );
    }
    if (step === 'new') {
      return (
        <PasscodePad
          key="new"
          title="設定新密碼"
          subtitle="輸入 4 位數字密碼"
          onCancel={reset}
          onComplete={(code) => {
            setNewCode(code);
            setStep('confirm-new');
            return true;
          }}
        />
      );
    }
    if (step === 'confirm-new') {
      return (
        <PasscodePad
          key="confirm-new"
          title="再次輸入新密碼"
          onCancel={() => setStep('new')}
          onComplete={async (code) => {
            if (code !== newCode) {
              return false;
            }
            await setPasscode(code);
            Alert.alert('完成', '密碼已更新。');
            close();
            return true;
          }}
        />
      );
    }
    return null;
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={close}>
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Pressable hitSlop={12} onPress={close}>
            <Text style={styles.headerButton}>完成</Text>
          </Pressable>
          <Text style={styles.headerTitle}>設定</Text>
          <View style={{ width: 44 }} />
        </View>

        {step === 'menu' ? (
          <View style={styles.menu}>
            <Text style={styles.sectionLabel}>密碼</Text>
            <Pressable style={styles.row} onPress={() => setStep('verify-old')}>
              <Text style={styles.rowText}>變更密碼</Text>
              <Text style={styles.rowChevron}>›</Text>
            </Pressable>
            <Pressable style={styles.row} onPress={onRemove}>
              <Text style={[styles.rowText, styles.danger]}>移除密碼</Text>
              <Text style={styles.rowChevron}>›</Text>
            </Pressable>
          </View>
        ) : (
          renderPad()
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0b0b0c',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerTitle: {
    color: 'white',
    fontSize: 17,
    fontWeight: '600',
  },
  headerButton: {
    color: '#0a84ff',
    fontSize: 16,
    width: 44,
  },
  menu: {
    paddingHorizontal: 16,
    paddingTop: 24,
  },
  sectionLabel: {
    color: '#9ca3af',
    fontSize: 13,
    marginBottom: 8,
    marginLeft: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1c1c1e',
    paddingHorizontal: 16,
    paddingVertical: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#2c2c2e',
  },
  rowText: {
    color: 'white',
    fontSize: 16,
  },
  danger: {
    color: '#ff453a',
  },
  rowChevron: {
    color: '#6b7280',
    fontSize: 22,
  },
});
