# Phase 01 DEV release verification

- Stable DEV FE: https://ysuper-fe-dev.vercel.app; DEV API: https://ysuper-be-dev.onrender.com.
- CI verify runs lint, types, API unit tests, static export and public DEV HTTP smoke. The smoke checks the existing stable DEV backend, not the unpromoted PR preview. No credentials or mutations.
- Vercel GitHub Deployment Checks may consume the existing `verify` job directly for push/PR CI; repository_dispatch is unnecessary for this workflow (and dispatch requires a default-branch workflow). Verify the new dev SHA is promoted only after its own check passes.
- Existing npm audit on DEV SHA 8d46e36 reports 8 findings (6 moderate, 2 high). css-what/domutils transitive via react-native-svg/lucide-react-native, no fix offered; minimatch via @expo/fingerprint, suggested force downgrade to Expo 52 would break current SDK 58. Do not run npm audit fix --force. Source review: static locally bundled icon/vector definitions, no user-supplied SVG/XML/selector input. This reduces exposed attack surface, not a patch or removal of findings. No untrusted SVG, DOM or glob inputs may be introduced. Dependency audit stays visible; security issue #2 remains open until remediation or documented owner risk acceptance. Re-run audit on each change.
- No main/production/YMo resource changes. Independent review and branch protection remain separate controls.
