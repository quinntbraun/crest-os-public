import 'server-only';
import { AuthClient } from '@supabase/auth-js';
import {
  ProviderAuthenticationError,
  configuration,
  providerFetch,
  providerEvidence,
  userIsCurrent,
  uuid,
} from './provider-evidence.ts';
import type { ProviderBinding, ProviderConfiguration } from './provider-evidence.ts';
export { ProviderAuthenticationError } from './provider-evidence.ts';
export type { ProviderBinding, ProviderConfiguration } from './provider-evidence.ts';
const operationMs = 10000;
// Signed AAL1/password reference for trusted server evidence storage only.
// No tokens, MFA evidence, current-session authority or cleanup permission.
export type ProviderPasswordSessionReference = Readonly<{
  issuer: string;
  subject: string;
  sessionId: string;
  passwordAt: number;
  expiresAt: number;
}>;
export type ProviderPasswordSessionObserver = (
  reference: ProviderPasswordSessionReference,
  signal: AbortSignal,
) => Promise<void>;
export type ExistingProviderBinding = { subject: string; sessionId: string };

// Trusted server adapter only: implement using the narrow provider-session reader,
// never a browser claim, getUser alone, or a cached cross-request boolean.
export type LiveProviderSessionLookup = (
  subject: string,
  sessionId: string,
  signal: AbortSignal,
) => Promise<boolean>;
export type ProviderIdentity = Readonly<{
  state: 'provider_verified';
  issuer: string;
  subject: string;
  sessionId: string;
  expiresAt: number;
  passwordAt: number;
  totpAt: number;
  localSessionAndTenantVerificationRequired: true;
}>;

