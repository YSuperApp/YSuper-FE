import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, type PressableStateCallbackType, ScrollView, StyleSheet, Text, View } from 'react-native';

import { navigation, type NavigationId } from '../model/catalog';
import { colors, fonts } from '../../../shared/theme/tokens';
import { AppIcon, type IconName } from '../../../shared/ui/app-icon';
import { Brand } from './home-primitives';

const sidebarNavigation: { id: NavigationId; title: string; icon: IconName }[] = navigation
  .filter(item => !['wallet', 'orders', 'notifications'].includes(item.id))
  .map(item => item.id === 'settings' ? { id: 'account', title: 'Hồ sơ', icon: 'user' } : item);

export function Sidebar({ width, active, onNavigate, accountAction, accountActionLabel, disabled }: { width: number; active: NavigationId; onNavigate: (id: NavigationId) => void; accountAction?: () => void; accountActionLabel?: string; disabled?: boolean }) {
  return <View style={[s.sidebar, { width }]}>
    <View style={s.brand}><Brand /></View>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.sidebarScroll}>
      <View style={s.links}>{sidebarNavigation.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.title} accessibilityState={{ selected: active === item.id }} onPress={() => onNavigate(item.id)} style={({ pressed, hovered }: PressableStateCallbackType & { hovered?: boolean }) => [s.link, active === item.id && s.linkActive, hovered && s.linkHover, pressed && s.pressed]}>
        <AppIcon name={item.icon} color={active === item.id ? colors.primary : colors.ink} filled={item.id === 'home' && active === item.id} size={23} />
        <Text style={[s.linkText, active === item.id && s.activeText]}>{item.title}</Text>
      </Pressable>)}</View>
      <View style={s.flex} />
      <LinearGradient colors={['#DCEBFF', '#EBDAFF', '#FFF2FA']} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={s.promo}>
        <Text style={s.promoTitle}>Cùng YSuper</Text><Text style={s.promoDescription}>khám phá nhiều tiện ích hơn!</Text>
        <Pressable accessibilityRole="button" onPress={() => onNavigate('services')} style={({ pressed }) => [s.discover, pressed && s.pressed]}><Text style={s.discoverText}>Tìm hiểu ngay</Text><AppIcon name="arrow" size={13} color="#FFFFFF" /></Pressable>
        <View pointerEvents="none" style={s.rocket}><AppIcon name="rocket" size={60} color="#5367FF" strokeWidth={1.5} /></View>
        <View pointerEvents="none" style={s.sparkle}><AppIcon name="star" size={11} color="#FFD44D" filled /></View>
      </LinearGradient>
      {accountAction && <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled }} onPress={accountAction} style={({ pressed }) => [s.logout, (pressed || disabled) && s.pressed]}><AppIcon name={accountActionLabel === "Đăng xuất" ? "logout" : "user"} size={22} color={accountActionLabel === "Đăng xuất" ? "#DC2626" : colors.primary} /><Text style={[s.logoutText, accountActionLabel !== "Đăng xuất" && { color: colors.primary }]}>{accountActionLabel}</Text></Pressable>}
    </ScrollView>
  </View>;
}

const mobileLinks: { id: NavigationId; title: string; icon: IconName }[] = [
  { id: 'home', title: 'Trang chủ', icon: 'home' }, { id: 'services', title: 'Dịch vụ', icon: 'grid' },
  { id: 'offers', title: 'Ưu đãi', icon: 'ticket' }, { id: 'account', title: 'Tài khoản', icon: 'user' },
];

export function BottomNavigation({ active, onNavigate, onScan, bottom }: { active: NavigationId; onNavigate: (id: NavigationId) => void; onScan: () => void; bottom: number }) {
  function item(index: number) {
    const link = mobileLinks[index]; const selected = active === link.id;
    return <Pressable key={link.id} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => onNavigate(link.id)} style={({ pressed }) => [s.bottomItem, pressed && s.pressed]}>
      <AppIcon name={link.icon} size={23} color={selected ? colors.primary : '#8587A9'} filled={selected && link.id === 'home'} />
      <Text style={[s.bottomLabel, selected && s.activeText]}>{link.title}</Text>
    </Pressable>;
  }
  return <View style={[s.bottomNavigation, { paddingBottom: Math.max(bottom, 10), height: 74 + Math.max(bottom, 4) }]}>
    {item(0)}{item(1)}
    <View style={s.scanSlot}><Pressable accessibilityRole="button" accessibilityLabel="Quét mã QR" onPress={onScan} style={({ pressed }) => [s.scanButton, pressed && s.pressed]}><LinearGradient colors={['#7462FF', '#4533F6']} style={s.scanGradient}><AppIcon name="scan" size={29} color="#FFFFFF" strokeWidth={2.2} /></LinearGradient></Pressable></View>
    {item(2)}{item(3)}
  </View>;
}

const s = StyleSheet.create({
  sidebar: { backgroundColor: '#FFFFFFD9', borderRightWidth: 1, borderRightColor: '#E8EAF7', height: '100%' }, brand: { height: 98, alignItems: 'center', justifyContent: 'center' },
  sidebarScroll: { flexGrow: 1, paddingBottom: 18 }, links: { gap: 5 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 18, minHeight: 58, paddingLeft: 25, paddingRight: 10, marginRight: 12, borderTopRightRadius: 20, borderBottomRightRadius: 20 },
  linkActive: { backgroundColor: '#E7ECFF' }, linkHover: { backgroundColor: '#F0F2FF' }, linkText: { fontFamily: fonts.medium, fontSize: 13, color: colors.ink }, activeText: { color: colors.primary, fontFamily: fonts.bold },
  flex: { flex: 1, minHeight: 28 }, promo: { marginHorizontal: 12, marginBottom: 30, borderRadius: 22, minHeight: 168, paddingHorizontal: 15, paddingTop: 26, overflow: 'hidden' },
  promoTitle: { fontFamily: fonts.bold, color: colors.ink, fontSize: 12 }, promoDescription: { fontFamily: fonts.medium, color: '#39486F', fontSize: 10, lineHeight: 17, marginTop: 3, maxWidth: 140 },
  discover: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 14, backgroundColor: colors.primary, paddingHorizontal: 11, paddingVertical: 7, marginTop: 18, zIndex: 2 }, discoverText: { color: '#FFFFFF', fontFamily: fonts.medium, fontSize: 9 },
  rocket: { position: 'absolute', bottom: -10, right: -4, transform: [{ rotate: '-9deg' }] }, sparkle: { position: 'absolute', bottom: 16, right: 57 },
  logout: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 25, minHeight: 44 }, logoutText: { fontFamily: fonts.medium, fontSize: 11, color: '#DC2626' },
  pressed: { opacity: .72 },
  bottomNavigation: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderTopLeftRadius: 27, borderTopRightRadius: 27, position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#EDEBFA', boxShadow: '0 -5px 28px #6A61B018' },
  bottomItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 5, minHeight: 48 }, bottomLabel: { fontFamily: fonts.medium, fontSize: 10, color: '#8587A9' },
  scanSlot: { flex: 1, alignItems: 'center', height: 56 }, scanButton: { width: 62, height: 62, borderRadius: 31, borderWidth: 5, borderColor: '#FFFFFF', marginTop: -22, boxShadow: '0 4px 12px #5641F344', overflow: 'hidden' }, scanGradient: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
