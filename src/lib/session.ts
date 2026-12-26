import { createHmac, timingSafeEqual } from 'crypto';

export const SESSION_COOKIE = 'kidrewards_session';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

const DEV_SESSION_SECRET = 'kidrewards-dev-session-secret-change-me';

export type SessionRole = 'PARENT' | 'CHILD';

export type SessionPayload = {
  uid: string;
  role: SessionRole;
  exp: number;
};

export function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret && secret.length >= 16) {
    return secret;
  }

  if (process.env.NODE_ENV !== 'production') {
    return DEV_SESSION_SECRET;
  }

  throw new Error(
    'SESSION_SECRET must be set to a random string of at least 16 characters in production.',
  );
}

export function assertAuthConfig(): void {
  getSessionSecret();
}

function encodePayload(payload: SessionPayload): string {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

function decodePayload(encoded: string): SessionPayload | null {
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (
      typeof parsed.uid !== 'string' ||
      (parsed.role !== 'PARENT' && parsed.role !== 'CHILD') ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function sign(encodedPayload: string, secret: string): string {
  return createHmac('sha256', secret).update(encodedPayload).digest('base64url');
}

export function createSessionToken(uid: string, role: SessionRole): string {
  const payload: SessionPayload = {
    uid,
    role,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  const encoded = encodePayload(payload);
  return `${encoded}.${sign(encoded, getSessionSecret())}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const separator = token.lastIndexOf('.');
  if (separator <= 0) {
    return null;
  }

  const encoded = token.slice(0, separator);
  const signature = token.slice(separator + 1);
  const expected = sign(encoded, getSessionSecret());

  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (signatureBuffer.length !== expectedBuffer.length) {
    return null;
  }
  if (!timingSafeEqual(signatureBuffer, expectedBuffer)) {
    return null;
  }

  const payload = decodePayload(encoded);
  if (!payload) {
    return null;
  }
  if (payload.exp < Math.floor(Date.now() / 1000)) {
    return null;
  }

  return payload;
}

export function getSessionCookieOptions(secure: boolean) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure,
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}
