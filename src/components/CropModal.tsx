import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { saveCroppedIntoLibrary } from '../lib/photos';

const MIN_SIZE = 60;
const HANDLE = 30;

type Props = {
  uri: string;
  name: string;
  onClose: () => void;
  onSaved: () => void;
};

/**
 * A simple, lossless crop tool. It shows the photo fitted on screen with a
 * draggable / resizable rectangle (starting at 50% of the screen). On confirm
 * it crops with expo-image-manipulator and saves the result as a new PNG
 * (lossless) into the App's photo library — the original is untouched.
 */
export default function CropModal({ uri, name, onClose, onSaved }: Props) {
  const insets = useSafeAreaInsets();
  const { width: screenW, height: screenH } = useWindowDimensions();

  const [natSize, setNatSize] = useState<{ w: number; h: number } | null>(null);
  const [body, setBody] = useState<{ w: number; h: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const initialized = useRef(false);

  // Crop box, in coordinates relative to the body container.
  const boxX = useSharedValue(0);
  const boxY = useSharedValue(0);
  const boxW = useSharedValue(0);
  const boxH = useSharedValue(0);
  // Values captured at the start of each gesture.
  const sX = useSharedValue(0);
  const sY = useSharedValue(0);
  const sW = useSharedValue(0);
  const sH = useSharedValue(0);

  // Load the image's natural pixel dimensions.
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const ref = await ImageManipulator.manipulate(uri).renderAsync();
        if (mounted) {
          setNatSize({ w: ref.width, h: ref.height });
        }
      } catch (e) {
        console.warn('Failed to read image size', e);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [uri]);

  // The displayed image rectangle (contain-fit) inside the body container.
  const disp = useMemo(() => {
    if (!natSize || !body) {
      return null;
    }
    const aspect = natSize.w / natSize.h;
    let w = body.w;
    let h = body.w / aspect;
    if (h > body.h) {
      h = body.h;
      w = body.h * aspect;
    }
    const left = (body.w - w) / 2;
    const top = (body.h - h) / 2;
    return { left, top, w, h, right: left + w, bottom: top + h };
  }, [natSize, body]);

  // Initialise the crop box once we know both the image and layout.
  useEffect(() => {
    if (!disp || initialized.current) {
      return;
    }
    const w = Math.min(screenW * 0.5, disp.w);
    const h = Math.min(screenH * 0.5, disp.h);
    boxW.value = w;
    boxH.value = h;
    boxX.value = disp.left + (disp.w - w) / 2;
    boxY.value = disp.top + (disp.h - h) / 2;
    initialized.current = true;
  }, [disp, screenW, screenH, boxW, boxH, boxX, boxY]);

  const onBodyLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setBody({ w: width, h: height });
  };

  const gestures = useMemo(() => {
    if (!disp) {
      return null;
    }
    const { left, top, right, bottom } = disp;

    const capture = () => {
      'worklet';
      sX.value = boxX.value;
      sY.value = boxY.value;
      sW.value = boxW.value;
      sH.value = boxH.value;
    };

    const clampW = (v: number, lo: number, hi: number) => {
      'worklet';
      return Math.min(Math.max(v, lo), hi);
    };

    const move = Gesture.Pan()
      .onStart(capture)
      .onUpdate((e) => {
        boxX.value = clampW(sX.value + e.translationX, left, right - boxW.value);
        boxY.value = clampW(sY.value + e.translationY, top, bottom - boxH.value);
      });

    const tl = Gesture.Pan()
      .onStart(capture)
      .onUpdate((e) => {
        const nx = clampW(sX.value + e.translationX, left, sX.value + sW.value - MIN_SIZE);
        const ny = clampW(sY.value + e.translationY, top, sY.value + sH.value - MIN_SIZE);
        boxX.value = nx;
        boxW.value = sX.value + sW.value - nx;
        boxY.value = ny;
        boxH.value = sY.value + sH.value - ny;
      });

    const tr = Gesture.Pan()
      .onStart(capture)
      .onUpdate((e) => {
        const nRight = clampW(sX.value + sW.value + e.translationX, sX.value + MIN_SIZE, right);
        const ny = clampW(sY.value + e.translationY, top, sY.value + sH.value - MIN_SIZE);
        boxW.value = nRight - sX.value;
        boxY.value = ny;
        boxH.value = sY.value + sH.value - ny;
      });

    const bl = Gesture.Pan()
      .onStart(capture)
      .onUpdate((e) => {
        const nx = clampW(sX.value + e.translationX, left, sX.value + sW.value - MIN_SIZE);
        const nBottom = clampW(sY.value + sH.value + e.translationY, sY.value + MIN_SIZE, bottom);
        boxX.value = nx;
        boxW.value = sX.value + sW.value - nx;
        boxH.value = nBottom - sY.value;
      });

    const br = Gesture.Pan()
      .onStart(capture)
      .onUpdate((e) => {
        const nRight = clampW(sX.value + sW.value + e.translationX, sX.value + MIN_SIZE, right);
        const nBottom = clampW(sY.value + sH.value + e.translationY, sY.value + MIN_SIZE, bottom);
        boxW.value = nRight - sX.value;
        boxH.value = nBottom - sY.value;
      });

    return { move, tl, tr, bl, br };
  }, [disp, boxX, boxY, boxW, boxH, sX, sY, sW, sH]);

  const boxStyle = useAnimatedStyle(() => ({
    left: boxX.value,
    top: boxY.value,
    width: boxW.value,
    height: boxH.value,
  }));

  const maskTop = useAnimatedStyle(() => ({ height: boxY.value }));
  const maskBottom = useAnimatedStyle(() => ({ top: boxY.value + boxH.value }));
  const maskLeft = useAnimatedStyle(() => ({
    top: boxY.value,
    height: boxH.value,
    width: boxX.value,
  }));
  const maskRight = useAnimatedStyle(() => ({
    top: boxY.value,
    height: boxH.value,
    left: boxX.value + boxW.value,
  }));

  const onConfirm = async () => {
    if (!natSize || !disp || busy) {
      return;
    }
    setBusy(true);
    try {
      const relX = (boxX.value - disp.left) / disp.w;
      const relY = (boxY.value - disp.top) / disp.h;
      const relW = boxW.value / disp.w;
      const relH = boxH.value / disp.h;

      const originX = Math.max(0, Math.round(relX * natSize.w));
      const originY = Math.max(0, Math.round(relY * natSize.h));
      const width = Math.max(1, Math.min(natSize.w - originX, Math.round(relW * natSize.w)));
      const height = Math.max(1, Math.min(natSize.h - originY, Math.round(relH * natSize.h)));

      const context = ImageManipulator.manipulate(uri);
      context.crop({ originX, originY, width, height });
      const rendered = await context.renderAsync();
      // PNG is lossless, so the crop does not degrade image quality.
      const result = await rendered.saveAsync({ format: SaveFormat.PNG, compress: 1 });
      saveCroppedIntoLibrary(result.uri, name);
      onSaved();
      onClose();
    } catch (e) {
      console.warn('Crop failed', e);
      setBusy(false);
    }
  };

  const ready = !!disp && !!gestures;

  return (
    <View style={styles.root}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable hitSlop={12} onPress={onClose} disabled={busy}>
          <Text style={styles.headerButton}>取消</Text>
        </Pressable>
        <Text style={styles.headerTitle}>裁切</Text>
        <Pressable hitSlop={12} onPress={onConfirm} disabled={busy || !ready}>
          <Text style={[styles.headerButton, styles.done, (busy || !ready) && styles.disabled]}>
            完成
          </Text>
        </Pressable>
      </View>

      {/* Body */}
      <View style={styles.body} onLayout={onBodyLayout}>
        {disp && (
          <Image
            source={{ uri }}
            style={{
              position: 'absolute',
              left: disp.left,
              top: disp.top,
              width: disp.w,
              height: disp.h,
            }}
            contentFit="fill"
            cachePolicy="memory-disk"
          />
        )}

        {ready && (
          <>
            {/* Dark mask around the crop box */}
            <Animated.View style={[styles.mask, styles.maskFullX, { top: 0 }, maskTop]} />
            <Animated.View style={[styles.mask, styles.maskFullX, { bottom: 0 }, maskBottom]} />
            <Animated.View style={[styles.mask, { left: 0 }, maskLeft]} />
            <Animated.View style={[styles.mask, { right: 0 }, maskRight]} />

            {/* Crop box with corner handles as children so they track it */}
            <GestureDetector gesture={gestures!.move}>
              <Animated.View style={[styles.box, boxStyle]}>
                <View style={[styles.gridLine, styles.gridV, { left: '33.33%' }]} />
                <View style={[styles.gridLine, styles.gridV, { left: '66.66%' }]} />
                <View style={[styles.gridLine, styles.gridH, { top: '33.33%' }]} />
                <View style={[styles.gridLine, styles.gridH, { top: '66.66%' }]} />

                <GestureDetector gesture={gestures!.tl}>
                  <View style={[styles.handle, styles.hTL]} />
                </GestureDetector>
                <GestureDetector gesture={gestures!.tr}>
                  <View style={[styles.handle, styles.hTR]} />
                </GestureDetector>
                <GestureDetector gesture={gestures!.bl}>
                  <View style={[styles.handle, styles.hBL]} />
                </GestureDetector>
                <GestureDetector gesture={gestures!.br}>
                  <View style={[styles.handle, styles.hBR]} />
                </GestureDetector>
              </Animated.View>
            </GestureDetector>
          </>
        )}

        {(!ready || busy) && (
          <View style={styles.loading}>
            <ActivityIndicator color="white" />
          </View>
        )}
      </View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 8 }]}>
        <Text style={styles.hint}>拖曳方框或四角調整裁切範圍</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: 'black',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  headerTitle: {
    color: 'white',
    fontSize: 17,
    fontWeight: '600',
  },
  headerButton: {
    color: 'white',
    fontSize: 16,
  },
  done: {
    color: '#0a84ff',
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.4,
  },
  body: {
    flex: 1,
  },
  mask: {
    position: 'absolute',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  maskFullX: {
    left: 0,
    right: 0,
  },
  box: {
    position: 'absolute',
    borderWidth: 1.5,
    borderColor: 'white',
  },
  gridLine: {
    position: 'absolute',
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  gridV: {
    top: 0,
    bottom: 0,
    width: StyleSheet.hairlineWidth,
  },
  gridH: {
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
  },
  handle: {
    position: 'absolute',
    width: HANDLE,
    height: HANDLE,
    borderRadius: HANDLE / 2,
    backgroundColor: 'white',
    borderWidth: 2,
    borderColor: '#0a84ff',
  },
  hTL: { left: -HANDLE / 2, top: -HANDLE / 2 },
  hTR: { right: -HANDLE / 2, top: -HANDLE / 2 },
  hBL: { left: -HANDLE / 2, bottom: -HANDLE / 2 },
  hBR: { right: -HANDLE / 2, bottom: -HANDLE / 2 },
  loading: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    paddingTop: 12,
    alignItems: 'center',
  },
  hint: {
    color: '#9ca3af',
    fontSize: 13,
  },
});
