import 'server-only';
import type { User } from '@supabase/auth-js';
import { compactVerify, createRemoteJWKSet, customFetch, decodeJwt, jwtVerify } from 'jose';
import type { JWTPayload, JWSHeaderParameters } from 'jose';

export const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const requestMs = 3000;

export class ProviderAuthenticationError extends Error {
  constructor() {
    super('PROVIDER_AUTHENTICATION_FAILED');
    this.name = 'ProviderAuthenticationError';
  }
}
export type ProviderBinding = { subject: string; sessionId?: string };

export type ProviderConfiguration = {
  issuer: string;
  publicKey: string;
  environment: 'production' | 'test';
  testDiagnostic?: (
    detail: Readonly<{
      component: 'provider-verification';
      stage: string;
      code: string;
      status: number | null;
      elapsedMs: number;
      aborted: boolean;
    }>,
  ) => void;
};

export function configuration(config: ProviderConfiguration): URL {
  try {
    const url = new URL(config.issuer);
    if (
      !['production', 'test'].includes(config.environment) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      url.pathname !== '/auth/v1' ||
      url.toString() !== config.issuer ||
      !(
        (url.protocol === 'https:' && url.port === '') ||
        (config.environment === 'test' &&
          url.protocol === 'http:' &&
          ['127.0.0.1', '[::1]'].includes(url.hostname))
      ) ||
      !/^sb_publishable_[A-Za-z0-9_-]{16,300}$/.test(config.publicKey)
    )
      throw new Error();
    return url;
  } catch {
    throw new Error('PROVIDER_CONFIGURATION_REQUIRED');
  }
}

// Each short-lived client receives one endpoint profile. The browser session
// service never receives enrollment, reset, password update or global logout.
export function providerFetch(
  issuer: URL,
  operation?: AbortSignal,
  profile: 'login' | 'refresh' | 'enroll' | 'recover' | 'reduce' = 'login',
): typeof fetch {
  const singleRefresh = profile === 'refresh';
  const bounded: typeof fetch = async (input, init) => {
    const url = new URL(
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url,
    );
    const method = (init?.method ?? 'GET').toUpperCase();
    const path = url.pathname.slice(issuer.pathname.length);
    const enrollment = profile === 'enroll' && method === 'POST' && path === '/factors' && !url.search;
    const maximumBytes = enrollment ? 1024 * 1024 : 128 * 1024;
    const allowed =
      enrollment ||
      (profile === 'recover' &&
        !url.search &&
        ((method === 'POST' && (path === '/recover' || path === '/verify')) ||
          (method === 'PUT' && path === '/user'))) ||
      ((profile === 'reduce' || profile === 'recover') &&
        method === 'POST' &&
        path === '/logout' &&
        url.search === '?scope=global') ||
      (method === 'GET' && (path === '/user' || path === '/.well-known/jwks.json') && !url.search) ||
      ((profile === 'login' || profile === 'enroll') &&
        method === 'POST' &&
        path === '/token' &&
        url.search === '?grant_type=password') ||
      (singleRefresh &&
        method === 'POST' &&
        path === '/token' &&
        url.search === '?grant_type=refresh_token') ||
      (method === 'POST' && path === '/logout' && url.search === '?scope=local') ||
      (method === 'POST' && /^\/factors\/[a-f0-9-]{36}\/(challenge|verify)$/.test(path) && !url.search);
    if (
      url.origin !== issuer.origin ||
      !url.pathname.startsWith(`${issuer.pathname}/`) ||
      url.username ||
      url.password ||
      url.hash ||
      !allowed
    )
      throw new ProviderAuthenticationError();
    const signals = [AbortSignal.timeout(requestMs)];
    if (operation) signals.push(operation);
    const response = await fetch(url, {
      ...init,
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.any(signals),
    });
    const length = Number(response.headers.get('content-length'));
    if (Number.isFinite(length) && length > maximumBytes) {
      await response.body?.cancel();
      throw new ProviderAuthenticationError();
    }
    const reader = response.body?.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    if (reader) {
      try {
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          size += part.value.byteLength;
          if (size > maximumBytes) throw new ProviderAuthenticationError();
          chunks.push(part.value);
        }
      } finally {
        await reader.cancel().catch(() => undefined);
        reader.releaseLock();
      }
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    // Never forward provider Set-Cookie or incidental headers to a future browser.
    return new Response([204, 205, 304].includes(response.status) ? null : bytes, {
      status: response.status,
      headers: { 'content-type': response.headers.get('content-type') ?? 'application/json' },
    });
  };
  if (!singleRefresh) return bounded;
  return async (input, init) => {
    const url = new URL(
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url,
    );
    if (url.pathname === `${issuer.pathname}/token` && url.search === '?grant_type=refresh_token') {
      // The SDK retries transient refresh failures. An uncertain single-use
      // exchange must instead fail once so the caller can invalidate locally.
      try {
        const response = await bounded(input, init);
        if (response.ok) return response;
      } catch {
        /* generic non-retryable SDK result */
      }
      return new Response(
        JSON.stringify({ code: 'crest_refresh_failed', msg: 'PROVIDER_AUTHENTICATION_FAILED' }),
        { status: 400, headers: { 'content-type': 'application/json' } },
      );
    }
    return bounded(input, init);
  };
}

