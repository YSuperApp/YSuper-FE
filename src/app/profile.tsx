import { router } from 'expo-router';
import type { Metadata } from 'expo-router/server';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { HomePanel, type HomePanelState } from '../components/home/home-panel';
import { Brand } from '../components/home/home-primitives';
import { BottomNavigation, Sidebar } from '../components/home/navigation';
import { BackendStatus } from '../components/profile/backend-status';
import { DevIdentity } from '../components/profile/dev-identity';
import { ProfileContent, ProfileHeader, type ProfileDetail } from '../components/profile/profile-content';
import { AppIcon } from '../components/ui/app-icon';
import type { NavigationId, Service } from '../constants/home';
import { colors, fonts } from '../constants/theme';
import { getHomeLayout } from '../utils/home';

export function generateMetadata(): Metadata { return { title: 'Hồ sơ | YSuper', description: 'Tài khoản, điểm thưởng và tiện ích của bạn trên YSuper.' }; }

export default function ProfileScreen() {
  const { width } = useWindowDimensions();
  const { desktop, sidebarWidth } = getHomeLayout(width);
  const insets = useSafeAreaInsets();
  const [detail, setDetail] = useState<ProfileDetail | null>(null);
  const [panel, setPanel] = useState<HomePanelState | null>(null);
  const [saved, setSaved] = useState<Set<string>>(() => new Set());
  const [unread, setUnread] = useState(3);
  function navigate(page: NavigationId) {
    setPanel(null);
    if (page === 'home') router.replace('/');
    else if (page !== 'account') setPanel({ kind: 'navigation', page });
  }
  function selectService(service: Service) {
    if (service.id === 'more') navigate('services');
    else if (service.id === 'offers') navigate('offers');
    else if (service.id === 'payments') navigate('wallet');
    else setPanel({ kind: 'service', service });
  }
  return <SafeAreaView edges={['top', 'left', 'right']} style={[s.screen, !desktop && s.mobileScreen]}>
    <StatusBar style={desktop ? 'dark' : 'light'} />
    <View style={s.shell}>
      {desktop && <Sidebar width={sidebarWidth} active="account" onNavigate={navigate} />}
      <View style={s.main}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[s.scroll, desktop && s.desktopScroll, { paddingBottom: desktop ? 40 : 106 + insets.bottom }]}>
          <DevIdentity />
          <ProfileHeader desktop={desktop} onDetail={setDetail} />
          <ProfileContent desktop={desktop} onDetail={setDetail} />
        </ScrollView>
        {!desktop && <BottomNavigation active="account" onNavigate={navigate} onScan={() => setPanel({ kind: 'scan' })} bottom={insets.bottom} />}
      </View>
    </View>
    <HomePanel panel={panel} onClose={() => setPanel(null)} onService={selectService} onPromotion={promotion => setPanel({ kind: 'promotion', promotion })} onNavigate={navigate} unread={unread} onRead={() => setUnread(0)} saved={saved} onSave={id => setSaved(previous => new Set([...previous, id]))} />
    <Modal visible={detail !== null} transparent animationType="fade" onRequestClose={() => setDetail(null)}>
      <View style={s.overlay}><Pressable accessibilityRole="button" accessibilityLabel="Đóng thông tin" onPress={() => setDetail(null)} style={StyleSheet.absoluteFill} /><View accessibilityViewIsModal style={s.sheet}>
        <View style={s.sheetTop}><Brand small /><Pressable accessibilityRole="button" accessibilityLabel="Đóng" onPress={() => setDetail(null)} style={s.close}><AppIcon name="close" size={23} /></Pressable></View>
        <Text accessibilityRole="header" style={s.detailTitle}>{detail?.title}</Text><Text style={s.detailDescription}>{detail?.description}</Text>
        {detail?.id === 'about' && <BackendStatus />}
        <Pressable accessibilityRole="button" onPress={() => setDetail(null)} style={s.done}><Text style={s.doneText}>Đã hiểu</Text></Pressable>
      </View></View>
    </Modal>
  </SafeAreaView>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background }, mobileScreen: { backgroundColor: '#2861FC' }, shell: { flex: 1, flexDirection: 'row' }, main: { flex: 1, backgroundColor: colors.background }, scroll: { width: '100%', maxWidth: 1280, alignSelf: 'center' }, desktopScroll: { paddingHorizontal: 32, paddingTop: 32 },
  overlay: { flex: 1, backgroundColor: '#10143766', alignItems: 'center', justifyContent: 'center', padding: 22 }, sheet: { width: '100%', maxWidth: 430, borderRadius: 24, backgroundColor: '#FFFFFF', padding: 24 }, sheetTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: '#F2F3FF' }, detailTitle: { fontFamily: fonts.bold, color: colors.ink, fontSize: 21, marginTop: 16 }, detailDescription: { fontFamily: fonts.regular, color: '#676B88', fontSize: 14, lineHeight: 25, marginTop: 12 }, done: { backgroundColor: colors.primary, borderRadius: 14, minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 24 }, doneText: { color: '#FFFFFF', fontFamily: fonts.bold, fontSize: 14 },
});

