-- V2 REVIEW CANDIDATE ONLY. Never execute against Neon without a separately approved BE migration/checksum.
-- A private owner must create the NOINHERIT login separately; this file creates neither roles nor credentials.
BEGIN;
CREATE TABLE public."IdentityWebSessions" (
  id_digest text PRIMARY KEY CHECK (id_digest ~ '^[0-9a-f]{64}$'),
  version uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  expires_at timestamptz NOT NULL CHECK (expires_at > created_at AND expires_at <= created_at + interval '604800 seconds'),
  access_expires_at timestamptz NOT NULL CHECK (access_expires_at <= expires_at),
  state text NOT NULL CHECK (state IN ('active','refreshing','terminal')),
  lease_until timestamptz,
  ciphertext text,
  revocation_ciphertext text CHECK (revocation_ciphertext IS NULL OR length(revocation_ciphertext) BETWEEN 39 AND 8192),
  CHECK ((state = 'terminal' AND ciphertext IS NULL AND lease_until IS NULL)
    OR (state = 'active' AND ciphertext IS NOT NULL AND lease_until IS NULL)
    OR (state = 'refreshing' AND ciphertext IS NOT NULL AND lease_until IS NOT NULL AND lease_until <= expires_at)),
  CHECK (ciphertext IS NULL OR length(ciphertext) BETWEEN 39 AND 32768)
);
CREATE INDEX ix_identity_web_sessions_expiry ON public."IdentityWebSessions" (expires_at);
REVOKE ALL ON public."IdentityWebSessions" FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO ysuper_web_bff;
GRANT SELECT ON public."IdentityWebSessions" TO ysuper_web_bff;
GRANT INSERT (id_digest,version,expires_at,access_expires_at,state,ciphertext,revocation_ciphertext)
  ON public."IdentityWebSessions" TO ysuper_web_bff;
GRANT UPDATE (version, access_expires_at, state, lease_until, ciphertext, revocation_ciphertext)
  ON public."IdentityWebSessions" TO ysuper_web_bff;
CREATE TABLE public."IdentityWebBrowsers" (
  id_digest text PRIMARY KEY CHECK (id_digest ~ '^[0-9a-f]{64}$'),
  phase text NOT NULL CHECK (phase IN ('idle','pending','claimed','active')),
  tx_digest text CHECK (tx_digest IS NULL OR tx_digest ~ '^[0-9a-f]{64}$'),
  tx_expires_at timestamptz,
  session_digest text REFERENCES public."IdentityWebSessions"(id_digest),
  changed_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  CHECK ((phase='idle' AND tx_digest IS NULL AND tx_expires_at IS NULL AND session_digest IS NULL)
      OR (phase IN ('pending','claimed') AND tx_digest IS NOT NULL AND tx_expires_at IS NOT NULL AND session_digest IS NULL)
      OR (phase='active' AND tx_digest IS NULL AND tx_expires_at IS NULL AND session_digest IS NOT NULL))
);
CREATE UNIQUE INDEX ix_identity_web_browser_session ON public."IdentityWebBrowsers"(session_digest) WHERE session_digest IS NOT NULL;
CREATE INDEX ix_identity_web_browser_changed ON public."IdentityWebBrowsers"(changed_at);
REVOKE ALL ON public."IdentityWebBrowsers" FROM PUBLIC;
GRANT SELECT ON public."IdentityWebBrowsers" TO ysuper_web_bff;
GRANT INSERT (id_digest,phase,tx_digest,tx_expires_at,session_digest) ON public."IdentityWebBrowsers" TO ysuper_web_bff;
GRANT UPDATE (phase,tx_digest,tx_expires_at,session_digest,changed_at) ON public."IdentityWebBrowsers" TO ysuper_web_bff;
COMMIT;
