import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLibrary } from '../context/LibraryContext';

type Props = {
  visible: boolean;
  /** How many photos the tag will be applied to. */
  count: number;
  onApply: (tag: string) => void;
  onClose: () => void;
};

export default function BatchTagModal({ visible, count, onApply, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { allTags } = useLibrary();
  const [draft, setDraft] = useState('');

  const submit = (value: string) => {
    const tag = value.trim();
    if (tag) {
      onApply(tag);
      setDraft('');
      onClose();
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.sheetWrapper}
      >
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.handle} />
          <Text style={styles.title}>加入標籤到 {count} 張照片</Text>

          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              placeholder="輸入標籤…"
              placeholderTextColor="#9ca3af"
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={() => submit(draft)}
              returnKeyType="done"
              autoCapitalize="none"
              autoFocus
            />
            <Pressable style={styles.addButton} onPress={() => submit(draft)}>
              <Text style={styles.addButtonText}>加入</Text>
            </Pressable>
          </View>

          {allTags.length > 0 && (
            <>
              <Text style={styles.sectionLabel}>既有標籤</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                {allTags.map((tag) => (
                  <Pressable key={tag} style={styles.chip} onPress={() => submit(tag)}>
                    <Text style={styles.chipText}>＋ {tag}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheetWrapper: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: 'white',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#d1d5db',
    marginBottom: 16,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    gap: 8,
  },
  input: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    paddingHorizontal: 14,
    fontSize: 16,
    color: '#111827',
  },
  addButton: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 10,
    backgroundColor: '#007aff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  sectionLabel: {
    fontSize: 13,
    color: '#6b7280',
    marginTop: 20,
    marginBottom: 10,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#f3f4f6',
    marginRight: 8,
  },
  chipText: {
    fontSize: 14,
    color: '#374151',
  },
});
