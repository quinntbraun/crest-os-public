import 'server-only';
import { AuthClient } from '@supabase/auth-js';
import { createProviderBoundary } from '../security/provider-auth.ts';
import type { LiveProviderSessionLookup, ProviderConfiguration } from '../security/provider-auth.ts';
import {
  configuration,
  confirmedUser,
  providerEvidence,
  providerFetch,
  uuid,
} from '../security/provider-evidence.ts';

export class OwnerAccessError extends Error {
  constructor() {
    super('OWNER_ACCESS_REVIEW_REQUIRED');
    this.name = 'OwnerAccessError';
  }
}

export function checkOwnerAccess(value: unknown): asserts value {
  if (!value) throw new OwnerAccessError();
}

type Credentials = Readonly<{ email: string; password: string }>;
export type OwnerProof = Credentials & Readonly<{ factorId: string; code: string }>;
export type ResetProof = OwnerProof & Readonly<{ emailCode: string }>;
function validEmail(value: string) {
  return typeof value === 'string' && value.length <= 320 && /^[^@\s\p{C}]+@[^@\s\p{C}]+$/u.test(value);
}
function validCredentials(input: Credentials) {
  checkOwnerAccess(
    validEmail(input.email) &&
      typeof input.password === 'string' &&
      input.password.length > 0 &&
      input.password.length <= 1024 &&
      !/[\0\r\n]/.test(input.password),
  );
}

