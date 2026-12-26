import type { Metadata } from 'expo-router/server';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors } from '../constants/theme';

export function generateMetadata(): Metadata {
  return { title: 'YSuper', description: 'Chào mừng bạn đến với YSuper.' };
}

export default function HomeScreen() {
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.content}>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.mark}>
          <Text style={styles.markText}>Y</Text>
        </View>
        <Text accessibilityRole="header" style={styles.title}>YSuper</Text>
        <Text style={styles.description}>Chào mừng bạn đến với YSuper.</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flex: 1, width: '100%', maxWidth: 720, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  mark: { width: 72, height: 72, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary, borderRadius: 20, marginBottom: 8 },
  markText: { color: colors.surface, fontSize: 42, fontWeight: '800' },
  title: { color: colors.ink, fontSize: 40, fontWeight: '800', letterSpacing: -1 },
  description: { color: colors.secondary, fontSize: 16, lineHeight: 24, textAlign: 'center' },
});
