import { LinearGradient } from 'expo-linear-gradient';
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { navigation, promotions, services, type NavigationId, type Promotion, type Service } from '../model/catalog';
import { colors, fonts } from '../../../shared/theme/tokens';
import { AppIcon, type IconName } from '../../../shared/ui/app-icon';
import { Avatar } from './home-primitives';
import { ServiceGrid } from './service-grid';

export type HomePanelState = { kind: 'service'; service: Service } | { kind: 'promotion'; promotion: Promotion } | { kind: 'navigation'; page: NavigationId } | { kind: 'scan' };
type Props = { panel: HomePanelState | null; onClose: () => void; onService: (service: Service) => void; onPromotion: (promotion: Promotion) => void; onNavigate: (page: NavigationId) => void; unread: number; onRead: () => void; saved: Set<string>; onSave: (id: string) => void };

const pageCopy: Partial<Record<NavigationId, { icon: IconName; title: string; description: string }>> = {
  wallet: { icon: 'wallet', title: 'Ví YSuper của bạn', description: 'Số dư và các tiện ích thanh toán của bạn sẽ xuất hiện tại đây khi ví được kết nối.' },
  orders: { icon: 'bag', title: 'Mọi đơn hàng, một nơi', description: 'Theo dõi các chuyến đi, đơn giao hàng và đơn mua sắm của bạn ngay trong YSuper.' },
  settings: { icon: 'settings', title: 'Trải nghiệm theo cách của bạn', description: 'Ngôn ngữ hiện tại: Tiếng Việt. Các tùy chọn tài khoản và thông báo sẽ được quản lý tại đây.' },
};

export function HomePanel({ panel, onClose, onService, onPromotion, onNavigate, unread, onRead, saved, onSave }: Props) {
  const { width } = useWindowDimensions(); const compact = width < 768;
  if (!panel) return null;
  const title = panel.kind === 'service' ? panel.service.title : panel.kind === 'promotion' ? 'Chi tiết ưu đãi' : panel.kind === 'scan' ? 'Quét mã QR' : panel.page === 'account' ? 'Tài khoản' : navigation.find(item => item.id === panel.page)?.title ?? 'YSuper';
  const page = panel.kind === 'navigation' ? panel.page : null;
  const empty = page ? pageCopy[page] : null;
  return <Modal visible transparent animationType="fade" onRequestClose={onClose}>
    <View style={[s.overlay, compact && s.mobileOverlay]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Đóng hộp thoại" onPress={onClose} style={StyleSheet.absoluteFill} />
      <View accessibilityViewIsModal style={[s.sheet, compact && s.mobileSheet]}>
        {compact && <View style={s.handle} />}
        <View style={s.heading}><Text accessibilityRole="header" style={s.title}>{title}</Text><Pressable accessibilityRole="button" accessibilityLabel="Đóng" onPress={onClose} style={s.close}><AppIcon name="close" size={21} color="#6F7896" /></Pressable></View>
        <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
          {panel.kind === 'service' && <>
            <LinearGradient colors={panel.service.gradient} style={s.largeIcon}><AppIcon name={panel.service.icon} color={panel.service.id === 'more' ? colors.primary : '#FFFFFF'} size={38} /></LinearGradient>
            <Text style={s.contentTitle}>{panel.service.title}, ngay trong YSuper</Text><Text style={s.description}>{panel.service.description}</Text>
            <Text style={s.footnote}>Dịch vụ đang được chuẩn bị để mang đến trải nghiệm tốt nhất cho bạn.</Text>
            <PrimaryButton title="Khám phá dịch vụ khác" onPress={() => onNavigate('services')} />
          </>}
          {panel.kind === 'promotion' && <>
            <LinearGradient colors={panel.promotion.gradient} style={s.offerPreview}><AppIcon name={panel.promotion.icon} color="#FFFFFF" size={37} /><Text style={s.offerTitle}>{panel.promotion.title}</Text></LinearGradient>
            <Text style={s.contentTitle}>Thêm niềm vui, thêm ưu đãi</Text><Text style={s.description}>{panel.promotion.description}</Text>
            <PrimaryButton title={saved.has(panel.promotion.id) ? 'Đã lưu ưu đãi ✓' : 'Lưu ưu đãi'} onPress={() => onSave(panel.promotion.id)} />
          </>}
          {page === 'services' && <><Text style={s.description}>Bạn cần gì hôm nay? Khám phá các tiện ích trong hệ sinh thái YSuper.</Text><ServiceGrid items={services.filter(item => item.id !== 'more')} compact onSelect={onService} /></>}
          {page === 'offers' && <><Text style={s.description}>Những ưu đãi giúp mỗi ngày thêm trọn vẹn.</Text>{promotions.map(promotion => <Pressable key={promotion.id} accessibilityRole="button" onPress={() => onPromotion(promotion)} style={({ pressed }) => [s.listRow, pressed && { opacity: .7 }]}><LinearGradient colors={promotion.gradient} style={s.rowIcon}><AppIcon name={promotion.icon} color="#FFFFFF" size={24} /></LinearGradient><View style={s.rowText}><Text style={s.rowTitle}>{promotion.title}</Text><Text style={s.rowSubtitle}>{saved.has(promotion.id) ? 'Đã lưu' : 'Khám phá ngay'}</Text></View><AppIcon name="arrow" color={colors.primary} size={19} /></Pressable>)}</>}
          {page === 'notifications' && <><View style={s.noticeHeading}><Text style={s.description}>{unread ? `${unread} thông báo dành cho bạn` : 'Bạn đã đọc tất cả thông báo'}</Text><Pressable accessibilityRole="button" disabled={!unread} onPress={onRead} style={s.readButton}><Text style={[s.readText, !unread && { color: colors.secondary }]}>Đánh dấu đã đọc</Text></Pressable></View>{[
            ['Chào mừng đến với YSuper', 'Một ứng dụng, vạn tiện ích. Cùng khám phá ngay nhé!', 'star'],
            ['Ưu đãi mới đang chờ bạn', 'Khám phá các ưu đãi nổi bật hôm nay.', 'gift'],
            ['Kết nối cuộc sống', 'Mọi dịch vụ bạn cần, trong một không gian.', 'grid'],
          ].map(([heading, description, icon]) => <View key={heading} style={s.listRow}><View style={s.softIcon}><AppIcon name={icon as IconName} color={colors.primary} size={24} /></View><View style={s.rowText}><Text style={s.rowTitle}>{heading}</Text><Text style={s.rowSubtitle}>{description}</Text></View>{unread > 0 && <View style={s.unreadDot} />}</View>)}</>}
          {page === 'account' && <><View style={s.account}><Avatar size={84} /><Text style={s.contentTitle}>Minh Quân</Text><Text style={s.accountCaption}>Chào mừng bạn đến với YSuper</Text></View><Text style={s.description}>Thông tin cá nhân và phiên đăng nhập sẽ được quản lý tại đây khi tài khoản của bạn được kết nối.</Text><PrimaryButton title="Về trang chủ" onPress={onClose} /></>}
          {empty && <><View style={s.emptyIcon}><AppIcon name={empty.icon} size={42} color={colors.primary} /></View><Text style={s.contentTitle}>{empty.title}</Text><Text style={s.description}>{empty.description}</Text><PrimaryButton title="Tiếp tục khám phá" onPress={onClose} /></>}
          {panel.kind === 'scan' && <><View style={s.scanFrame}><AppIcon name="scan" size={100} color={colors.violet} strokeWidth={1.2} /></View><Text style={s.contentTitle}>Chạm để kết nối tiện ích</Text><Text style={s.description}>Tính năng quét mã QR sẽ sẵn sàng khi dịch vụ thanh toán được kết nối. Cùng khám phá các tiện ích khác của YSuper trong lúc chờ nhé!</Text><PrimaryButton title="Khám phá dịch vụ" onPress={() => onNavigate('services')} /></>}
        </ScrollView>
      </View>
    </View>
  </Modal>;
}

function PrimaryButton({ title, onPress }: { title: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.primaryButton, pressed && { opacity: .78 }]}><Text style={s.primaryText}>{title}</Text></Pressable>;
}

