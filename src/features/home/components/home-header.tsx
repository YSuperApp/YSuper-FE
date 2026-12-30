import { Pressable, StyleSheet, View } from 'react-native';

import { Brand, Greeting, NotificationButton, SearchBar } from '../../shell/index';

type Props = { displayName?: string; desktop: boolean; query: string; onSearch: (value: string) => void; unread: number; onNotifications: () => void; onAccount: () => void; onScan: () => void };

export function HomeHeader({ displayName, desktop, query, onSearch, unread, onNotifications, onAccount, onScan }: Props) {
  if (!desktop) return <View style={s.mobileHeader}>
    <Brand style={s.mobileBrand} />
    <Pressable accessibilityRole="button" accessibilityLabel={displayName ? "Mở tài khoản " + displayName : "Mở tài khoản"} onPress={onAccount} style={({ pressed }) => [s.mobileProfile, pressed && s.pressed]}><Greeting compact dense displayName={displayName} /></Pressable>
    <NotificationButton unread={unread} onPress={onNotifications} floating />
  </View>;
  return <View style={s.header}>
    <View style={s.search}><SearchBar query={query} onChange={onSearch} onScan={onScan} /></View>
    <View style={s.account}><NotificationButton unread={unread} onPress={onNotifications} /><Pressable accessibilityRole="button" accessibilityLabel={displayName ? "Mở tài khoản " + displayName : "Mở tài khoản"} onPress={onAccount} style={({ pressed }) => [s.profile, pressed && s.pressed]}><Greeting compact={false} inline displayName={displayName} /></Pressable></View>
  </View>;
}

const s = StyleSheet.create({
  header: { minHeight: 96, paddingHorizontal: 32, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 24, width: '100%', maxWidth: 1280, alignSelf: 'center' },
  search: { flex: 1, minWidth: 180, maxWidth: 600 }, account: { flexDirection: 'row', alignItems: 'center', gap: 18, flexShrink: 0 }, profile: { flexDirection: 'row', alignItems: 'center' },
  mobileHeader: { minHeight: 70, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8 },
  mobileBrand: { width: 60, height: 46, flexShrink: 0 }, mobileProfile: { flex: 1, minWidth: 0, minHeight: 44, justifyContent: 'center' },
  pressed: { opacity: .7 },
});