// Isolated, operator-attended workflow. No admin API key, arbitrary URL,
// business-data access, session cookie, persisted token or public route.
export function ownerProvider(
  config: ProviderConfiguration,
  subject: string,
  live: LiveProviderSessionLookup,
) {
  const issuer = configuration(config);
  const publicKey = config.publicKey;
  checkOwnerAccess(uuid.test(subject) && typeof live === 'function');
  const evidence = providerEvidence(issuer);
  const login = createProviderBoundary(config, live);
  async function withClient<T>(
    profile: 'enroll' | 'recover' | 'reduce',
    work: (client: InstanceType<typeof AuthClient>, signal: AbortSignal) => Promise<T>,
  ) {
    const signal = AbortSignal.timeout(profile === 'enroll' ? 180000 : 20000);
    const client = new AuthClient({
      url: issuer.href,
      headers: { apikey: publicKey },
      fetch: providerFetch(issuer, signal, profile),
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
      flowType: 'pkce',
      skipAutoInitialize: true,
      debug: false,
      throwOnError: false,
    });
    try {
      await client.initialize();
      const result = await work(client, signal);
      checkOwnerAccess(!signal.aborted);
      return result;
    } catch {
      throw new OwnerAccessError();
    } finally {
      // An interrupted attempt must never affect another device.
      if (profile !== 'reduce' && !signal.aborted) await client.signOut({ scope: 'local' }).catch(() => {});
      await client.dispose().catch(() => {});
    }
  }

  async function profile(client: InstanceType<typeof AuthClient>, access: string, email: string) {
    const { data, error } = await client.getUser(access);
    checkOwnerAccess(
      !error &&
        confirmedUser(data.user, subject, Date.now()) &&
        data.user.email?.toLowerCase() === email.toLowerCase(),
    );
    return data.user.factors ?? [];
  }
  async function secondFactor(
    client: InstanceType<typeof AuthClient>,
    signal: AbortSignal,
    first: { sessionId: string; firstAt: number },
    email: string,
    factorId: string,
    code: string,
    kind: 'password' | 'recovery',
  ) {
    checkOwnerAccess(uuid.test(factorId) && /^\d{6}$/.test(code));
    const mfa = await client.mfa.challengeAndVerify({ factorId, code });
    checkOwnerAccess(!mfa.error && mfa.data?.access_token);
    const access = mfa.data.access_token;
    const proof = await evidence(access, { subject, sessionId: first.sessionId }, kind, true);
    checkOwnerAccess(
      proof.firstAt === first.firstAt && proof.totpAt >= proof.firstAt && proof.totpAt > Date.now() - 900000,
    );
    const factors = await profile(client, access, email);
    checkOwnerAccess(
      factors.some((f) => f.id === factorId && f.factor_type === 'totp' && f.status === 'verified'),
    );
    checkOwnerAccess(
      (await live(subject, proof.sessionId, signal)) === true &&
        !signal.aborted &&
        Date.now() < proof.expiresAt,
    );
    return access;
  }

  return Object.freeze({
    async enroll(input: Credentials, enterCode: (secret: string, signal: AbortSignal) => Promise<string>) {
      input = Object.freeze({ ...input });
      validCredentials(input);
      return withClient('enroll', async (client, signal) => {
        const started = Math.floor(Date.now() / 1000) * 1000;
        const signed = await client.signInWithPassword(input);
        checkOwnerAccess(!signed.error && signed.data.session && signed.data.user?.id === subject);
        const access = signed.data.session.access_token;
        const first = await evidence(access, { subject }, 'password', false);
        checkOwnerAccess(first.firstAt >= started);
        const existing = await profile(client, access, input.email);
        checkOwnerAccess(!existing.some((f) => f.status === 'verified'));
        const result = await client.mfa.enroll({
          factorType: 'totp',
          issuer: 'Crest OS',
          friendlyName: 'Crest OS owner',
        });
        checkOwnerAccess(
          !result.error &&
            result.data?.type === 'totp' &&
            uuid.test(result.data.id) &&
            /^[A-Z2-7]{16,128}={0,6}$/.test(result.data.totp.secret),
        );
        const code = await enterCode(result.data.totp.secret, signal);
        const elevated = await secondFactor(
          client,
          signal,
          first,
          input.email,
          result.data.id,
          code,
          'password',
        );
        const ended = await client.admin.signOut(elevated, 'local');
        checkOwnerAccess(!ended.error);
        return result.data.id;
      });
    },
    async request(email: string) {
      checkOwnerAccess(validEmail(email));
      // Reply to eligible and unknown email addresses identically.
      await withClient('recover', async (client) => {
        await client.resetPasswordForEmail(email);
      }).catch(() => {});
    },
    async reset(input: ResetProof) {
      input = Object.freeze({ ...input });
      validCredentials(input);
      checkOwnerAccess(
        /^\d{6,10}$/.test(input.emailCode) && uuid.test(input.factorId) && /^\d{6}$/.test(input.code),
      );
      await withClient('recover', async (client, signal) => {
        const started = Math.floor(Date.now() / 1000) * 1000;
        const verified = await client.verifyOtp({
          email: input.email,
          token: input.emailCode,
          type: 'recovery',
        });
        checkOwnerAccess(!verified.error && verified.data.session && verified.data.user?.id === subject);
        const access = verified.data.session.access_token;
        const first = await evidence(access, { subject }, 'recovery', false);
        checkOwnerAccess(first.firstAt >= started);
        const factors = await profile(client, access, input.email);
        checkOwnerAccess(
          factors.some((f) => f.id === input.factorId && f.factor_type === 'totp' && f.status === 'verified'),
        );
        const elevated = await secondFactor(
          client,
          signal,
          first,
          input.email,
          input.factorId,
          input.code,
          'recovery',
        );
        const changed = await client.updateUser({ password: input.password });
        checkOwnerAccess(!changed.error && confirmedUser(changed.data.user, subject, Date.now()));
        const ended = await client.admin.signOut(elevated, 'global');
        checkOwnerAccess(!ended.error);
      });
    },
    async prove(input: OwnerProof, scope: 'global' | 'local') {
      validCredentials(input);
      try {
        const material = await login.authenticatePasswordTotp(input, { subject });
        const { identity } = material;
        const { accessToken } = material.tokensForServerStorage();
        if (scope === 'global') {
          await withClient('reduce', async (client) => {
            const ended = await client.admin.signOut(accessToken, 'global');
            checkOwnerAccess(!ended.error);
          });
        } else {
          await login.signOutLocal(accessToken, { subject, sessionId: identity.sessionId });
        }
        return Math.min(identity.passwordAt, identity.totpAt);
      } catch {
        throw new OwnerAccessError();
      }
    },
  });
}
