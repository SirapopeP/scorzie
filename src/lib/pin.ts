import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'crypto';
import { promisify } from 'util';

const scrypt = promisify(scryptCallback);

const HASH_PREFIX = 'scrypt';
const KEY_LENGTH = 64;
const MIN_PIN_LENGTH = 4;
const MAX_PIN_LENGTH = 32;

export function isHashedPin(value: string): boolean {
  return value.startsWith(`${HASH_PREFIX}$`);
}

export function validatePin(pin: string): string | null {
  const trimmed = pin.trim();
  if (trimmed.length < MIN_PIN_LENGTH) {
    return `PIN must be at least ${MIN_PIN_LENGTH} characters`;
  }
  if (trimmed.length > MAX_PIN_LENGTH) {
    return `PIN must be at most ${MAX_PIN_LENGTH} characters`;
  }
  return null;
}

export async function hashPin(pin: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const derived = (await scrypt(pin, salt, KEY_LENGTH)) as Buffer;
  return `${HASH_PREFIX}$${salt}$${derived.toString('hex')}`;
}

export async function verifyPin(pin: string, stored: string): Promise<boolean> {
  if (!isHashedPin(stored)) {
    const storedBuffer = Buffer.from(stored);
    const pinBuffer = Buffer.from(pin);
    if (storedBuffer.length !== pinBuffer.length) {
      return false;
    }
    return timingSafeEqual(storedBuffer, pinBuffer);
  }

  const parts = stored.split('$');
  if (parts.length !== 3) {
    return false;
  }

  const salt = parts[1];
  const hash = parts[2];
  const derived = (await scrypt(pin, salt, KEY_LENGTH)) as Buffer;
  const expected = Buffer.from(hash, 'hex');

  if (expected.length !== derived.length) {
    return false;
  }

  return timingSafeEqual(expected, derived);
}
