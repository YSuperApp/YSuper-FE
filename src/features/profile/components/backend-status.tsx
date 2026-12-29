import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '../../../shared/theme/tokens';
import { ApiError, createPublicApiClient, type ApplicationInfo } from '../../../shared/api/client';

type State = { kind: 'loading' | 'unconfigured' | 'error' } | { kind: 'ready'; info: ApplicationInfo };

/** Deliberately checks the public API only, not authentication or database readiness. */
export function BackendStatus() {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<State>({ kind: 'loading' });
  useEffect(() => {
    const controller = new AbortController();
    const read = async () => {
      try {
        const client = createPublicApiClient(process.env.EXPO_PUBLIC_API_BASE_URL, {
          allowLocalHttp: __DEV__,
        });
        const info = await client.getInfo(controller.signal);
        if (!controller.signal.aborted) setState({ kind: 'ready', info });
      } catch (error) {
        if (!controller.signal.aborted) {
          setState({ kind: error instanceof ApiError && error.kind === 'configuration' ? 'unconfigured' : 'error' });
        }
      }
    };
    void read();
    return () => controller.abort();
  }, [attempt]);

  const message = state.kind === 'ready' ? `Đã kết nối API · ${state.info.name} ${state.info.version}`
    : state.kind === 'loading' ? 'Đang kiểm tra kết nối API…'
    : state.kind === 'unconfigured' ? 'Chưa cấu hình kết nối API.'
    : 'Chưa kết nối được API.';
  return <View style={s.container}>
    <Text accessibilityLiveRegion="polite" style={[s.message, state.kind === 'ready' && s.ready]}>{message}</Text>
    {state.kind === 'error' && <Pressable accessibilityRole="button" onPress={() => {
      setState({ kind: 'loading' });
      setAttempt(value => value + 1);
    }} style={s.retry}><Text style={s.retryText}>Thử lại</Text></Pressable>}
  </View>;
}

const s = StyleSheet.create({
  container: { gap: 8, marginTop: 16, borderRadius: 12, backgroundColor: '#F2F3FF', padding: 12 },
  message: { fontFamily: fonts.regular, color: '#676B88', fontSize: 13, lineHeight: 20 },
  ready: { color: '#157347' },
  retry: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center' },
  retryText: { color: colors.primary, fontFamily: fonts.bold, fontSize: 13 },
});
