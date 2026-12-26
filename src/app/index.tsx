import type { Metadata } from 'expo-router/server';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { HeroBanner } from '../components/home/hero-banner';
import { HomeHeader } from '../components/home/home-header';
import { HomePanel, type HomePanelState } from '../components/home/home-panel';
import { AmbientBackground, SearchBar } from '../components/home/home-primitives';
import { BottomNavigation, Sidebar } from '../components/home/navigation';
import { PromotionSection } from '../components/home/promotion-section';
import { ServiceGrid } from '../components/home/service-grid';
import { AppIcon } from '../components/ui/app-icon';
import { promotions, services, type NavigationId, type Promotion, type Service } from '../constants/home';
import { colors, fonts } from '../constants/theme';
import { filterHomeItems, getHomeLayout } from '../utils/home';

export function generateMetadata(): Metadata {
  return { title: 'YSuper – Một ứng dụng, vạn tiện ích', description: 'Kết nối cuộc sống cùng YSuper. Khám phá dịch vụ đặt xe, giao hàng, mua sắm, đồ ăn và những ưu đãi mỗi ngày.' };
}

export default function HomeScreen() {
  const { width } = useWindowDimensions(); const { desktop, compact, sidebarWidth } = getHomeLayout(width);
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [panel, setPanel] = useState<HomePanelState | null>(null);
  const [unread, setUnread] = useState(3);
  const [saved, setSaved] = useState<Set<string>>(() => new Set());
  const active = panel?.kind === 'navigation' ? panel.page : 'home';
  const filteredServices = filterHomeItems(services, query);
  const filteredPromotions = filterHomeItems(promotions, query);

  function navigate(page: NavigationId) {
    if (page === 'account') { setPanel(null); router.push('/profile'); }
    else if (page === 'home') { setPanel(null); setQuery(''); }
    else setPanel({ kind: 'navigation', page });
  }
  function selectService(service: Service) {
    if (service.id === 'more') navigate('services');
    else if (service.id === 'offers') navigate('offers');
    else if (service.id === 'payments') navigate('wallet');
    else setPanel({ kind: 'service', service });
  }
  function selectPromotion(promotion: Promotion) { setPanel({ kind: 'promotion', promotion }); }
  function scan() { setPanel({ kind: 'scan' }); }

  return <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
    <View style={styles.shell}>
      {desktop && <Sidebar width={sidebarWidth} active={active} onNavigate={navigate} />}
      <View style={styles.main}>
        <AmbientBackground />
        <HomeHeader desktop={desktop} query={query} onSearch={setQuery} unread={unread} onNotifications={() => navigate('notifications')} onAccount={() => navigate('account')} onScan={scan} />
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, !desktop && styles.mobileContent, { paddingBottom: desktop ? 40 : 110 + insets.bottom }]}>
          {!desktop && <View style={styles.mobileSearch}><SearchBar query={query} onChange={setQuery} onScan={scan} compact /></View>}
          {!query.trim() && <HeroBanner compact={compact} onExplore={() => navigate('services')} />}
          {filteredServices.length > 0 && <ServiceGrid items={filteredServices} compact={compact} onSelect={selectService} />}
          {filteredPromotions.length > 0 && <PromotionSection items={filteredPromotions} compact={compact} onSelect={selectPromotion} onViewAll={() => navigate('offers')} />}
          {!filteredServices.length && !filteredPromotions.length && <View style={styles.noResults}><AppIcon name="search" size={36} color="#9EA6CA" /><Text style={styles.noResultsTitle}>Chưa tìm thấy kết quả</Text><Text style={styles.noResultsDescription}>Thử tìm một dịch vụ hoặc ưu đãi khác nhé.</Text><Pressable accessibilityRole="button" onPress={() => setQuery('')} style={styles.clearSearch}><Text style={styles.clearSearchText}>Xem tất cả dịch vụ</Text></Pressable></View>}
        </ScrollView>
        {!desktop && <BottomNavigation active={active} onNavigate={navigate} onScan={scan} bottom={insets.bottom} />}
      </View>
    </View>
    <HomePanel panel={panel} onClose={() => setPanel(null)} onService={selectService} onPromotion={selectPromotion} onNavigate={navigate} unread={unread} onRead={() => setUnread(0)} saved={saved} onSave={id => setSaved(previous => new Set([...previous, id]))} />
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  shell: { flex: 1, flexDirection: 'row' }, main: { flex: 1, position: 'relative', overflow: 'hidden' },
  content: { width: '100%', maxWidth: 1280, alignSelf: 'center', paddingHorizontal: 32, paddingTop: 1 }, mobileContent: { paddingHorizontal: 16, paddingTop: 5 }, mobileSearch: { marginBottom: 18 },
  noResults: { alignItems: 'center', gap: 14, paddingTop: 50, paddingBottom: 40 }, noResultsTitle: { fontFamily: fonts.bold, fontSize: 18, color: colors.ink }, noResultsDescription: { fontFamily: fonts.regular, fontSize: 13, color: colors.secondary }, clearSearch: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 18 }, clearSearchText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.primary },
});
