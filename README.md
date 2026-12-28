# YSuper-FE

Expo SDK 58, React Native Web and TypeScript. One codebase; Web DEV first, native device builds later.

## Development

Use Node 24, npm ci (keep the checked-in lock). Copy .env.example to .env.local for the public backend HTTPS origin; loopback HTTP is allowed only in the local development build. Do not put secrets, keys or session tokens in EXPO_PUBLIC_*.

    npm ci
    npm run web
    npm run test:api
    npm run lint
    npm run typecheck
    npm run build:web

Web static export is dist/; Vercel config uses the same commands. No provider resource is created merely by this config. Create or connect the approved DEV-only project to Git branch dev, verify node version and the stable branch origin, then set EXPO_PUBLIC_API_BASE_URL to the actual Render DEV URL and redeploy. CI must pass; configure branch-scoped deploy policy rather than automatically publishing main. Never share DEV/PROD variables.

## Architecture and current behavior

- src/app: routes; src/components: UI; src/constants: existing presentation data; src/services/api: per-client public transport, strict origin/DTO, deadline, cancellation and one bounded retry.
- Account > Về YSuper checks GET /api/v1/info and shows real API connection status (not authentication or DB health).
- There is no real login/wallet/SSO yet. Existing home/profile fixture data is illustrative only; replace with authoritative API after authentication.
- Email + password with email verification is the approved MVP. YSuper owns identity; YMo uses a scoped session contract (not local credentials or a shared DB). Browser auth/BFF is planned separately, so no access/refresh token storage here.
- Feature branches → PR → dev; main is release only. PR CI: npm ci, lint/typecheck, public API tests, static export, dependency audit. Do not claim deployment until the exact SHA and browser smoke are verified.
