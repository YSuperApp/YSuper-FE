import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../../constants/theme';

type State = { status: 'loading' | 'disabled' | 'unavailable' | 'signed_out' | 'local_logout_only' | 'refresh_due' | 'refreshing' | 'logout_required' | 'login_pending' }
  | { status: 'signed_in'; profile: { displayName: string } };
const AUTHORIZE_ORIGIN = 'https://ysuper-be-dev.onrender.com';
const options = { credentials: 'same-origin', cache: 'no-store', redirect: 'error' } as const;

/** Web-only and explicitly distinct from existing mock profile/wallet widgets. */
export function DevIdentity() {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const controller = new AbortController();
    const url = new URL(window.location.href);
    const result = url.searchParams.get('identity');
    async function read() {
      try {
        const res = await fetch('/api/auth', { ...options, signal: controller.signal });
        if (controller.signal.aborted) return;
        if (result === 'failed' || result === 'denied') {
          setNotice(result === 'denied' ? 'Bạn đã từ chối cấp quyền.' : 'Không hoàn tất được đăng nhập. Vui lòng bắt đầu lại.');
          url.searchParams.delete('identity');
          window.history.replaceState(null, '', url.pathname + url.search + url.hash);
        }
        if (res.status === 404) { setState({ status: 'disabled' }); return; }
        if (!res.ok) throw new Error();
        const payload = await res.json();
        if (controller.signal.aborted) return;
        if (payload.status === 'signed_in' && typeof payload.profile?.displayName === 'string') {
          setState({ status: 'signed_in', profile: { displayName: payload.profile.displayName } });
        } else if (payload.status === 'signed_out' || payload.status === 'refresh_due' || payload.status === 'refreshing' || payload.status === 'logout_required' || payload.status === 'login_pending') setState({ status: payload.status });
        else throw new Error();
      } catch {
        if (!controller.signal.aborted) setState({ status: 'unavailable' });
      }
    }
    void read();
    return () => controller.abort();
  }, [attempt]);
  if (Platform.OS !== 'web') return null;
  async function action(kind: 'start' | 'logout' | 'refresh') {
    if (busy) return;
    setBusy(true); setNotice('');
    try {
      const response = await fetch('/api/auth?action=' + kind, {
        ...options, method: 'POST', headers: { 'X-YSUPER-BFF': '1' },
      });
      const data = await response.json();
      if (kind === 'start') {
        if (response.status === 409 && data.status === 'logout_required') { setState({ status: 'logout_required' | 'login_pending' }); return; }
        if (!response.ok || typeof data.authorize !== 'string') throw new Error();
        const target = new URL(data.authorize);
        if (target.origin !== AUTHORIZE_ORIGIN || target.pathname !== '/connect/authorize' ||
            target.username || target.password || target.hash) throw new Error();
        window.location.assign(target.href);
        return;
      }
      if (kind === 'refresh' && response.ok && (data.status === 'refreshed' || data.status === 'active')) { setState({ status: 'loading' }); setAttempt(x => x + 1); return; }
      if (response.ok && (data.status === 'refreshing' || data.status === 'refresh_due' || data.status === 'logout_required')) { setState({ status: data.status }); return; }
      if (response.ok && data.status === 'signed_out') setState({ status: 'signed_out' });
      else if (data.status === 'local_logout_only') setState({ status: 'local_logout_only' });
      else throw new Error();
    } catch {
      setNotice('Chưa xác nhận được thao tác. Vui lòng kiểm tra lại trạng thái.');
    } finally { setBusy(false); }
  }
  const message = state.status === 'loading' ? 'Đang kiểm tra trạng thái…'
    : state.status === 'disabled' ? 'Đăng nhập DEV chưa được kích hoạt.'
    : state.status === 'unavailable' ? 'Tạm thời không kiểm tra được đăng nhập.'
    : state.status === 'local_logout_only' ? 'Đã xóa phiên tại trình duyệt; chưa xác nhận thu hồi phía máy chủ.'
    : state.status === 'login_pending' ? 'Đang chờ hoàn tất đăng nhập. Bạn có thể bắt đầu lại hoặc hủy.'
    : state.status === 'refresh_due' ? 'Phiên truy cập cần được làm mới.'
    : state.status === 'refreshing' ? 'Phiên đang được làm mới ở một yêu cầu khác. Kiểm tra lại trạng thái.'
    : state.status === 'logout_required' ? 'Không xác nhận được phiên hiện tại. Hãy đăng xuất trước khi đăng nhập lại.'
    : state.status === 'signed_in' ? 'Đã xác thực: ' + state.profile.displayName
    : 'Đăng nhập bằng tài khoản thử nghiệm đã xác minh.';
  return <View style={s.card}>
    <Text accessibilityRole="header" style={s.title}>Tài khoản DEV</Text>
    <Text accessibilityLiveRegion="polite" style={s.message}>{message}</Text>
    {notice !== '' && <Text accessibilityLiveRegion="polite" style={s.message}>{notice}</Text>}
    {(state.status === 'signed_out' || state.status === 'signed_in' || state.status === 'refresh_due' || state.status === 'refreshing' || state.status === 'logout_required' || state.status === 'login_pending') && <Pressable
      accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy}
      onPress={() => { void action(state.status !== 'signed_out' ? 'logout' : 'start'); }}
      style={[s.button, busy && s.busy]}><Text style={s.buttonText}>
        {busy ? 'Đang xử lý…' : state.status !== 'signed_out' ? 'Đăng xuất DEV' : 'Đăng nhập DEV'}
      </Text></Pressable>}
    {state.status === 'login_pending' && <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy }}
      disabled={busy} onPress={() => { void action('start'); }} style={[s.button, busy && s.busy]}>
      <Text style={s.buttonText}>Bắt đầu lại đăng nhập</Text></Pressable>}
    {state.status === 'refresh_due' && <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy }}
      disabled={busy} onPress={() => { void action('refresh'); }} style={[s.button, busy && s.busy]}>
      <Text style={s.buttonText}>Làm mới phiên DEV</Text></Pressable>}
    {(state.status === 'unavailable' || state.status === 'local_logout_only' || state.status === 'refreshing') && <Pressable
      accessibilityRole="button" onPress={() => { setState({ status: 'loading' }); setAttempt(x => x + 1); }} style={s.button}>
      <Text style={s.buttonText}>Kiểm tra lại</Text></Pressable>}
  </View>;
}
const s = StyleSheet.create({
  card: { margin: 16, borderRadius: 18, backgroundColor: '#fff', padding: 18, gap: 9 },
  title: { fontFamily: fonts.bold, fontSize: 17, color: colors.ink },
  message: { fontFamily: fonts.regular, fontSize: 13, color: '#676B88', lineHeight: 21 },
  button: { borderRadius: 12, minHeight: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
  busy: { opacity: 0.55 },
  buttonText: { color: '#fff', fontFamily: fonts.bold, fontSize: 14 },
});
