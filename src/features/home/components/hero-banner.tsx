import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { fonts } from '../../../shared/theme/tokens';
import { AppIcon, type IconName } from '../../../shared/ui/app-icon';

const slides = [
  { title: 'Một ứng dụng\nVạn tiện ích', subtitle: 'Kết nối cuộc sống – Tiện ích trong tầm tay', gradient: ['#0648F2', '#3436ED', '#BD65F6'] as const },
  { title: 'Đi muôn nơi\nVui mỗi ngày', subtitle: 'Những hành trình mới, luôn có YSuper đồng hành', gradient: ['#0065FF', '#1678F5', '#67C6FF'] as const },
  { title: 'Ngàn ưu đãi\nVạn niềm vui', subtitle: 'Khám phá những điều tuyệt vời dành riêng cho bạn', gradient: ['#4933F0', '#9450F2', '#F39ECF'] as const },
];

function FloatingIcon({ icon, color, compact, style }: { icon: IconName; color: 'blue' | 'orange' | 'coral'; compact: boolean; style: object }) {
  const gradient = color === 'blue' ? ['#00D8FF', '#0785FF'] as const : color === 'coral' ? ['#FFB68E', '#FF6A54'] as const : ['#FFE789', '#FFAD22'] as const;
  return <LinearGradient colors={gradient} style={[s.bubble, compact && s.bubbleCompact, style]}><View style={s.bubbleShine} /><AppIcon name={icon} size={compact ? 22 : 33} color="#FFFFFF" strokeWidth={2.1} /></LinearGradient>;
}

export function HeroBanner({ compact, onExplore }: { compact: boolean; onExplore: () => void }) {
  const { width } = useWindowDimensions(); const narrow = !compact && width < 1280;
  const condensed = width >= 1024 && width < 1280;
  const sidebar = width >= 1280 ? 220 : 184;
  const height = width >= 1024 ? Math.max(174, Math.min(260, (Math.min(width - sidebar, 1280) - 64) / 4.7)) : compact ? 156 : 242;
  const [active, setActive] = useState(0); const slide = slides[active];
  return <View>
    <Pressable accessibilityRole="button" accessibilityLabel={`Khám phá YSuper: ${slide.title.replace('\n', ', ')}`} onPress={onExplore} style={({ pressed }) => [s.banner, { height }, compact && s.bannerCompact, pressed && { opacity: .94 }]}>
      <LinearGradient colors={slide.gradient} start={{ x: 0, y: .4 }} end={{ x: 1, y: .75 }} style={StyleSheet.absoluteFill} />
      <View pointerEvents="none" style={[s.backgroundGlow, compact && { left: 90 }]} />
      <View style={[s.copy, condensed && { paddingLeft: 30 }, compact && s.copyCompact]}>
        <Image source={require('../../../../assets/brand/ysuper-logo.png')} resizeMode="contain" accessibilityLabel="YSuper" style={[s.heroLogo, condensed && { width: 108, height: 58, marginBottom: -8 }, compact && s.heroLogoCompact]} />
        <Text style={[s.title, condensed && { fontSize: 28, lineHeight: 35 }, compact && s.titleCompact, compact && width < 360 && s.titleTiny]}>{slide.title}</Text>
        {!compact && <Text style={[s.subtitle, condensed && { fontSize: 11.5, marginTop: 10 }]}>{slide.subtitle}</Text>}
      </View>
      <View pointerEvents="none" style={[s.art, narrow && s.artNarrow, condensed && { top: -40 }, compact && s.artCompact, compact && width < 360 && s.artTiny]}>
        <View style={[s.orbit, compact && s.orbitCompact]} />
        <View style={[s.phone, compact && s.phoneCompact]}>
          <View style={s.screen}><View style={s.notch} /><Image source={require('../../../../assets/brand/ysuper-logo.png')} resizeMode="contain" accessible={false} style={s.phoneLogo} /><View style={s.phoneHome} /></View>
        </View>
        <View style={[s.orbitFront, compact && s.orbitFrontCompact]} />
        <FloatingIcon icon="car" color="blue" compact={compact} style={compact ? { left: 25, top: 41 } : { left: 119, top: 31 }} />
        <FloatingIcon icon="food" color="coral" compact={compact} style={compact ? { right: 8, top: 25 } : { right: 19, top: 30 }} />
        <FloatingIcon icon="box" color="orange" compact={compact} style={compact ? { left: 31, top: 109, width: 35, height: 35 } : { left: 45, top: 144 }} />
        <FloatingIcon icon="box" color="orange" compact={compact} style={compact ? { right: 8, top: 105, width: 35, height: 35 } : { right: 0, top: 149 }} />
      </View>
    </Pressable>
    <View accessibilityRole="tablist" style={s.pagination}>{slides.map((item, index) => <Pressable key={item.title} accessibilityRole="tab" accessibilityLabel={`Banner ${index + 1}`} accessibilityState={{ selected: index === active }} onPress={() => setActive(index)} style={s.dotButton}><View style={[s.dot, index === active && s.activeDot]} /></Pressable>)}</View>
  </View>;
}