const s = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: '#121A4A5C', alignItems: 'center', justifyContent: 'center', padding: 24 }, mobileOverlay: { padding: 0, justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFFFFF', width: '100%', maxWidth: 530, maxHeight: '88%', borderRadius: 26, paddingBottom: 8, boxShadow: '0 20px 100px #14206533', overflow: 'hidden' }, mobileSheet: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0, paddingBottom: 25 },
  handle: { width: 40, height: 4, borderRadius: 3, backgroundColor: '#D8DBEE', alignSelf: 'center', marginTop: 12 },
  heading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 25, paddingTop: 21, paddingBottom: 14 }, title: { fontFamily: fonts.bold, fontSize: 21, color: colors.ink }, close: { width: 35, height: 35, borderRadius: 18, backgroundColor: '#F4F5FC', alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 25, paddingBottom: 24, gap: 17 }, contentTitle: { fontFamily: fonts.bold, fontSize: 21, color: colors.ink, lineHeight: 31, letterSpacing: -.4 }, description: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 23, color: '#6B7390' }, footnote: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 21, color: '#8A90A8' },
  largeIcon: { width: 80, height: 80, borderRadius: 25, alignItems: 'center', justifyContent: 'center', marginVertical: 8 },
  primaryButton: { minHeight: 50, backgroundColor: colors.primary, borderRadius: 15, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 17, marginTop: 8 }, primaryText: { fontFamily: fonts.semibold, color: '#FFFFFF', fontSize: 13 },
  offerPreview: { padding: 23, borderRadius: 19, gap: 14, marginTop: 5 }, offerTitle: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 34, color: '#FFFFFF' },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: '#F0F1F8' }, rowIcon: { width: 48, height: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center' }, rowText: { flex: 1, gap: 5 }, rowTitle: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 21, color: colors.ink }, rowSubtitle: { fontFamily: fonts.regular, fontSize: 11, lineHeight: 19, color: colors.secondary }, softIcon: { width: 44, height: 44, borderRadius: 15, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  noticeHeading: { gap: 6 }, readButton: { alignSelf: 'flex-start', minHeight: 30, justifyContent: 'center' }, readText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.primary }, unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  account: { alignItems: 'center', gap: 12, paddingVertical: 12 }, accountCaption: { fontFamily: fonts.regular, fontSize: 12, color: colors.secondary },
  emptyIcon: { alignItems: 'center', justifyContent: 'center', alignSelf: 'center', width: 90, height: 90, borderRadius: 30, backgroundColor: colors.primarySoft, marginVertical: 14 }, scanFrame: { alignItems: 'center', justifyContent: 'center', alignSelf: 'center', width: 166, height: 166, borderRadius: 24, backgroundColor: '#F3F0FF', marginVertical: 10 },
});
