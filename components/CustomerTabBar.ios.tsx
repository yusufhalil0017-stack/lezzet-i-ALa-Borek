import React from 'react';
import { GlassView } from 'expo-glass-effect';
import { StyleSheet, View } from 'react-native';
import { CustomerTabBarContent, type CustomerTabBarProps } from './CustomerTabBarContent';

export type { CustomerTab } from './CustomerTabBarContent';

export default function CustomerTabBar(props: CustomerTabBarProps) {
  return (
    <View pointerEvents="box-none" style={styles.position}>
      <GlassView glassEffectStyle="regular" isInteractive tintColor="rgba(36,29,33,0.3)" style={styles.surface}>
        <CustomerTabBarContent {...props} />
      </GlassView>
    </View>
  );
}

const styles = StyleSheet.create({
  position: { position: 'absolute', left: 0, right: 0, bottom: 8, alignItems: 'center', zIndex: 30 },
  surface: { width: '94%', maxWidth: 520, overflow: 'hidden', borderRadius: 30, borderWidth: 1, borderColor: 'rgba(245,226,194,0.25)', backgroundColor: 'rgba(31,27,30,0.58)', shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 16, shadowOffset: { width: 0, height: 7 }, elevation: 12 },
});