const s = StyleSheet.create({
  banner: { height: 242, borderRadius: 25, overflow: 'hidden', position: 'relative', boxShadow: '0 8px 30px #6358DE0A' }, bannerCompact: { height: 156, borderRadius: 20 },
  copy: { paddingLeft: 38, paddingTop: 4, zIndex: 4, alignItems: 'flex-start', width: '59%' }, copyCompact: { paddingLeft: 22, paddingTop: 0, width: '59%' },
  heroLogo: { width: 133, height: 75, tintColor: '#FFFFFF', marginLeft: -10, marginBottom: -9 }, heroLogoCompact: { width: 93, height: 49, marginBottom: -2, marginLeft: -6 },
  title: { fontFamily: fonts.extraBold, fontSize: 33, lineHeight: 43, color: '#FFFFFF', letterSpacing: -.7 }, titleCompact: { fontSize: 20, lineHeight: 27, letterSpacing: -.45 },
  titleTiny: { fontSize: 18, lineHeight: 25 },
  subtitle: { fontFamily: fonts.regular, fontSize: 12.5, color: '#FFFFFFE6', marginTop: 14 },
  backgroundGlow: { position: 'absolute', width: 850, height: 160, left: 140, bottom: -120, transform: [{ rotate: '-17deg' }], borderRadius: 160, backgroundColor: '#FFFFFF18' },
  art: { position: 'absolute', right: 20, top: 0, width: 505, height: 300 }, artCompact: { right: 5, top: -3, width: 194, height: 190 },
  artNarrow: { right: -52, top: -4, transform: [{ scale: .78 }] }, artTiny: { right: -25, top: -11, transform: [{ scale: .8 }] },
  phone: { position: 'absolute', left: 240, top: 29, width: 133, height: 255, borderWidth: 4, borderColor: '#D8C8FF', borderRadius: 23, padding: 4, backgroundColor: '#282156', transform: [{ rotate: '13deg' }], boxShadow: '-6px 11px 15px #2920984D', zIndex: 2 },
  phoneCompact: { left: 89, top: 20, width: 77, height: 148, borderWidth: 2.5, borderRadius: 15, padding: 3 }, screen: { flex: 1, backgroundColor: '#F2F4FF', borderRadius: 15, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, notch: { position: 'absolute', top: 0, width: '48%', height: 8, backgroundColor: '#282156', borderBottomLeftRadius: 8, borderBottomRightRadius: 8 }, phoneHome: { position: 'absolute', bottom: 5, height: 2, width: '35%', backgroundColor: '#D5D8ED', borderRadius: 2 }, phoneLogo: { width: '90%', height: '60%' },
  orbit: { position: 'absolute', left: 0, top: 137, width: 525, height: 72, borderWidth: 2, borderColor: '#CAA8FF80', borderRadius: 265, transform: [{ rotate: '-14deg' }], zIndex: 1, boxShadow: '0 0 13px #F8C9FF77' }, orbitCompact: { left: -25, top: 90, width: 260, height: 43, borderRadius: 140 },
  orbitFront: { position: 'absolute', left: 0, top: 147, width: 525, height: 72, borderBottomWidth: 5, borderColor: '#FFFFFFE6', borderRadius: 265, transform: [{ rotate: '-14deg' }], zIndex: 3, boxShadow: '0 4px 12px #E3E9FF66' }, orbitFrontCompact: { left: -25, top: 94, width: 260, height: 43, borderBottomWidth: 3, borderRadius: 140 },
  bubble: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', position: 'absolute', borderWidth: 2, borderColor: '#FFFFFF66', boxShadow: '0 5px 18px #FFFFFF2B', overflow: 'hidden', zIndex: 4 }, bubbleCompact: { width: 40, height: 40, borderRadius: 22, borderWidth: 1.3 }, bubbleShine: { position: 'absolute', left: 5, right: 5, top: 3, height: '40%', backgroundColor: '#FFFFFF12', borderRadius: 30 },
  pagination: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', height: 28, gap: 0 }, dotButton: { width: 19, height: 25, alignItems: 'center', justifyContent: 'center' }, dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#C4C8E7' }, activeDot: { backgroundColor: '#1751FF', width: 8, height: 8 },
});
