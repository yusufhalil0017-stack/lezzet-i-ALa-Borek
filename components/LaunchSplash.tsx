import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Platform, StatusBar, StyleSheet, useWindowDimensions, View } from 'react-native';

const glints = [
  require('../assets/splash-effects/glint-0.png'),
  require('../assets/splash-effects/glint-1.png'),
  require('../assets/splash-effects/glint-2.png'),
  require('../assets/splash-effects/glint-3.png'),
  require('../assets/splash-effects/glint-4.png'),
  require('../assets/splash-effects/glint-5.png'),
  require('../assets/splash-effects/glint-6.png'),
  require('../assets/splash-effects/glint-7.png'),
  require('../assets/splash-effects/glint-8.png'),
  require('../assets/splash-effects/glint-9.png'),
  require('../assets/splash-effects/glint-10.png'),
];

// Keep the artwork at its original proportions on tablets and unusually tall phones.
function SplashArtwork({ onFinished }: { onFinished: () => void }) {
  const { width, height } = useWindowDimensions();
  const stageWidth = Math.min(width, height * 1080 / 2340);
  const stageHeight = stageWidth * 2340 / 1080;
  const markOpacity = useRef(new Animated.Value(0)).current;
  const markScale = useRef(new Animated.Value(0.94)).current;
  const glow = useRef(new Animated.Value(0)).current;
  const sweep = useRef(new Animated.Value(0)).current;
  const finish = useRef(onFinished);
  finish.current = onFinished;
  useEffect(() => {
    let active = true;
    let animation: Animated.CompositeAnimation | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    void AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then(reduced => {
      if (!active) return;
      if (reduced) {
        markOpacity.setValue(1);
        markScale.setValue(1);
        timer = setTimeout(() => finish.current(), 700);
        return;
      }
      const timing = (value: Animated.Value, toValue: number, duration: number) =>
        Animated.timing(value, { toValue, duration, easing: Easing.inOut(Easing.cubic), useNativeDriver: Platform.OS !== 'web' });
      animation = Animated.sequence([
        Animated.parallel([
          Animated.timing(markOpacity, { toValue: 1, duration: 430, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }),
          Animated.sequence([timing(markScale, 1.025, 570), timing(markScale, 1, 350)]),
          Animated.sequence([timing(glow, 1, 650), timing(glow, 0.35, 650)]),
          Animated.sequence([Animated.delay(300), timing(sweep, 1, 1000)]),
        ]),
        Animated.delay(250),
      ]);
      animation.start(({ finished }) => { if (finished && active) finish.current(); });
    });
    return () => { active = false; animation?.stop(); if (timer) clearTimeout(timer); };
  }, [markOpacity, markScale, glow, sweep]);
  const logoBox = {
    position: 'absolute' as const, left: stageWidth * 330 / 1080, top: stageHeight * 835 / 2340,
    width: stageWidth * 420 / 1080, height: stageHeight * 420 / 2340,
  };
  return <View style={s.screen}>
    <StatusBar hidden />
    <View style={{ width: stageWidth, height: stageHeight }}>
      {/* Explicit dimensions prevent React Native from using the PNG's intrinsic
          1080 × 2340 size when absolute positioning is applied. */}
      <Image source={require('../assets/splash-background.png')} resizeMode="stretch"
        style={[StyleSheet.absoluteFill, { width: stageWidth, height: stageHeight }]} />
      <Animated.Image source={require('../assets/splash-effects/glow.png')} resizeMode="contain" style={{
        position: 'absolute', left: stageWidth * 190 / 1080, top: stageHeight * 695 / 2340,
        width: stageWidth * 700 / 1080, height: stageHeight * 700 / 2340, opacity: glow,
      }} />
      <Animated.View style={[logoBox, { opacity: markOpacity, transform: [{ scale: markScale }] }]}>
        <Image source={require('../assets/splash-mark.png')} resizeMode="contain"
          style={[StyleSheet.absoluteFill, s.fillImage]} />
        {glints.map((source, index) => {
          const center = index / 10;
          const inputRange = index === 0 ? [0, 0.1] : index === 10 ? [0.9, 1] : [center - 0.1, center, center + 0.1];
          const outputRange = index === 0 ? [1, 0] : index === 10 ? [0, 1] : [0, 1, 0];
          return <Animated.Image key={index} source={source} resizeMode="contain" pointerEvents="none"
            style={[StyleSheet.absoluteFill, s.fillImage, { opacity: sweep.interpolate({ inputRange, outputRange, extrapolate: 'clamp' }) }]} />;
        })}
      </Animated.View>
    </View>
  </View>;
}

export default function LaunchSplashGate({ children }: { children: React.ReactNode }) {
  const [started, setStarted] = useState(false);
  // Show once per app mount. Opening the gallery or returning from another
  // app must not cover the customer's current screen with the splash.
  if (!started) return <SplashArtwork onFinished={() => setStarted(true)} />;
  return <>{children}</>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0a0b12', alignItems: 'center', justifyContent: 'center' },
  fillImage: { width: '100%', height: '100%' },
});
