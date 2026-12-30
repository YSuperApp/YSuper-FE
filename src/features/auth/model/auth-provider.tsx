import { usePathname } from 'expo-router';
import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { createSessionController, initialAuth, type SessionController } from './session-controller';
import { ACCOUNT_URL, createWebSessionClient } from './web-session';

const AuthContext = createContext<SessionController | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const native = Platform.OS !== 'web';
  const path = usePathname();
  const [controller] = useState(() => createSessionController(createWebSessionClient(),
    url => window.location.assign(url), () => {}, native));
  useEffect(() => {
    if (native) return;
    const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('ysuper-session-v1') : null;
    if (channel) channel.onmessage = event => { if (event.data === 'revalidate') controller.invalidate(); };
    controller.setPeerNotifier(() => channel?.postMessage('revalidate'));
    const check = () => { if (document.visibilityState === 'visible') void controller.read(); };
    const onPageShow = () => controller.invalidate();
    window.addEventListener('focus', check); window.addEventListener('pageshow', onPageShow);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.removeEventListener('focus', check); window.removeEventListener('pageshow', onPageShow);
      document.removeEventListener('visibilitychange', check); channel?.close(); controller.setPeerNotifier(() => {});
      controller.dispose();
    };
  }, [controller, native]);
  useEffect(() => {
    if (native) return;
    const url = new URL(window.location.href);
    const result = url.searchParams.get('identity');
    if (url.searchParams.has('identity')) {
      url.searchParams.delete('identity');
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    }
    const notice = result === 'failed' ? 'Không hoàn tất được đăng nhập. Vui lòng bắt đầu lại.' :
      result === 'denied' ? 'Bạn đã từ chối cấp quyền.' : undefined;
    void controller.read(notice);
  }, [controller, native, path]);
  return <AuthContext.Provider value={controller}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const controller = useContext(AuthContext);
  if (!controller) throw new Error('AuthProvider is required');
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot, () => initialAuth);
  return { state, action: controller.action, writeProfile: controller.writeProfile, revalidate: controller.read,
    openAccount: (flow: 'register' | 'verify' | 'recovery') => {
      if (Platform.OS === 'web') window.location.assign(ACCOUNT_URL + '?flow=' + flow);
    } };
}