class ProviderLoginMaterial {
  #access: string;
  #refresh: string;
  readonly identity: ProviderIdentity;
  constructor(identity: ProviderIdentity, access: string, refresh: string) {
    this.identity = identity;
    this.#access = access;
    this.#refresh = refresh;
  }
  // Deliberate server-to-encryption-store handoff. No controller returns this.
  tokensForServerStorage(): { accessToken: string; refreshToken: string } {
    return { accessToken: this.#access, refreshToken: this.#refresh };
  }
  toJSON(): never {
    throw new ProviderAuthenticationError();
  }
}

export function createProviderBoundary(
  config: ProviderConfiguration,
  liveSession: LiveProviderSessionLookup,
) {
  const issuer = configuration(config);
  const publicKey = config.publicKey;
  if (typeof liveSession !== 'function') throw new Error('PROVIDER_CONFIGURATION_REQUIRED');

  const evidence = providerEvidence(issuer);
  async function claims(
    access: string,
    binding: ProviderBinding,
    requireMfa: boolean,
    refreshReference = false,
  ) {
    const { firstAt, ...verified } = await evidence(
      access,
      binding,
      'password',
      requireMfa,
      refreshReference,
    );
    return Object.freeze({ ...verified, passwordAt: firstAt });
  }
  async function operation<T>(
    work: (client: InstanceType<typeof AuthClient>, signal: AbortSignal) => Promise<T>,
    external?: AbortSignal,
    singleRefresh = false,
  ): Promise<T> {
    const controller = new AbortController();
    const signal = external ? AbortSignal.any([external, controller.signal]) : controller.signal;
    const timer = setTimeout(() => controller.abort(), operationMs);
    timer.unref();
    let client: InstanceType<typeof AuthClient> | undefined;
    let result: T;
    let disposalFailed = false;
    try {
      if (signal.aborted) throw new ProviderAuthenticationError();
      const current = new AuthClient({
        url: issuer.toString(),
        headers: { apikey: publicKey },
        fetch: providerFetch(issuer, signal, singleRefresh ? 'refresh' : 'login'),
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
        flowType: 'pkce',
        skipAutoInitialize: true,
        debug: false,
        throwOnError: false,
      });
      client = current;
      const interrupted = new Promise<never>((_, reject) =>
        signal.addEventListener('abort', () => reject(new ProviderAuthenticationError()), { once: true }),
      );
      const request = (async () => {
        await current.initialize();
        return work(current, signal);
      })();
      result = await Promise.race([request, interrupted]);
      if (signal.aborted) throw new ProviderAuthenticationError();
    } catch {
      throw new ProviderAuthenticationError();
    } finally {
      clearTimeout(timer);
      controller.abort();
      try {
        await client?.dispose();
      } catch {
        disposalFailed = true;
      }
    }
    if (disposalFailed) throw new ProviderAuthenticationError();
    return result;
  }
  async function verify(
    client: InstanceType<typeof AuthClient>,
    signal: AbortSignal,
    access: string,
    binding: ProviderBinding,
  ): Promise<ProviderIdentity> {
    const started = Date.now();
    let stage = 'signed-claims',
      status: number | null = null;
    try {
      const identity = await claims(access, binding, true);
      stage = 'current-user';
      const { data, error } = await client.getUser(access);
      status =
        typeof error?.status === 'number' &&
        Number.isSafeInteger(error.status) &&
        error.status >= 100 &&
        error.status <= 599
          ? error.status
          : null;
      if (error || !userIsCurrent(data.user, identity.subject, Date.now()))
        throw new ProviderAuthenticationError();
      stage = 'live-provider-session';
      const exists = await liveSession(identity.subject, identity.sessionId, signal);
      stage = 'live-provider-session-result';
      if (exists !== true || signal.aborted || Date.now() >= identity.expiresAt)
        throw new ProviderAuthenticationError();
      return Object.freeze({
        ...identity,
        state: 'provider_verified',
        localSessionAndTenantVerificationRequired: true,
      });
    } catch (error) {
      if (config.environment === 'test')
        try {
          const names = [
            'JWTExpired',
            'JWTClaimValidationFailed',
            'JWSSignatureVerificationFailed',
            'JWKSTimeout',
            'ProviderSessionLookupError',
            'ProviderAuthenticationError',
            'AbortError',
            'TimeoutError',
          ];
          config.testDiagnostic?.(
            Object.freeze({
              component: 'provider-verification',
              stage,
              code: error instanceof Error && names.includes(error.name) ? error.name : 'REFUSED',
              status,
              elapsedMs: Date.now() - started,
              aborted: signal.aborted,
            }),
          );
        } catch {
          /* Diagnostic metadata cannot change authentication. */
        }
      throw error;
    }
  }
  return Object.freeze({
    issuerForServerBinding: () => issuer.toString(),
    signOutLocal(access: string, binding: ExistingProviderBinding, external?: AbortSignal): Promise<void> {
      binding = Object.freeze({ ...binding });
      return operation(async (client) => {
        if (!uuid.test(binding.sessionId)) throw new ProviderAuthenticationError();
        // Reduction of authority only; an expired signed reference is allowed,
        // but the provider may reject it. No implicit refresh or admin key.
        await claims(access, binding, true, true);
        const result = await client.admin.signOut(access, 'local');
        if (result.error) throw new ProviderAuthenticationError();
      }, external);
    },
    refreshForSession(
      tokens: { accessToken: string; refreshToken: string },
      binding: ExistingProviderBinding,
      external?: AbortSignal,
    ): Promise<ProviderLoginMaterial> {
      tokens = Object.freeze({ ...tokens });
      binding = Object.freeze({ ...binding });
      return operation(
        async (client, signal) => {
          if (
            typeof tokens.refreshToken !== 'string' ||
            !/^[-A-Za-z0-9._~]{1,32768}$/.test(tokens.refreshToken) ||
            !uuid.test(binding.sessionId)
          )
            throw new ProviderAuthenticationError();
          const before = await claims(tokens.accessToken, binding, true, true);
          const refreshed = await client.refreshSession({ refresh_token: tokens.refreshToken });
          if (
            refreshed.error ||
            !refreshed.data.session ||
            !refreshed.data.session.refresh_token ||
            refreshed.data.session.refresh_token.length > 32768
          )
            throw new ProviderAuthenticationError();
          const identity = await verify(client, signal, refreshed.data.session.access_token, binding);
          if (identity.passwordAt !== before.passwordAt || identity.totpAt !== before.totpAt)
            throw new ProviderAuthenticationError();
          return new ProviderLoginMaterial(
            identity,
            refreshed.data.session.access_token,
            refreshed.data.session.refresh_token,
          );
        },
        external,
        true,
      );
    },
    verifyAccess(
      access: string,
      binding: ExistingProviderBinding,
      external?: AbortSignal,
    ): Promise<ProviderIdentity> {
      const expected = Object.freeze({ ...binding });
      return operation((client, signal) => {
        if (!uuid.test(expected.sessionId)) throw new ProviderAuthenticationError();
        return verify(client, signal, access, expected);
      }, external);
    },
    authenticatePasswordTotp(
      input: { email: string; password: string; factorId: string; code: string },
      binding: ProviderBinding,
      external?: AbortSignal,
      onPasswordSession?: ProviderPasswordSessionObserver,
    ): Promise<ProviderLoginMaterial> {
      input = Object.freeze({ ...input });
      binding = Object.freeze({ ...binding });
      return operation(async (client, signal) => {
        const started = Date.now();
        let createdSession = false;
        try {
          if (
            !uuid.test(binding.subject) ||
            typeof input.email !== 'string' ||
            !input.email.trim() ||
            input.email.length > 320 ||
            typeof input.password !== 'string' ||
            !input.password ||
            input.password.length > 1024 ||
            typeof input.factorId !== 'string' ||
            !uuid.test(input.factorId) ||
            typeof input.code !== 'string' ||
            !/^\d{6}$/.test(input.code) ||
            binding.sessionId !== undefined ||
            (onPasswordSession !== undefined && typeof onPasswordSession !== 'function')
          )
            throw new ProviderAuthenticationError();
          const signed = await client.signInWithPassword({
            email: input.email.trim(),
            password: input.password,
          });
          createdSession = !!signed.data.session;
          if (signed.error || !signed.data.session || signed.data.user?.id !== binding.subject)
            throw new ProviderAuthenticationError();
          const initial = await claims(signed.data.session.access_token, binding, false);
          if (initial.passwordAt < Math.floor(started / 1000) * 1000) throw new ProviderAuthenticationError();
          // Persist the safe signed reference before profile/MFA I/O. Failure
          // stops the exchange and uses the existing attempt-local cleanup.
          if (onPasswordSession)
            await onPasswordSession(
              Object.freeze({
                issuer: initial.issuer,
                subject: initial.subject,
                sessionId: initial.sessionId,
                passwordAt: initial.passwordAt,
                expiresAt: initial.expiresAt,
              }),
              signal,
            );
          if (signal.aborted) throw new ProviderAuthenticationError();
          const profile = await client.getUser(signed.data.session.access_token);
          if (
            profile.error ||
            !userIsCurrent(profile.data.user, binding.subject, Date.now()) ||
            !profile.data.user?.factors?.some(
              (f) => f.id === input.factorId && f.factor_type === 'totp' && f.status === 'verified',
            )
          )
            throw new ProviderAuthenticationError();
          const mfa = await client.mfa.challengeAndVerify({ factorId: input.factorId, code: input.code });
          if (
            mfa.error ||
            !mfa.data?.access_token ||
            !mfa.data.refresh_token ||
            mfa.data.refresh_token.length > 32768
          )
            throw new ProviderAuthenticationError();
          const identity = await verify(client, signal, mfa.data.access_token, {
            subject: binding.subject,
            sessionId: initial.sessionId,
          });
          if (
            identity.passwordAt < Math.floor(started / 1000) * 1000 ||
            identity.totpAt < Math.floor(started / 1000) * 1000
          )
            throw new ProviderAuthenticationError();
          return new ProviderLoginMaterial(identity, mfa.data.access_token, mfa.data.refresh_token);
        } catch {
          // This client owns only this attempt's newly created session. Local
          // signout must never log out an already authenticated second device.
          if (createdSession && !signal.aborted) {
            try {
              await client.signOut({ scope: 'local' });
            } catch {
              /* best effort; no raw SDK cause */
            }
          }
          throw new ProviderAuthenticationError();
        }
      }, external);
    },
  });
}
