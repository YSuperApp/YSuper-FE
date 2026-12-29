import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, type PressableStateCallbackType, StyleSheet, Text, View } from 'react-native';

import { type Service } from '../model/catalog';
import { colors, fonts } from '../../../shared/theme/tokens';
import { AppIcon } from '../../../shared/ui/app-icon';

export function ServiceGrid({ items, compact, onSelect }: { items: Service[]; compact: boolean; onSelect: (service: Service) => void }) {
  return <View style={[s.grid, compact && s.compactGrid]}>
    {items.map(service => <Pressable key={service.id} accessibilityRole="button" accessibilityLabel={service.title} onPress={() => onSelect(service)} style={({ pressed, hovered }: PressableStateCallbackType & { hovered?: boolean }) => [s.tile, { width: compact ? '25%' : '12.5%' }, pressed && s.pressed, hovered && s.hover]}>
      <LinearGradient colors={service.gradient} start={{ x: .25, y: 0 }} end={{ x: .8, y: 1 }} style={[s.icon, compact && s.compactIcon, service.id === 'more' && s.moreIcon]}>
        <View style={s.shine} />
        <AppIcon name={service.icon} size={compact ? 28 : 33} strokeWidth={service.id === 'grid' ? 1.7 : 2} color={service.id === 'more' ? '#7884C1' : '#FFFFFF'} filled={service.id === 'more'} />
      </LinearGradient>
      <Text style={[s.label, compact && s.compactLabel]}>{service.title}</Text>
    </Pressable>)}
  </View>;
}

const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingVertical: 10, marginHorizontal: -7 },
  compactGrid: { paddingTop: 4, paddingBottom: 0, rowGap: 18, marginHorizontal: -5 },
  tile: { alignItems: 'center', gap: 12, paddingVertical: 7 },
  icon: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', boxShadow: '0 5px 11px #7B6ADD16', borderWidth: 1, borderColor: '#FFFFFF4D' },
  compactIcon: { width: 49, height: 49, borderRadius: 16 },
  shine: { position: 'absolute', left: 3, right: 3, top: 2, height: '43%', borderRadius: 17, backgroundColor: '#FFFFFF0C' },
  moreIcon: { borderColor: '#E0E3F6', boxShadow: '0 3px 9px #5C65AC0C' },
  label: { fontFamily: fonts.medium, fontSize: 13, color: colors.ink, textAlign: 'center' }, compactLabel: { fontSize: 10.5, lineHeight: 15 },
  pressed: { opacity: .75, transform: [{ scale: .96 }] }, hover: { transform: [{ translateY: -3 }] },
});