export function confirmedUser(user: User | null, subject: string, now: number): user is User {
  if (
    !user ||
    user.id !== subject ||
    user.role !== 'authenticated' ||
    user.aud !== 'authenticated' ||
    user.is_anonymous !== false ||
    !user.email_confirmed_at ||
    !Number.isFinite(Date.parse(user.email_confirmed_at)) ||
    Date.parse(user.email_confirmed_at) > now ||
    user.deleted_at
  )
    return false;
  if (
    user.banned_until &&
    (!Number.isFinite(Date.parse(user.banned_until)) || Date.parse(user.banned_until) > now)
  )
    return false;
  return true;
}
export function userIsCurrent(user: User | null, subject: string, now: number): boolean {
  return (
    confirmedUser(user, subject, now) &&
    !!user.factors?.some((f) => f.factor_type === 'totp' && f.status === 'verified' && uuid.test(f.id))
  );
}

export function providerEvidence(issuer: URL) {
  const keys = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`), {
    timeoutDuration: requestMs,
    cacheMaxAge: 600000,
    cooldownDuration: 30000,
    [customFetch]: providerFetch(issuer),
  }); // Cache public keys only; JWT/user/provider-session observations are never cached.

  return async function claims(
    access: string,
    binding: ProviderBinding,
    required: 'password' | 'recovery',
    requireMfa: boolean,
    refreshReference = false,
  ) {
    if (
      typeof access !== 'string' ||
      access.length > 32768 ||
      !uuid.test(binding.subject) ||
      (binding.sessionId !== undefined && !uuid.test(binding.sessionId))
    )
      throw new ProviderAuthenticationError();
    const now = Date.now();
    let payload: JWTPayload, protectedHeader: JWSHeaderParameters;
    if (refreshReference) {
      // Signature-verified historical AMR reference only. It never produces
      // provider evidence; refreshed credentials must pass normal verification.
      const signed = await compactVerify(access, keys, { algorithms: ['ES256', 'RS256'] });
      payload = decodeJwt(access);
      protectedHeader = signed.protectedHeader;
    } else {
      ({ payload, protectedHeader } = await jwtVerify(access, keys, {
        issuer: issuer.toString(),
        audience: 'authenticated',
        algorithms: ['ES256', 'RS256'],
        requiredClaims: ['sub', 'session_id', 'exp', 'iat', 'aal', 'role', 'is_anonymous', 'amr'],
        clockTolerance: 0,
        currentDate: new Date(now),
      }));
    }
    if (
      protectedHeader.typ !== 'JWT' ||
      typeof protectedHeader.kid !== 'string' ||
      !/^[A-Za-z0-9_-]{1,128}$/.test(protectedHeader.kid) ||
      protectedHeader.jku !== undefined ||
      protectedHeader.x5u !== undefined ||
      protectedHeader.crit !== undefined ||
      protectedHeader.b64 !== undefined ||
      payload.iss !== issuer.toString() ||
      payload.sub !== binding.subject ||
      typeof payload.session_id !== 'string' ||
      !uuid.test(payload.session_id) ||
      (binding.sessionId !== undefined && payload.session_id !== binding.sessionId) ||
      payload.aud !== 'authenticated' ||
      payload.role !== 'authenticated' ||
      payload.is_anonymous !== false ||
      !Number.isSafeInteger(payload.iat! * 1000) ||
      !Number.isSafeInteger(payload.exp! * 1000) ||
      !Number.isSafeInteger(payload.iat) ||
      !Number.isSafeInteger(payload.exp) ||
      payload.iat! * 1000 > now ||
      (!refreshReference && payload.exp! * 1000 <= now) ||
      payload.exp! <= payload.iat! ||
      (payload.nbf !== undefined &&
        (!Number.isSafeInteger(payload.nbf) ||
          !Number.isSafeInteger(payload.nbf * 1000) ||
          payload.nbf * 1000 > now)) ||
      payload.aal !== (requireMfa ? 'aal2' : 'aal1') ||
      !Array.isArray(payload.amr)
    )
      throw new ProviderAuthenticationError();
    const references = payload.amr as { method?: unknown; timestamp?: unknown }[];
    if (
      references.some(
        (r) =>
          !r ||
          typeof r.method !== 'string' ||
          typeof r.timestamp !== 'number' ||
          !Number.isSafeInteger(r.timestamp) ||
          r.timestamp < 0 ||
          r.timestamp * 1000 > now ||
          r.timestamp > payload.iat!,
      )
    )
      throw new ProviderAuthenticationError();
    const at = (methods: string[]) => {
      const values = references
        .filter((r) => typeof r.method === 'string' && methods.includes(r.method))
        .map((r) => r.timestamp);
      if (
        !values.length ||
        !values.every(
          (v) =>
            typeof v === 'number' &&
            Number.isSafeInteger(v) &&
            v >= 0 &&
            v * 1000 <= now &&
            v <= payload.iat!,
        )
      )
        throw new ProviderAuthenticationError();
      return Math.max(...(values as number[])) * 1000;
    };
    const firstAt = at(required === 'password' ? ['password'] : ['otp', 'recovery']);
    const totpAt = requireMfa ? at(['totp', 'mfa/totp']) : 0;
    return Object.freeze({
      issuer: issuer.toString(),
      subject: binding.subject,
      sessionId: payload.session_id,
      expiresAt: payload.exp! * 1000,
      firstAt,
      totpAt,
    });
  };
}
