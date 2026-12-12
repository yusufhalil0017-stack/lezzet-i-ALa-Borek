import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export type CustomerTab = 'home' | 'menu' | 'cart' | 'membership' | 'profile' | 'history';
export type CustomerTabBarProps = {
  activeTab: CustomerTab;
  lang: 'tr' | 'ar' | 'en';
  avatarUrl?: string | null;
  onSelect: (tab: CustomerTab) => void;
};

const tabCopy = {
  tr: { home: 'Ana sayfa', menu: 'Menü', cart: 'Sepet', membership: 'Üyelik', profile: 'Profil', history: 'Sipariş geçmişi' },
  ar: { home: 'الرئيسية', menu: 'القائمة', cart: 'السلة', membership: 'الاشتراك', profile: 'حسابي', history: 'سجل الطلبات' },
  en: { home: 'Home', menu: 'Menu', cart: 'Cart', membership: 'Member', profile: 'Profile', history: 'Order history' },
} as const;

const icons: Record<CustomerTab, string> = {
  home: '⌂', menu: '▤', cart: '🛒', membership: '◇', profile: '○', history: '▧',
};

export function CustomerTabBarContent({ activeTab, lang, avatarUrl, onSelect }: CustomerTabBarProps) {
  const labels = tabCopy[lang];
  const tabs: CustomerTab[] = ['home', 'menu', 'cart', 'membership', 'profile'];

  return (
    <View style={[styles.row, lang === 'ar' && styles.rowRtl]}>
      {tabs.map((tab) => {
        const selected = activeTab === tab;
        return (
          <TouchableOpacity
            key={tab}
            accessibilityRole="button"
            accessibilityLabel={labels[tab]}
            accessibilityState={{ selected }}
            testID={`customer-tab-${tab}`}
            style={[styles.tab, selected && styles.selectedTab]}
            onPress={() => onSelect(tab)}
            activeOpacity={0.75}
          >
            <View style={[styles.iconWrap, selected && styles.selectedIconWrap]}>
              {tab === 'profile' && avatarUrl
                ? <Image source={{ uri: avatarUrl }} style={styles.avatar} />
                : <Text style={[styles.icon, selected && styles.selectedIcon]}>{icons[tab]}</Text>}
            </View>
            <Text numberOfLines={1} style={[styles.label, selected && styles.selectedLabel]}>{labels[tab]}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 62, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 5, paddingVertical: 5 },
  rowRtl: { flexDirection: 'row-reverse' },
  tab: { flex: 1, minWidth: 0, minHeight: 52, borderRadius: 22, alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 2 },
  selectedTab: { backgroundColor: 'rgba(222, 194, 139, 0.19)' },
  iconWrap: { width: 25, height: 25, alignItems: 'center', justifyContent: 'center' },
  selectedIconWrap: { transform: [{ scale: 1.06 }] },
  icon: { color: 'rgba(255,246,230,0.82)', fontSize: 21, lineHeight: 24, fontWeight: '700' },
  selectedIcon: { color: '#f3c982' },
  avatar: { width: 23, height: 23, borderRadius: 12, borderWidth: 1, borderColor: '#f3c982' },
  label: { color: 'rgba(255,246,230,0.76)', fontSize: 9, lineHeight: 12, fontWeight: '600', textAlign: 'center' },
  selectedLabel: { color: '#fff0d4', fontWeight: '800' },
});
