import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View, type ImageStyle, type StyleProp } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { colors, fonts } from '../../../shared/theme/tokens';
import { AppIcon } from '../../../shared/ui/app-icon';

export function Brand({ small = false, white = false, style }: { small?: boolean; white?: boolean; style?: StyleProp<ImageStyle> }) {
  return <Image source={require('../../../../assets/brand/ysuper-logo.png')} accessibilityLabel="YSuper" resizeMode="contain" style={[s.brand, small && s.brandSmall, white && { tintColor: '#FFFFFF' }, style]} />;
}

export function Avatar({ size = 46, displayName }: { size?: number; displayName?: string }) {
  const initials = displayName?.trim().split(/\s+/).slice(-2).map(part => Array.from(part)[0]?.toLocaleUpperCase('vi') ?? '').join('');
  return <View accessible={false} style={[s.avatarRing, { width: size, height: size, borderRadius: size / 2 }]}>
    {initials ? <Text style={{ fontFamily: fonts.bold, color: colors.primary, fontSize: size * 0.32 }}>{initials}</Text> : <AppIcon name="user" color={colors.primary} size={size * 0.52} />}
  </View>;
}

export function NotificationButton({ unread, onPress, floating = false }: { unread: number; onPress: () => void; floating?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={`Thông báo${unread ? `, ${unread} chưa đọc` : ''}`} onPress={onPress} style={({ pressed }) => [s.iconButton, floating && s.floating, pressed && s.pressed]}>
    <AppIcon name="bell" size={25} />{unread > 0 && <View style={s.notificationDot} />}
  </Pressable>;
}

export function SearchBar({ query, onChange, onScan, compact = false }: { query: string; onChange: (value: string) => void; onScan: () => void; compact?: boolean }) {
  const [focused, setFocused] = useState(false);
  return <View style={[s.search, compact && s.searchCompact, focused && s.searchFocused]}>
    <AppIcon name="search" size={21} color="#697396" />
    <TextInput accessibilityLabel="Tìm dịch vụ, sản phẩm, ưu đãi" placeholder="Tìm dịch vụ, sản phẩm, ưu đãi..." placeholderTextColor="#878CAA" value={query} onChangeText={onChange} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} returnKeyType="search" style={s.searchInput} />
    {query.length > 0 && <Pressable accessibilityRole="button" accessibilityLabel="Xóa tìm kiếm" onPress={() => onChange('')} style={s.searchAction}><AppIcon name="close" size={18} color={colors.secondary} /></Pressable>}
    {compact && <Pressable accessibilityRole="button" accessibilityLabel="Quét mã QR" onPress={onScan} style={s.searchAction}><AppIcon name="scan" size={23} /></Pressable>}
  </View>;
}

export function Greeting({ compact, inline = false, dense = false, displayName }: { compact: boolean; inline?: boolean; dense?: boolean; displayName?: string }) {
  return <View style={[s.greeting, compact && s.greetingCompact, inline && s.greetingInline, dense && s.greetingDense]}>
    <Avatar size={dense ? 36 : compact ? 52 : inline ? 60 : 76} displayName={displayName} />
    <View style={[s.greetingText, dense && s.denseText]}><Text numberOfLines={1} style={[s.hello, compact && s.helloCompact, inline && s.helloInline, dense && s.helloDense]}>{displayName ? 'Xin chào,' : 'Chào bạn,'}</Text><Text numberOfLines={1} style={[s.name, compact && s.nameCompact, inline && s.nameInline, dense && s.nameDense]}>{displayName ?? 'Tài khoản'} <Text style={[s.wave, inline && s.waveInline, dense && s.waveDense]}>👋</Text></Text></View>
  </View>;
}

