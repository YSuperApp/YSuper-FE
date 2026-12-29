import { LinearGradient } from 'expo-linear-gradient';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { profile, profileMenu, profileShortcuts } from '../model/profile';
import { colors, fonts } from '../../../shared/theme/tokens';
import { Avatar } from '../../shell/index';
import { AppIcon } from '../../../shared/ui/app-icon';

export type ProfileDetail = { id?: string; title: string; description: string };
type Props = { desktop: boolean; onDetail: (detail: ProfileDetail) => void };

export function ProfileHeader({ desktop, onDetail }: Props) {
  return <LinearGradient colors={['#2363FF', '#6335E8', '#9655EF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.header, desktop && s.headerDesktop]}>
    <View pointerEvents="none" style={s.glow} />
    <View style={s.topbar} />
    <Pressable accessibilityRole="button" accessibilityLabel="Xem thông tin tài khoản" onPress={() => onDetail(profileMenu[0])} style={s.identity}>
      <Avatar size={68} /><View style={s.identityText}><Text style={s.name}>{profile.name}</Text><View style={s.membership}><AppIcon name="crown" size={14} color="#A65D06" filled /><Text style={s.membershipText}>{profile.membership}</Text></View></View>
    </Pressable>
  </LinearGradient>;
}

export function ProfileContent({ desktop, onDetail }: Props) {
  const narrow = useWindowDimensions().width < 360;
  return <View style={[s.content, desktop && s.contentDesktop]}>
    <View style={[s.stats, desktop && s.desktopStats]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Điểm YSuper: ${profile.points} điểm`} onPress={() => onDetail({ title: 'Điểm YSuper', description: `${profile.points} điểm là số liệu minh họa. Điểm tích lũy thực tế và lịch sử nhận điểm sẽ hiển thị khi tài khoản được kết nối.` })} style={s.stat}>
        <AppIcon name="star" size={narrow ? 19 : 27} color="#FFBC30" filled /><View style={s.statText}><Text style={[s.statLabel, narrow && { fontSize: 9 }]} numberOfLines={1}>Điểm YSuper</Text><Text style={[s.statValue, narrow && { fontSize: 11 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{profile.points}<Text style={s.unit}> điểm</Text></Text></View><AppIcon name="chevronRight" size={narrow ? 11 : 15} color="#8183A1" />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Ví YSuper: ${profile.balance}`} onPress={() => onDetail({ title: 'Ví YSuper', description: `Số dư minh họa: ${profile.balance}. Nạp tiền và lịch sử giao dịch sẽ khả dụng khi kết nối dịch vụ ví.` })} style={s.stat}>
        <AppIcon name="wallet" size={narrow ? 18 : 25} color="#514BFF" /><View style={s.statText}><Text style={[s.statLabel, narrow && { fontSize: 9 }]} numberOfLines={1}>Ví YSuper</Text><Text style={[s.statValue, narrow && { fontSize: 11 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{profile.balance}</Text></View><View style={[s.add, narrow && { width: 18, height: 18 }]}><AppIcon name="plus" size={13} color="#FFFFFF" /></View>
      </Pressable>
    </View>
    <View style={[s.body, desktop && s.desktopColumns, desktop && s.bodyDesktop]}>
      {!desktop && <View style={s.shortcuts}>{profileShortcuts.map((item, index) => <Pressable key={item.id} accessibilityRole="button" onPress={() => onDetail(item)} style={({ pressed }) => [s.shortcut, index > 0 && s.shortcutBorder, pressed && s.pressed]}><AppIcon name={item.icon} size={27} color={item.color} /><Text style={s.shortcutText}>{item.title}</Text></Pressable>)}</View>}
      <View style={[s.menu, desktop && s.desktopMenu]}>{profileMenu.map((item, index) => <Pressable key={item.id} accessibilityRole="button" onPress={() => onDetail(item)} style={({ pressed }) => [s.menuRow, desktop && s.desktopMenuRow, index < profileMenu.length - 1 && s.menuBorder, pressed && s.pressed]}>
        {item.id === 'about' ? <Image accessibilityLabel="YSuper" source={require('../../../../assets/brand/ysuper-logo.png')} style={s.aboutLogo} resizeMode="contain" /> : <AppIcon name={item.icon} size={22} color="#60617D" />}
        <Text style={s.menuTitle}>{item.title}</Text><AppIcon name="chevronRight" size={18} color="#777C9E" />
      </Pressable>)}</View>
      <View style={[s.sideContent, desktop && s.desktopSide]}>
        {desktop && <View style={s.shortcuts}>{profileShortcuts.map((item, index) => <Pressable key={item.id} accessibilityRole="button" onPress={() => onDetail(item)} style={({ pressed }) => [s.shortcut, index > 0 && s.shortcutBorder, pressed && s.pressed]}><AppIcon name={item.icon} size={27} color={item.color} /><Text style={s.shortcutText}>{item.title}</Text></Pressable>)}</View>}
        <Pressable accessibilityRole="button" accessibilityLabel="Thông tin phiên bản YSuper" onPress={() => onDetail({ title: 'Phiên bản YSuper', description: 'Bạn đang trải nghiệm giao diện YSuper phiên bản 1.0.0. Thông tin cập nhật sẽ xuất hiện khi có phiên bản mới.' })}>
          <LinearGradient colors={['#4835ED', '#7561FF', '#75ACFF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.banner}>
            <View style={s.bannerText}><Image accessibilityLabel="YSuper" source={require('../../../../assets/brand/ysuper-logo.png')} resizeMode="contain" style={s.bannerLogo} /><Text style={s.bannerTitle}>Cập nhật phiên bản mới</Text><Text style={s.bannerSubtitle}>Trải nghiệm tốt hơn</Text></View>
            <Image source={require('../../../../assets/profile/update-rocket.png')} style={s.rocket} resizeMode="contain" /><View style={s.bannerArrow}><AppIcon name="arrow" size={15} color="#6561FF" /></View>
          </LinearGradient>
        </Pressable>
      </View>
    </View>
  </View>;
}

const s = StyleSheet.create({
  desktopColumns: { width: '100%', alignSelf: 'center' },
  desktopStats: { width: '90%', alignSelf: 'center' },
  header: { paddingHorizontal: 20, paddingTop: 5, paddingBottom: 61, overflow: 'hidden' }, headerDesktop: { borderRadius: 28, paddingHorizontal: 32, paddingTop: 10, paddingBottom: 64 },
  glow: { position: 'absolute', width: 280, height: 280, borderRadius: 140, backgroundColor: '#FFFFFF10', right: -120, top: 5 },
  topbar: { height: 64 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 4 }, identityText: { flex: 1, gap: 8 }, name: { color: '#FFFFFF', fontFamily: fonts.bold, fontSize: 20 },
  membership: { flexDirection: 'row', gap: 6, alignItems: 'center', alignSelf: 'flex-start', backgroundColor: '#FFE8A2', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20 }, membershipText: { color: '#84501B', fontFamily: fonts.semibold, fontSize: 10 },
  content: { paddingHorizontal: 14, marginTop: -40 }, contentDesktop: { paddingHorizontal: 0 }, stats: { flexDirection: 'row', gap: 10, marginBottom: 14 }, stat: { flex: 1, minHeight: 76, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#FFFFFFF5', borderRadius: 16, boxShadow: '0 4px 16px #5142CE16' }, statText: { flex: 1, minWidth: 0, gap: 5 }, statLabel: { fontFamily: fonts.regular, fontSize: 10, color: '#515678' }, statValue: { color: '#15172D', fontFamily: fonts.bold, fontSize: 14 }, unit: { fontFamily: fonts.medium, fontSize: 10 }, add: { backgroundColor: '#5545FF', width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  body: { gap: 14 }, bodyDesktop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 }, menu: { backgroundColor: '#FFFFFF', borderRadius: 16, paddingHorizontal: 15, boxShadow: '0 3px 16px #454F8E0C' }, desktopMenu: { flex: 1, paddingHorizontal: 0 }, desktopMenuRow: { marginHorizontal: 15 }, menuRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 14 }, menuBorder: { borderBottomColor: '#ECEEF7', borderBottomWidth: 1 }, menuTitle: { flex: 1, fontFamily: fonts.medium, color: colors.ink, fontSize: 12 }, aboutLogo: { width: 23, height: 25 },
  sideContent: {}, desktopSide: { flex: 1, gap: 20 }, shortcuts: { flexDirection: 'row', paddingVertical: 14, backgroundColor: '#FFFFFF', borderRadius: 16, boxShadow: '0 3px 16px #454F8E0C' }, shortcut: { flex: 1, alignItems: 'center', gap: 8, paddingHorizontal: 2, minHeight: 52, justifyContent: 'center' }, shortcutBorder: { borderLeftColor: '#E9EAF4', borderLeftWidth: 1 }, shortcutText: { fontFamily: fonts.medium, color: colors.ink, fontSize: 10 },
  banner: { height: 122, borderRadius: 16, overflow: 'hidden', position: 'relative', paddingLeft: 18, justifyContent: 'center' }, bannerText: { alignItems: 'flex-start', zIndex: 1 }, bannerLogo: { width: 72, height: 44, backgroundColor: '#FFFFFF', borderRadius: 8, marginBottom: 5 }, bannerTitle: { color: '#FFFFFF', fontFamily: fonts.bold, fontSize: 12, marginTop: 0 }, bannerSubtitle: { color: '#FFFFFF', fontFamily: fonts.regular, fontSize: 11, marginTop: 5 }, rocket: { position: 'absolute', width: 165, height: 130, right: -2, top: 0 }, bannerArrow: { position: 'absolute', right: 12, top: 47, width: 22, height: 22, borderRadius: 11, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', zIndex: 2 }, pressed: { opacity: .65 },
});
