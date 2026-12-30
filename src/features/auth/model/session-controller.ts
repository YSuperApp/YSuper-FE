import type { AuthAction, AuthSnapshot, AuthStatus, Profile, SessionClient } from './web-session';

export const initialAuth: AuthSnapshot = { status: 'loading', busy: null, notice: '' };
const unavailable = 'Tạm thời không thể xác nhận phiên. Vui lòng kiểm tra lại.';
const allowed = (status: AuthStatus['status'], kind: AuthAction) =>
  kind === 'start' ? status === 'signed_out' || status === 'login_pending' :
  kind === 'refresh' ? status === 'refresh_due' :
  ['signed_in', 'refresh_due', 'refreshing', 'logout_required', 'login_pending'].includes(status);

export function createSessionController(client: SessionClient, navigate: (url: string) => void, invalidatePeers: () => void, native = false) {
  let snapshot: AuthSnapshot = native ? { status: 'unsupported', busy: null, notice: '' } : initialAuth;
  const listeners = new Set<() => void>();
  let read: { abort: AbortController; task: Promise<void> } | null = null;
  let mutation: AbortController | null = null;
  let generation = 0;
  let needsCheck = false;
  let notifyPeers = invalidatePeers;
  function publish(value: AuthStatus, busy: AuthAction | 'profile' | null = null, notice = '') {
    snapshot = { ...value, busy, notice };
    for (const listener of listeners) listener();
  }
  function interruptRead() { generation++; read?.abort.abort(); read = null; }
  async function check(notice = snapshot.notice) {
    if (native) return;
    if (mutation) { needsCheck = true; return; }
    if (read) return read.task;
    const abort = new AbortController(), token = ++generation;
    publish({ status: 'loading' }, null, notice);
    const task = (async () => {
      try {
        const session = await client.read(abort.signal);
        if (token === generation && !abort.signal.aborted) publish(session, null, notice);
      } catch { if (token === generation && !abort.signal.aborted) publish({ status: 'unavailable' }, null, unavailable); }
      finally { if (token === generation) read = null; }
    })();
    read = { abort, task };
    return task;
  }
  async function action(kind: AuthAction) {
    // Synchronous exclusion handles repeated presses before React renders disabled state.
    if (native || mutation || !allowed(snapshot.status, kind)) return;
    interruptRead();
    const abort = new AbortController(); mutation = abort;
    publish({ status: kind === 'start' ? 'authenticating' : 'loading' }, kind);
    let recheck = false;
    try {
      const result = await client.action(kind, abort.signal);
      if (abort.signal.aborted) return;
      switch (result.status) {
        case 'authorize': navigate(result.url); publish({ status: 'authenticating' }); return;
        case 'local_logout_only': publish({ status: result.status }, null, 'Đã xóa phiên trình duyệt; chưa xác nhận thu hồi phía máy chủ.'); break;
        case 'signed_out': publish({ status: result.status }, null, kind === 'logout' ? 'Đã đăng xuất.' : 'Phiên đã hết hạn.'); break;
        case 'active': case 'refreshed': recheck = true; break;
        default: publish({ status: result.status }); break;
      }
      notifyPeers();
    } catch {
      if (!abort.signal.aborted) publish({ status: 'unavailable' }, null, unavailable);
    } finally {
      if (mutation === abort) mutation = null;
      if (!abort.signal.aborted && (recheck || needsCheck) && snapshot.status !== 'authenticating') {
        needsCheck = false;
        await check();
      }
    }
  }
  async function writeProfile(input: Profile) {
    if (native || mutation || snapshot.status !== 'signed_in' || snapshot.profile.version !== input.version) return;
    const displayName = input.displayName.trim();
    if (!displayName || displayName.length > 80 || /[\u0000-\u001f\u007f-\u009f]/u.test(displayName)) return;
    interruptRead();
    const abort = new AbortController(); mutation = abort;
    publish({ status: 'loading' }, 'profile');
    let notice = 'Chưa xác nhận được kết quả lưu. Kiểm tra lại trước khi sửa.';
    try {
      const result = await client.writeProfile({displayName,version:input.version}, abort.signal);
      if (abort.signal.aborted) return;
      notice = result === 'updated' ? 'Đã cập nhật tên hiển thị.' :
        result === 'conflict' ? 'Hồ sơ đã thay đổi. Kiểm tra tên mới trước khi sửa lại.' :
        result === 'forbidden' ? 'Phiên này chưa được cấp quyền sửa. Vui lòng đăng xuất và đăng nhập lại.' :
        result === 'invalid' ? 'Tên hiển thị không hợp lệ.' : 'Phiên không còn hợp lệ.';
      notifyPeers();
    } catch { /* A timeout may have committed. Never automatically retry or claim success. */ }
    finally {
      if (mutation === abort) mutation = null;
      if (!abort.signal.aborted) { needsCheck = false; await check(notice); }
    }
  }
  function dispose() { interruptRead(); mutation?.abort(); mutation = null; needsCheck = false; }
  // Peer notification contains no identity, only an instruction to revalidate the BFF cookie.
  function invalidate() { if (!native) { interruptRead(); void check(''); } }
  return { read: check, action, writeProfile, invalidate, dispose, setPeerNotifier: (notify: () => void) => { notifyPeers = notify; }, subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; }, getSnapshot: () => snapshot };
}
export type SessionController = ReturnType<typeof createSessionController>;
