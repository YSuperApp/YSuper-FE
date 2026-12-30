import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { profileMenu, profileShortcuts } from '../model/profile';
import { colors, fonts } from '../../../shared/theme/tokens';
import { Avatar } from '../../shell/index';
import { AppIcon } from '../../../shared/ui/app-icon';

export type ProfileDetail = { id?: string; title: string; description: string };
type Props = { onDetail: (detail: ProfileDetail) => void; displayName?: string };

export function ProfileHeader({ displayName }: { displayName?: string }) {
  return <LinearGradient colors={['#2363FF', '#6335E8', '#9655EF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.header}>
    <View pointerEvents="none" style={s.glow} />
    <Text style={s.kicker}>Hồ sơ YSuper</Text>
    <View style={s.identity}>
      <Avatar size={72} displayName={displayName} />
      <View style={s.identityText}>
        <Text accessibilityRole="header" style={s.name}>{displayName ?? 'Chào bạn!'}</Text>
        <Text style={s.description}>{displayName ? 'Tài khoản đã xác thực' : 'Một ứng dụng, vạn tiện ích'}</Text>
      </View>
    </View>
  </LinearGradient>;
}

export function ProfileContent({ onDetail, displayName }: Props) {
  const personal = displayName ? [{ id: 'personal', title: 'Thông tin tài khoản', icon: 'user' as const, description: 'Tên hiển thị: ' + displayName }] : [];
  const menu = [...personal, ...profileMenu.filter(item => displayName || !['security', 'payment'].includes(item.id))];
  return <View style={s.content}>
    <View style={s.stats}>
      <View style={s.stat}><AppIcon name="star" size={24} color="#D88D00" filled /><View style={s.statText}><Text style={s.statLabel}>Điểm YSuper</Text><Text style={s.statValue}>Chưa khả dụng</Text></View></View>
      <View style={s.stat}><AppIcon name="wallet" size={24} color={colors.violet} /><View style={s.statText}><Text style={s.statLabel}>Ví YSuper</Text><Text style={s.statValue}>Chưa khả dụng</Text></View></View>
    </View>
    {displayName !== undefined && <View style={s.section}><Text accessibilityRole="header" style={s.sectionTitle}>Tiện ích của tôi</Text><View style={s.shortcuts}>
      {profileShortcuts.map(item => <Pressable key={item.id} accessibilityRole="button" onPress={() => onDetail(item)} style={({ pressed }) => [s.shortcut, pressed && s.pressed]}>
        <AppIcon name={item.icon} size={26} color={item.color} /><Text style={s.shortcutText}>{item.title}</Text>
      </Pressable>)}</View></View>}
    <View style={s.section}><Text accessibilityRole="header" style={s.sectionTitle}>Cài đặt và hỗ trợ</Text><View style={s.menu}>
      {menu.map((item, index) => <Pressable key={item.id} accessibilityRole="button" onPress={() => onDetail(item)} style={({ pressed }) => [s.menuRow, index < menu.length - 1 && s.menuBorder, pressed && s.pressed]}>
        <AppIcon name={item.icon} size={22} color="#60617D" /><Text style={s.menuTitle}>{item.title}</Text><AppIcon name="chevronRight" size={18} color="#777C9E" />
      </Pressable>)}
    </View></View>
  </View>;
}

const s = StyleSheet.create({
  header: { padding: 24, borderRadius: 24, overflow: 'hidden', gap: 20, minHeight: 164 },
  glow: { position: 'absolute', width: 280, height: 280, borderRadius: 140, backgroundColor: '#FFFFFF10', right: -110, top: -40 },
  kicker: { fontFamily: fonts.semibold, color: '#F3F6FF', fontSize: 13 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 16 }, identityText: { flex: 1, minWidth: 0, gap: 6 },
  name: { color: '#FFF', fontFamily: fonts.bold, fontSize: 23, lineHeight: 32 }, description: { color: '#F2F2FF', fontFamily: fonts.medium, fontSize: 12, lineHeight: 20 },
  content: { gap: 18 }, stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, minWidth: 0, borderRadius: 16, padding: 12, gap: 8, minHeight: 90, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  statText: { flex: 1, minWidth: 0, gap: 4 }, statLabel: { fontFamily: fonts.medium, color: '#545C7D', fontSize: 11 }, statValue: { color: colors.ink, fontFamily: fonts.semibold, fontSize: 12, lineHeight: 18 },
  section: { gap: 10 }, sectionTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.ink },
  shortcuts: { flexDirection: 'row', flexWrap: 'wrap', backgroundColor: colors.surface, padding: 10, borderRadius: 16, borderWidth: 1, borderColor: colors.border },
  shortcut: { flexBasis: '25%', flexGrow: 1, minHeight: 70, alignItems: 'center', justifyContent: 'center', gap: 7, padding: 2 },
  shortcutText: { fontFamily: fonts.medium, fontSize: 10, color: colors.ink, textAlign: 'center' },
  menu: { backgroundColor: colors.surface, borderRadius: 16, paddingHorizontal: 16, borderWidth: 1, borderColor: colors.border },
  menuRow: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12 }, menuBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  menuTitle: { flex: 1, color: colors.ink, fontFamily: fonts.medium, fontSize: 13 }, pressed: { opacity: 0.65 },
});
