import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { HomePanel, type HomePanelState, Brand, BottomNavigation, Sidebar, type NavigationId, type Service, getHomeLayout } from '../shell/index';
import { BackendStatus } from './components/backend-status';
import { DevIdentity, useAuth } from '../auth/index';
import { ProfileContent, ProfileHeader, type ProfileDetail } from './components/profile-content';
import { AppIcon } from '../../shared/ui/app-icon';
import { launchYmo, takeYmoIntent } from '../../shared/miniapp/ymo-launch';
import { colors, fonts } from '../../shared/theme/tokens';

export default function ProfileScreen() {
  const { width } = useWindowDimensions();
  const { desktop, sidebarWidth } = getHomeLayout(width);
  const insets = useSafeAreaInsets();
  const { state, action } = useAuth();
  useEffect(()=>{if(Platform.OS==='web'&&state.status==='signed_in'&&takeYmoIntent())void launchYmo();},[state.status]);
  const displayName = state.status === 'signed_in' ? state.profile.displayName : undefined;
  const [detail, setDetail] = useState<ProfileDetail | null>(null);
  const safeDetail = detail?.id === 'personal' ? (displayName ? { ...detail, description: 'Tên hiển thị: ' + displayName } : null) : detail;
  const canLogout = ['signed_in', 'refresh_due', 'refreshing', 'logout_required', 'login_pending'].includes(state.status);
  const [panel, setPanel] = useState<HomePanelState | null>(null);
  function navigate(page: NavigationId) {
    setPanel(null);
    if (page === 'home') router.replace('/');
    else if (page === 'notifications') router.push('/notifications');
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
      {desktop && <Sidebar width={sidebarWidth} active="account" onNavigate={navigate} accountAction={canLogout ? () => void action('logout') : state.status === 'signed_out' ? () => void action('start') : undefined} accountActionLabel={canLogout ? 'Đăng xuất' : 'Đăng nhập'} disabled={state.busy !== null} />}
      <View style={s.main}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[s.scroll, desktop && s.desktopScroll, { paddingBottom: desktop ? 40 : 106 + insets.bottom }]}>
          <ProfileHeader displayName={displayName} />
          <View style={[s.accountLayout, desktop && s.accountLayoutDesktop]}><View style={[s.accountColumn, desktop && s.accountColumnDesktop]}><DevIdentity /></View><View style={[s.contentColumn, desktop && s.contentColumnDesktop]}><ProfileContent displayName={displayName} onDetail={setDetail} /></View></View>
        </ScrollView>
        {!desktop && <BottomNavigation active="account" onNavigate={navigate} onScan={() => setPanel({ kind: 'scan' })} bottom={insets.bottom} />}
      </View>
    </View>
    <HomePanel panel={panel} onClose={() => setPanel(null)} onService={selectService} onPromotion={promotion => setPanel({ kind: 'promotion', promotion })} onNavigate={navigate} />
    <Modal visible={safeDetail !== null} transparent animationType="fade" onRequestClose={() => setDetail(null)}>
      <View style={s.overlay}><Pressable accessibilityRole="button" accessibilityLabel="Đóng thông tin" onPress={() => setDetail(null)} style={StyleSheet.absoluteFill} /><View accessibilityViewIsModal style={s.sheet}>
        <View style={s.sheetTop}><Brand small /><Pressable accessibilityRole="button" accessibilityLabel="Đóng" onPress={() => setDetail(null)} style={s.close}><AppIcon name="close" size={23} /></Pressable></View>
        <Text accessibilityRole="header" style={s.detailTitle}>{safeDetail?.title}</Text><Text style={s.detailDescription}>{safeDetail?.description}</Text>
        {safeDetail?.id === 'about' && <BackendStatus />}
        <Pressable accessibilityRole="button" onPress={() => setDetail(null)} style={s.done}><Text style={s.doneText}>Đã hiểu</Text></Pressable>
      </View></View>
    </Modal>
  </SafeAreaView>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background }, mobileScreen: { backgroundColor: '#2861FC' }, shell: { flex: 1, flexDirection: 'row' }, main: { flex: 1, backgroundColor: colors.background }, scroll: { width: '100%', maxWidth: 1040, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 16, gap: 16 }, desktopScroll: { paddingHorizontal: 32, paddingTop: 32 }, accountLayout: { gap: 16 }, accountLayoutDesktop: { flexDirection: 'row', alignItems: 'flex-start' }, accountColumn: { width: '100%' }, accountColumnDesktop: { flex: 0.85, minWidth: 0 }, contentColumn: { width: '100%' }, contentColumnDesktop: { flex: 1.15, minWidth: 0 },
  overlay: { flex: 1, backgroundColor: '#10143766', alignItems: 'center', justifyContent: 'center', padding: 22 }, sheet: { width: '100%', maxWidth: 430, borderRadius: 24, backgroundColor: '#FFFFFF', padding: 24 }, sheetTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: '#F2F3FF' }, detailTitle: { fontFamily: fonts.bold, color: colors.ink, fontSize: 21, marginTop: 16 }, detailDescription: { fontFamily: fonts.regular, color: '#676B88', fontSize: 14, lineHeight: 25, marginTop: 12 }, done: { backgroundColor: colors.primary, borderRadius: 14, minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 24 }, doneText: { color: '#FFFFFF', fontFamily: fonts.bold, fontSize: 14 },
});

