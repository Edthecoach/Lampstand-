/**
 * Client-side AES-256-GCM encryption for private Prayer Journal & Notes entries.
 *
 * Security model:
 * - Passphrase is NEVER stored anywhere (neither localStorage nor Firestore).
 * - PBKDF2-SHA256 (210,000 iterations) derives a non-extractable AES-256-GCM CryptoKey
 *   held strictly in React memory while the vault is unlocked.
 * - Every encrypted field uses a fresh cryptographically random 96-bit (12-byte) IV.
 * - Works identically in modern browsers and Node.js 20+ (globalThis.crypto.subtle).
 */

export const ENCRYPTION_PREFIX = 'lamp-enc-v1:';
export const VAULT_CHECK_PLAINTEXT = 'lampstand-vault-verified-v1';
const PBKDF2_ITERATIONS = 210_000;

function getSubtle(): SubtleCrypto {
  const c = globalThis.crypto;
  if (!c || !c.subtle) {
    throw new Error('Web Crypto API is not available in this environment.');
  }
  return c.subtle;
}

function toBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function isEncryptedEnvelope(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith(ENCRYPTION_PREFIX);
}

export function generateSaltBase64(): string {
  const salt = new Uint8Array(16);
  globalThis.crypto.getRandomValues(salt);
  return toBase64(salt);
}

export async function deriveVaultKey(passphrase: string, saltBase64: string): Promise<CryptoKey> {
  const subtle = getSubtle();
  const encoder = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  const salt = fromBase64(saltBase64);
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt.buffer as ArrayBuffer,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptWithKey(key: CryptoKey, plaintext: string): Promise<string> {
  if (!plaintext) return '';
  const subtle = getSubtle();
  const iv = new Uint8Array(12);
  globalThis.crypto.getRandomValues(iv);
  const encoded = new TextEncoder().encode(plaintext);

  const cipherBuffer = await subtle.encrypt(
    { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
    key,
    encoded
  );
  const cipherBytes = new Uint8Array(cipherBuffer);
  return `${ENCRYPTION_PREFIX}${toBase64(iv)}:${toBase64(cipherBytes)}`;
}

export async function decryptWithKey(key: CryptoKey, value: string): Promise<string> {
  if (!value) return '';
  if (!isEncryptedEnvelope(value)) return value;

  const rest = value.slice(ENCRYPTION_PREFIX.length);
  const colonIdx = rest.indexOf(':');
  if (colonIdx <= 0) {
    throw new Error('Malformed encrypted payload.');
  }

  const iv = fromBase64(rest.slice(0, colonIdx));
  const cipherBytes = fromBase64(rest.slice(colonIdx + 1));

  const subtle = getSubtle();
  const plainBuffer = await subtle.decrypt(
    { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
    key,
    cipherBytes.buffer as ArrayBuffer
  );
  return new TextDecoder().decode(plainBuffer);
}

export async function createVaultMetadata(passphrase: string): Promise<{
  salt: string;
  check: string;
  key: CryptoKey;
}> {
  const salt = generateSaltBase64();
  const key = await deriveVaultKey(passphrase, salt);
  const check = await encryptWithKey(key, VAULT_CHECK_PLAINTEXT);
  return { salt, check, key };
}

export async function verifyAndUnlockVault(
  passphrase: string,
  salt: string,
  checkEnvelope: string
): Promise<CryptoKey | null> {
  try {
    const key = await deriveVaultKey(passphrase, salt);
    const decrypted = await decryptWithKey(key, checkEnvelope);
    return decrypted === VAULT_CHECK_PLAINTEXT ? key : null;
  } catch {
    return null;
  }
}
