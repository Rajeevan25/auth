import crypto from 'crypto';
import { promises as fs } from 'fs';
import path from 'path';
import { env } from '../../config/env.config';
import { BadRequestError, NotFoundError } from '../../utils/errors';
import { StorageDriver } from './storage-driver.interface';

export interface EncryptedEnvelope {
  keyId: string;
  wrappedKey: string;
  iv: string;
  authTag: string;
  sha256: string;
  ciphertext: Buffer;
}

export class LocalEncryptedDriver implements StorageDriver {
  readonly driverName = 'LOCAL_ENCRYPTED';
  private readonly rootDir: string;
  private readonly masterKey: Buffer;
  private readonly keyId = 'v1';

  constructor(rootDir?: string, masterKeyRaw?: string) {
    this.rootDir = path.resolve(
      rootDir ?? env.STORAGE_ROOT ?? path.resolve(process.cwd(), 'storage', 'vault'),
    );
    const secret = masterKeyRaw ?? env.STORAGE_MASTER_KEY;
    this.masterKey = crypto.createHash('sha256').update(secret).digest();
  }

  private resolveSafePath(storageKey: string): string {
    if (!storageKey || storageKey.includes('\0')) {
      throw new BadRequestError('Invalid storage key');
    }
    const normalized = storageKey.replace(/\\/g, '/').replace(/^\/+/, '');
    const resolved = path.resolve(this.rootDir, normalized);
    const rootWithSep = this.rootDir.endsWith(path.sep)
      ? this.rootDir
      : `${this.rootDir}${path.sep}`;
    if (!resolved.startsWith(rootWithSep)) {
      throw new BadRequestError('Invalid storage path');
    }
    return resolved;
  }

  encryptBuffer(plaintext: Buffer): EncryptedEnvelope {
    const sha256 = crypto.createHash('sha256').update(plaintext).digest('hex');
    const dataKey = crypto.randomBytes(32);
    const iv = crypto.randomBytes(12);

    const cipher = crypto.createCipheriv('aes-256-gcm', dataKey, iv);
    const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const authTag = cipher.getAuthTag();

    // Wrap dataKey with masterKey using AES-256-GCM
    const wrapIv = crypto.randomBytes(12);
    const wrapCipher = crypto.createCipheriv('aes-256-gcm', this.masterKey, wrapIv);
    const wrapped = Buffer.concat([wrapCipher.update(dataKey), wrapCipher.final()]);
    const wrapTag = wrapCipher.getAuthTag();
    const wrappedKey = `${wrapIv.toString('base64')}.${wrapTag.toString('base64')}.${wrapped.toString('base64')}`;

    return {
      keyId: this.keyId,
      wrappedKey,
      iv: iv.toString('base64'),
      authTag: authTag.toString('base64'),
      sha256,
      ciphertext,
    };
  }

  decryptBuffer(
    ciphertext: Buffer,
    meta: { wrappedKey: string; iv: string; authTag: string },
  ): Buffer {
    const parts = meta.wrappedKey.split('.');
    if (parts.length !== 3) {
      throw new BadRequestError('Corrupted key envelope');
    }
    const [wrapIvB64, wrapTagB64, wrappedB64] = parts;
    const unwrapDecipher = crypto.createDecipheriv(
      'aes-256-gcm',
      this.masterKey,
      Buffer.from(wrapIvB64, 'base64'),
    );
    unwrapDecipher.setAuthTag(Buffer.from(wrapTagB64, 'base64'));
    const dataKey = Buffer.concat([
      unwrapDecipher.update(Buffer.from(wrappedB64, 'base64')),
      unwrapDecipher.final(),
    ]);

    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      dataKey,
      Buffer.from(meta.iv, 'base64'),
    );
    decipher.setAuthTag(Buffer.from(meta.authTag, 'base64'));
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  }

  async put(storageKey: string, data: Buffer): Promise<void> {
    const targetPath = this.resolveSafePath(storageKey);
    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, data);
  }

  async get(storageKey: string): Promise<Buffer> {
    const targetPath = this.resolveSafePath(storageKey);
    try {
      return await fs.readFile(targetPath);
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') {
        throw new NotFoundError('Stored object not found on disk');
      }
      throw err;
    }
  }

  async delete(storageKey: string): Promise<void> {
    const targetPath = this.resolveSafePath(storageKey);
    try {
      await fs.unlink(targetPath);
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') return;
      throw err;
    }
  }

  async exists(storageKey: string): Promise<boolean> {
    const targetPath = this.resolveSafePath(storageKey);
    try {
      await fs.access(targetPath);
      return true;
    } catch {
      return false;
    }
  }
}
