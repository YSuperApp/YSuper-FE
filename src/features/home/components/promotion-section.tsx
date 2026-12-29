import { LinearGradient } from 'expo-linear-gradient';
import { Image, Pressable, type PressableStateCallbackType, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

import { type Promotion } from '../../shell/index';
import { colors, fonts } from '../../../shared/theme/tokens';
import { AppIcon } from '../../../shared/ui/app-icon';

function Skyline() {
  return <View pointerEvents="none" style={s.skyline}><Svg width="100%" height="100%" viewBox="0 0 260 75">{[29, 46, 26, 62, 37, 70, 42, 55, 27, 63, 37].map((height, index) => <Rect key={index} x={index * 25} y={75 - height} width={16} height={height} fill="#0A5EDD" opacity={.14} />)}</Svg></View>;
}

export function PromotionCard({ promotion, compact = false, width, onPress }: { promotion: Promotion; compact?: boolean; width?: number; onPress: () => void }) {
  const ride = promotion.art === 'car';
  return <Pressable accessibilityRole="button" accessibilityLabel={promotion.title} onPress={onPress} style={({ pressed, hovered }: PressableStateCallbackType & { hovered?: boolean }) => [s.card, compact && s.compactCard, width ? { width } : s.flex, pressed && { opacity: .88 }, hovered && { transform: [{ translateY: -2 }] }]}>
    <LinearGradient colors={promotion.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: .8 }} style={StyleSheet.absoluteFill} />
    {ride && <Skyline />}
    <View pointerEvents="none" style={[s.sweep, !ride && s.pinkSweep]} />
    <View style={[s.copy, compact && s.compactCopy]}>
      {ride ? <><Text style={[s.rideHeading, compact && s.compactRideHeading]}>Giảm đến <Text style={[s.percentage, compact && s.compactPercentage]}>50%</Text></Text><Text style={[s.rideLabel, compact && s.compactRideLabel]}>Đặt xe YMo</Text></> : <><Text style={[s.eyebrow, compact && s.compactEyebrow]}>{compact && promotion.id === 'shopping-offer' ? 'Voucher\nmua sắm' : promotion.eyebrow}</Text><Text style={[s.highlight, compact && s.compactHighlight]}>{promotion.highlight}</Text></>}
    </View>
    <Image source={ride ? require('../../../../assets/home/car.png') : require('../../../../assets/home/gifts.png')} resizeMode="contain" accessible={false} style={[ride ? s.car : s.gifts, compact && (ride ? s.compactCar : s.compactGifts)]} />
  </Pressable>;
}

export function PromotionSection({ items, compact, onSelect, onViewAll }: { items: Promotion[]; compact: boolean; onSelect: (promotion: Promotion) => void; onViewAll: () => void }) {
  const { width } = useWindowDimensions();
  return <View style={[s.section, compact && s.compactSection]}>
    <View style={s.headingRow}><Text accessibilityRole="header" style={[s.heading, compact && s.compactHeading]}>Ưu đãi hôm nay <Text style={s.fire}>🔥</Text></Text><Pressable accessibilityRole="button" accessibilityLabel="Xem tất cả ưu đãi" onPress={onViewAll} style={({ pressed }) => [s.viewAll, pressed && { opacity: .65 }]}><Text style={[s.viewAllText, compact && { fontSize: 10 }]}>Xem tất cả</Text><AppIcon name="arrow" color={colors.primary} size={compact ? 13 : 16} /></Pressable></View>
    {compact ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.mobileCards} style={s.mobileScroll}>{items.map(item => <PromotionCard key={item.id} promotion={item} compact width={Math.max(138, (width - 44) / 2)} onPress={() => onSelect(item)} />)}</ScrollView>
      : <View style={s.cards}>{items.slice(0, 2).map(item => <PromotionCard key={item.id} promotion={item} onPress={() => onSelect(item)} />)}</View>}
  </View>;
}

const s = StyleSheet.create({
  section: { marginTop: 23 }, compactSection: { marginTop: 22 }, headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, gap: 8 },
  heading: { fontFamily: fonts.bold, fontSize: 21, color: colors.ink, letterSpacing: -.5 }, compactHeading: { fontSize: 16, letterSpacing: -.4 }, fire: { fontFamily: fonts.regular },
  viewAll: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 32 }, viewAllText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.primary },
  cards: { flexDirection: 'row', gap: 16 }, mobileCards: { gap: 12, paddingRight: 16 }, mobileScroll: { marginRight: -16 },
  card: { height: 150, borderRadius: 22, overflow: 'hidden', position: 'relative' }, compactCard: { height: 113, borderRadius: 16 }, flex: { flex: 1 },
  copy: { position: 'relative', zIndex: 2, paddingLeft: 25, paddingTop: 23, alignItems: 'flex-start' }, compactCopy: { paddingLeft: 13, paddingTop: 13 },
  rideHeading: { fontFamily: fonts.semibold, color: '#FFFFFF', fontSize: 18, lineHeight: 31 }, compactRideHeading: { fontSize: 11, lineHeight: 22 }, percentage: { fontFamily: fonts.extraBold, fontSize: 31 }, compactPercentage: { fontSize: 20 },
  rideLabel: { fontFamily: fonts.semibold, color: '#FFFFFF', fontSize: 19, lineHeight: 29 }, compactRideLabel: { fontSize: 11.5, lineHeight: 18 },
  eyebrow: { fontFamily: fonts.semibold, color: '#FFFFFF', fontSize: 17, lineHeight: 25 }, compactEyebrow: { fontSize: 11, lineHeight: 15 },
  highlight: { fontFamily: fonts.extraBold, color: '#FFFFFF', fontSize: 37, lineHeight: 48, letterSpacing: -.7 }, compactHighlight: { fontSize: 25, lineHeight: 34, letterSpacing: -.6 },
  car: { position: 'absolute', right: 4, bottom: -10, width: '55%', height: 120, zIndex: 3 }, compactCar: { right: -7, bottom: -1, width: '86%', height: 62 },
  gifts: { position: 'absolute', right: 2, bottom: -24, width: '46%', height: 170 }, compactGifts: { right: -13, bottom: -3, width: '55%', height: 90 },
  sweep: { position: 'absolute', backgroundColor: '#FFE3AB', width: '115%', height: 65, bottom: -43, left: -15, transform: [{ rotate: '-16deg' }] }, pinkSweep: { backgroundColor: '#FFDFBE55', height: 95, bottom: -37 },
  skyline: { position: 'absolute', bottom: 8, width: '70%', right: 0, height: 100 },
});
