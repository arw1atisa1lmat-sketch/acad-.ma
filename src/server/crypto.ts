import crypto from 'crypto';

// Runtime encryption secret with in-memory fallback (never hardcoded)
const EPHEMERAL_SECRET = crypto.randomBytes(32);

function getCipherKey(): Buffer {
  const envSecret = process.env.ENCRYPTION_SECRET;
  if (envSecret && envSecret.length >= 16) {
    return crypto.createHash('sha256').update(envSecret).digest();
  }
  return EPHEMERAL_SECRET;
}

export function encryptSensitiveValue(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getCipherKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function maskMassarCode(massarCode: string): string {
  const cleaned = massarCode.trim().toUpperCase();
  if (cleaned.length <= 4) return '****';
  return `${cleaned.slice(0, 3)}${'*'.repeat(Math.max(3, cleaned.length - 5))}${cleaned.slice(-2)}`;
}

export function sha256Hex(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}
