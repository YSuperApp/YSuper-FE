# DEV web OIDC / BFF — gated release candidate

- Only https://ysuper-fe-dev.vercel.app and exact issuer https://ysuper-be-dev.onrender.com/
  (canonical trailing slash), public client `ysuper-web-dev`, HTTPS callback
  `https://ysuper-fe-dev.vercel.app/api/auth-callback`. No aliases, previews, wildcard,
  request-controlled issuer/return path/redirect/client/scope, external email or native app.
- Vercel Other/Node 24 static Expo + two root API .mjs Node functions. No new dependencies.
  Public UI only calls same-origin `/api/auth`. Login start POST requires exact Origin +
  custom header; generated state/nonce/S256 verifier, AES-256-GCM protected short-lived
  HttpOnly Secure SameSite=Lax transaction cookie (5 min). Browser goes to BE issuer
  for credential login and explicit consent; no credential entry on FE.
- Callback top-level GET checks state, exact origin and path, duplicates/errors and optional
  issuer, exchanges code only server-side with verifier and exact registered URI. Uses fixed
  HTTPS discovery, issuer/endpoint/JWKS checks and RS256 signature with unique signing kid,
  issuer/audience/azp, nonce, sub, iat/exp/nbf and at_hash if present. Checks /me against
  verified subject. No token/claim/exception in client JSON, redirect or app logs.
- Access-only grant `openid profile.read`, no offline_access/refresh token, no profile writes.
  Access token is encrypted/authenticated in HttpOnly Secure SameSite=Strict host cookie;
  browser holds ciphertext (replayable as a session cookie; NOT a server-side durable session
  store). Max 15m, bounded 3800-character value, fail closed if oversized, no sliding renewal.
  Logout POST invokes authoritative BE revoke, deletes local cookie; failure explicitly
  reports local-only logout. No refresh rotation in BFF yet: design durable server-side
  session store, concurrency/atomic rotation, account-switch and replay handling before
  enabling refresh (BE's tested 7-day absolute policy stays unchanged). No localStorage,
  sessionStorage, JavaScript-readable credentials, persistent user profile, proxy arbitrary URL,
  or token return to FE. Existing illustrative profile/points/wallet unchanged, separate real
  DEV card. Native and production remain untouched.
- CI test uses generated RSA JWK + synthetic protocol responses, no actual account/cloud
  tokens, tests signature, issuer, scope, subject, nonce, state, cookie, CSRF, expiry, logout,
  callback replay assumption (provider single-use code). Backend CI independently exercises
  actual HTTPS native consent form, read-only token issuance and cookie size budget.
  Full cross-provider browser/transport and load/replay/rotation UAT pending.
- Server-only variables: `YSUPER_BFF_ENABLED` (absent/false by default), and a randomly
  generated 32-byte base64url AES key in `YSUPER_BFF_COOKIE_KEY`. Must be injected into
  exact Vercel DEV-only project after separate owner approval; do not copy into EXPO_PUBLIC,
  Git, logs or chat; never reuse Render certificates as cookie key; rotating key invalidates
  active cookie state. No secret or flag created/changed by this PR.
- Confirm actual Vercel routing, build/CI deployment gate, provider access-log redaction
  for callback code/state/query, trustworthy proxy and BE encrypted DP readiness. Keep
  both BE flags and BFF flag disabled until approved grants/client/role, synthetic private
  mailbox/operator, secret management, HTTPS trust, and operator-assisted browser UAT.
  No public email or production activation.
