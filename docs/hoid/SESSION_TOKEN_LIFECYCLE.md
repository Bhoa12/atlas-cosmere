# Hoid session token lifecycle

This module is a provider-neutral, in-memory lifecycle adapter for an authenticated
reader session. It supplies short-lived access tokens to the HTTP client boundary;
it does not authenticate users, persist refresh tokens, or implement OAuth.

## Contract

- Inject `loadSession()` and `refreshSession(currentSession)` from the trusted
  authentication integration.
- A session must contain a non-empty `accessToken` and an integer epoch-millisecond
  `expiresAt`.
- Tokens are held only in process memory by this adapter.
- Refresh is attempted inside a configurable expiry window and concurrent callers
  share one refresh operation.
- `clearSession()` invalidates cached credentials and prevents an in-flight refresh
  from restoring a session after logout/account switch.
- Expired sessions are rejected; this module never silently resurrects them.

## Security boundary

The adapter is not an authentication system or secure token vault. Production
integrations must use platform-appropriate secure storage for refresh credentials,
rotate/revoke sessions server-side, validate issuer/audience/signature on the server,
and call `clearSession()` on logout and account changes. Never send provider API
keys or client-owned reading progress through this interface.

## Tests

Run with Node.js:

```sh
node --test src/hoid/client/sessionTokenLifecycle.test.cjs
```
