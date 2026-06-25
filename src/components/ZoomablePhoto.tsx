import React, { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  clamp,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;

type Props = {
  uri: string;
  /** Whether this page is the one currently shown. */
  active: boolean;
  /** Reports when this photo becomes zoomed in / back to fit. */
  onZoomChange: (zoomed: boolean) => void;
  /** Single tap on the photo (used to toggle the chrome). */
  onSingleTap: () => void;
};

/**
 * A single, full-screen photo that can be pinched / double-tapped to zoom
 * and panned while zoomed — mirroring the iOS Photos viewer. While zoomed,
 * it reports `onZoomChange(true)` so the parent pager can stop paging.
 */
export default function ZoomablePhoto({ uri, active, onZoomChange, onSingleTap }: Props) {
  const { width, height } = useWindowDimensions();

  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedTranslateX = useSharedValue(0);
  const savedTranslateY = useSharedValue(0);

  // React state mirror of the zoom, used to enable the pan gesture only while
  // zoomed (so the horizontal pager keeps receiving swipes at fit scale).
  const [panEnabled, setPanEnabled] = useState(false);

  const handleZoom = (zoomed: boolean) => {
    setPanEnabled(zoomed);
    onZoomChange(zoomed);
  };

  const resetToFit = (animated: boolean) => {
    'worklet';
    if (animated) {
      scale.value = withTiming(1);
      translateX.value = withTiming(0);
      translateY.value = withTiming(0);
    } else {
      scale.value = 1;
      translateX.value = 0;
      translateY.value = 0;
    }
    savedScale.value = 1;
    savedTranslateX.value = 0;
    savedTranslateY.value = 0;
  };

  // Reset zoom whenever this page is swiped away.
  useEffect(() => {
    if (!active) {
      scale.value = 1;
      savedScale.value = 1;
      translateX.value = 0;
      translateY.value = 0;
      savedTranslateX.value = 0;
      savedTranslateY.value = 0;
      setPanEnabled(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const pinch = Gesture.Pinch()
    .onUpdate((event) => {
      scale.value = clamp(savedScale.value * event.scale, 1, MAX_SCALE);
    })
    .onEnd(() => {
      savedScale.value = scale.value;
      if (scale.value <= 1) {
        resetToFit(true);
        runOnJS(handleZoom)(false);
      } else {
        const maxX = ((scale.value - 1) * width) / 2;
        const maxY = ((scale.value - 1) * height) / 2;
        translateX.value = clamp(translateX.value, -maxX, maxX);
        translateY.value = clamp(translateY.value, -maxY, maxY);
        savedTranslateX.value = translateX.value;
        savedTranslateY.value = translateY.value;
        runOnJS(handleZoom)(true);
      }
    });

  const pan = Gesture.Pan()
    .enabled(panEnabled)
    .onUpdate((event) => {
      const maxX = ((scale.value - 1) * width) / 2;
      const maxY = ((scale.value - 1) * height) / 2;
      translateX.value = clamp(savedTranslateX.value + event.translationX, -maxX, maxX);
      translateY.value = clamp(savedTranslateY.value + event.translationY, -maxY, maxY);
    })
    .onEnd(() => {
      savedTranslateX.value = translateX.value;
      savedTranslateY.value = translateY.value;
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .maxDuration(260)
    .onEnd((event) => {
      if (scale.value > 1) {
        resetToFit(true);
        runOnJS(handleZoom)(false);
      } else {
        const maxX = ((DOUBLE_TAP_SCALE - 1) * width) / 2;
        const maxY = ((DOUBLE_TAP_SCALE - 1) * height) / 2;
        const targetX = clamp((width / 2 - event.x) * (DOUBLE_TAP_SCALE - 1), -maxX, maxX);
        const targetY = clamp((height / 2 - event.y) * (DOUBLE_TAP_SCALE - 1), -maxY, maxY);
        scale.value = withTiming(DOUBLE_TAP_SCALE);
        translateX.value = withTiming(targetX);
        translateY.value = withTiming(targetY);
        savedScale.value = DOUBLE_TAP_SCALE;
        savedTranslateX.value = targetX;
        savedTranslateY.value = targetY;
        runOnJS(handleZoom)(true);
      }
    });

  const singleTap = Gesture.Tap()
    .numberOfTaps(1)
    .maxDuration(260)
    .onEnd(() => {
      runOnJS(onSingleTap)();
    });

  const composed = Gesture.Simultaneous(
    pinch,
    pan,
    Gesture.Exclusive(doubleTap, singleTap)
  );

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  return (
    <GestureDetector gesture={composed}>
      <Animated.View style={[styles.page, { width, height }]}>
        <Animated.View style={[{ width, height }, animatedStyle]}>
          <Image
            source={{ uri }}
            style={styles.image}
            contentFit="contain"
            cachePolicy="memory-disk"
            recyclingKey={uri}
            transition={120}
          />
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  page: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
});
