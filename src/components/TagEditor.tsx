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
  photoId: string;
  onClose: () => void;
};

export default function TagEditor({ visible, photoId, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { getMeta, addTag, removeTag, allTags } = useLibrary();
  const [draft, setDraft] = useState('');

  const meta = getMeta(photoId);
  const suggestions = allTags.filter((t) => !meta.tags.includes(t));

  const submit = () => {
    const value = draft.trim();
    if (value) {
      addTag(photoId, value);
      setDraft('');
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
          <View style={styles.headerRow}>
            <Text style={styles.title}>標籤</Text>
            <Pressable hitSlop={12} onPress={onClose}>
              <Text style={styles.done}>完成</Text>
            </Pressable>
          </View>

          <Text style={styles.sectionLabel}>這張照片的標籤</Text>
          {meta.tags.length === 0 ? (
            <Text style={styles.empty}>尚未加入標籤</Text>
          ) : (
            <View style={styles.chipRow}>
              {meta.tags.map((tag) => (
                <Pressable
                  key={tag}
                  style={[styles.chip, styles.chipActive]}
                  onPress={() => removeTag(photoId, tag)}
                >
                  <Text style={styles.chipActiveText}>{tag}　✕</Text>
                </Pressable>
              ))}
            </View>
          )}

          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              placeholder="新增標籤…"
              placeholderTextColor="#9ca3af"
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={submit}
              returnKeyType="done"
              autoCapitalize="none"
            />
            <Pressable style={styles.addButton} onPress={submit}>
              <Text style={styles.addButtonText}>加入</Text>
            </Pressable>
          </View>

          {suggestions.length > 0 && (
            <>
              <Text style={styles.sectionLabel}>既有標籤</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                {suggestions.map((tag) => (
                  <Pressable
                    key={tag}
                    style={styles.chip}
                    onPress={() => addTag(photoId, tag)}
                  >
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
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
  done: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007aff',
  },
  sectionLabel: {
    fontSize: 13,
    color: '#6b7280',
    marginTop: 12,
    marginBottom: 8,
  },
  empty: {
    fontSize: 14,
    color: '#9ca3af',
    fontStyle: 'italic',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#f3f4f6',
    marginRight: 8,
    marginBottom: 8,
  },
  chipActive: {
    backgroundColor: '#007aff',
  },
  chipText: {
    fontSize: 14,
    color: '#374151',
  },
  chipActiveText: {
    fontSize: 14,
    color: 'white',
    fontWeight: '600',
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
});
