import { useState } from 'react';
import { TextInput, ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../../../shared/theme/tokens';
import { useAuth } from '../model/auth-provider';
import type { Profile } from '../model/web-session';

function EditName({ profile, save }: { profile: Profile; save: (p: Profile) => void }) {
  const [value,setValue] = useState(profile.displayName);
  const valid = !!value.trim() && value.trim().length <= 80 && value.trim() !== profile.displayName && !/[\u0000-\u001f\u007f-\u009f]/u.test(value);
  return <View style={s.editor}>
    <Text style={s.fieldLabel}>Tên hiển thị</Text>
    <TextInput accessibilityLabel="Tên hiển thị" style={s.input} value={value} onChangeText={setValue} maxLength={80} autoCapitalize="words" />
    <Pressable accessibilityRole="button" accessibilityState={{disabled: !valid}} disabled={!valid} onPress={() => save({displayName:value.trim(),version:profile.version})} style={[s.button,!valid && s.dim]}><Text style={s.buttonText}>Lưu tên hiển thị</Text></Pressable>
  </View>;
}

export function DevIdentity() {
  const { state, action, writeProfile, revalidate, openAccount } = useAuth();
  const busy = state.busy !== null;
  const status = state.status;
  const message = status === 'loading' ? 'Đang kiểm tra phiên…'
    : status === 'disabled' ? 'Đăng nhập chưa được kích hoạt trên môi trường này.'
    : status === 'unsupported' ? 'Đăng nhập trên ứng dụng di động sẽ có sau khi hoàn tất tích hợp thiết bị.'
    : status === 'unavailable' ? 'Chưa thể kiểm tra phiên đăng nhập.'
    : status === 'local_logout_only' ? 'Bạn đã thoát phiên trên trình duyệt.'
    : status === 'authenticating' ? 'Đang chuyển tới trang đăng nhập an toàn…'
    : status === 'login_pending' ? 'Bạn chưa hoàn tất đăng nhập.'
    : status === 'refresh_due' ? 'Phiên truy cập cần được làm mới.'
    : status === 'refreshing' ? 'Phiên đang được làm mới. Bạn có thể kiểm tra lại.'
    : status === 'logout_required' ? 'Phiên không còn hợp lệ. Đăng xuất trước khi đăng nhập lại.'
    : status === 'signed_in' ? 'Bạn đang đăng nhập trên thiết bị này.'
    : 'Đăng nhập để sử dụng tài khoản YSuper.';
  const canLogout = ['signed_in', 'login_pending', 'refresh_due', 'refreshing', 'logout_required'].includes(status);
  const showGuestLinks = status === 'signed_out' || status === 'login_pending';
  const button = (label: string, onPress: () => void, secondary = false, disabled = busy) =>
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.button, secondary && s.secondaryButton, (disabled || pressed) && s.dim]}>
      <Text style={[s.buttonText, secondary && s.secondaryText]}>{label}</Text>
    </Pressable>;
  return <View style={s.card}>
    <Text accessibilityRole="header" style={s.title}>{status === 'signed_in' ? 'Phiên đăng nhập' : 'Tài khoản YSuper'}</Text>
    <View style={s.messageRow}>{(status === 'loading' || status === 'authenticating') && <ActivityIndicator color={colors.primary} />}
      <Text accessibilityLiveRegion="polite" style={s.message}>{message}</Text></View>
    {!!state.notice && <Text accessibilityLiveRegion="polite" style={s.notice}>{state.notice}</Text>}
    {status === 'signed_out' && button('Đăng nhập', () => void action('start'))}
    {status === 'login_pending' && button('Bắt đầu lại đăng nhập', () => void action('start'))}
    {status === 'refresh_due' && button('Làm mới phiên', () => void action('refresh'))}
    {state.status === 'signed_in' && <EditName key={state.profile.version} profile={state.profile} save={p => void writeProfile(p)} />}
    {canLogout && button('Đăng xuất', () => void action('logout'), true)}
    {['unavailable', 'local_logout_only', 'refreshing', 'authenticating'].includes(status) &&
      button('Kiểm tra lại', () => void revalidate(''), true)}
    {showGuestLinks && <View style={s.links}>
      <Pressable accessibilityRole="button" disabled={busy} onPress={() => openAccount('register')} style={s.link}><Text style={s.linkText}>Tạo tài khoản</Text></Pressable>
      <Pressable accessibilityRole="button" disabled={busy} onPress={() => openAccount('verify')} style={s.link}><Text style={s.linkText}>Xác minh email</Text></Pressable>
      <Pressable accessibilityRole="button" disabled={busy} onPress={() => openAccount('recovery')} style={s.link}><Text style={s.linkText}>Quên mật khẩu?</Text></Pressable>
    </View>}
  </View>;
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: 22, borderWidth: 1, borderColor: colors.border, padding: 20, gap: 12 },
  title: { fontFamily: fonts.bold, color: colors.ink, fontSize: 19 },
  messageRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  message: { flex: 1, fontFamily: fonts.regular, color: '#545C7D', fontSize: 13, lineHeight: 22 },
  notice: { fontFamily: fonts.medium, color: '#4E527A', backgroundColor: colors.primarySoft, borderRadius: 10, padding: 12, fontSize: 13, lineHeight: 21 },
  button: { backgroundColor: colors.primary, minHeight: 48, borderRadius: 14, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12 },
  secondaryButton: { backgroundColor: colors.surface, borderWidth: 1, borderColor: '#C9D5FF' },
  buttonText: { fontFamily: fonts.bold, color: '#FFF', fontSize: 14 }, secondaryText: { color: colors.primary },
  editor: { gap: 8 }, fieldLabel: { fontFamily: fonts.semibold, fontSize: 13, color: colors.ink }, input: { minHeight: 48, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, color: colors.ink, backgroundColor: colors.surface, fontFamily: fonts.regular, fontSize: 14 },
  dim: { opacity: 0.62 }, links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 14 },
  link: { minHeight: 44, justifyContent: 'center' }, linkText: { fontFamily: fonts.semibold, color: colors.primary, fontSize: 12 },
});