export function AmbientBackground() {
  return <View pointerEvents="none" style={s.ambient}>
    <Svg width="100%" height="100%" viewBox="0 0 1200 400" preserveAspectRatio="none">
      <Defs><LinearGradient id="wash" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#E7E9FF" /><Stop offset=".55" stopColor="#FCF5FF" /><Stop offset="1" stopColor="#F8F9FF" /></LinearGradient><LinearGradient id="wave" x1="0" y1="1" x2="1" y2="0"><Stop stopColor="#F8E8FE" /><Stop offset="1" stopColor="#CFD7FF" /></LinearGradient><LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><Stop stopColor="#F7F8FF" stopOpacity={0} /><Stop offset="1" stopColor="#F7F8FF" /></LinearGradient></Defs>
      <Path d="M0 0h1200v400H0Z" fill="url(#wash)" />
      <Path d="M550 0h650v125C1040 88 944 246 814 186S650 271 544 216C731 151 691 39 782 0Z" fill="url(#wave)" opacity=".75" />
      <Path d="M763 0h214C910 58 879 126 796 153c-81 28-104-16-156 1C720 107 716 41 763 0Z" fill="#FFF7EB" opacity=".58" />
      <Path d="M1200 89v311H899c13-153 87-257 301-311Z" fill="#AFCFFF" opacity=".4" />
      <Path d="M0 170h1200v230H0Z" fill="url(#fade)" />
    </Svg>
  </View>;
}

const s = StyleSheet.create({
  brand: { width: 142, height: 76 }, brandSmall: { width: 111, height: 58 },
  avatarRing: { backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#FFFFFF', boxShadow: '0 3px 10px #3B42890A' },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  floating: { width: 42, height: 42, backgroundColor: '#FFFFFFF2', borderRadius: 21, boxShadow: '0 4px 15px #6361AD18' },
  notificationDot: { position: 'absolute', width: 9, height: 9, borderRadius: 5, backgroundColor: '#FF456B', top: 5, right: 7, borderWidth: 1.5, borderColor: '#F4F2FF' },
  pressed: { opacity: .7 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFFDB', borderRadius: 28, minHeight: 48, paddingHorizontal: 21, width: '100%', borderWidth: 1, borderColor: '#FFFFFFA6', boxShadow: '0 4px 16px #4B3F8F08' },
  searchCompact: { minHeight: 44, paddingLeft: 15, paddingRight: 6, gap: 9, boxShadow: '0 4px 14px #4336A01C' },
  searchFocused: { borderColor: '#A4B7FF', boxShadow: '0 0 0 3px #A8B8FF30' },
  searchInput: { flex: 1, minWidth: 0, fontFamily: fonts.regular, fontSize: 13, color: colors.ink, paddingVertical: 10, outlineWidth: 0 },
  searchAction: { width: 32, height: 34, alignItems: 'center', justifyContent: 'center' },
  greeting: { flexDirection: 'row', alignItems: 'center', gap: 20, marginBottom: 24, marginTop: 2 },
  greetingCompact: { gap: 13, marginBottom: 16, marginTop: 0 }, greetingText: { gap: 4 },
  greetingInline: { marginTop: 0, marginBottom: 0, gap: 14 },
  greetingDense: { marginTop: 0, marginBottom: 0, gap: 8, flexShrink: 1 }, denseText: { gap: 2, flexShrink: 1 }, helloDense: { fontSize: 10 }, nameDense: { fontSize: 15, lineHeight: 22, letterSpacing: -.3 }, waveDense: { fontSize: 16 },
  helloInline: { fontSize: 14 }, nameInline: { fontSize: 24, lineHeight: 32 }, waveInline: { fontSize: 22 },
  hello: { fontFamily: fonts.semibold, fontSize: 17, color: colors.ink }, helloCompact: { fontSize: 13, fontFamily: fonts.medium },
  name: { fontFamily: fonts.bold, fontSize: 29, lineHeight: 40, color: '#0A123F', letterSpacing: -.7 }, nameCompact: { fontSize: 20, lineHeight: 27, letterSpacing: -.4 }, wave: { fontFamily: fonts.regular, fontSize: 26 },
  ambient: { position: 'absolute', top: 0, left: 0, right: 0, height: 380 },
});
