import { Inject, Injectable, Optional } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { promises as fs } from 'fs';
import path from 'path';
import { BadRequestError, NotFoundError } from '../utils/errors';

export const FILE_STORAGE_ROOT_DIR = 'FILE_STORAGE_ROOT_DIR';
export const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const DISALLOWED_EXTENSIONS = new Set([
  '.exe',
  '.bat',
  '.cmd',
  '.sh',
  '.ps1',
  '.msi',
  '.com',
  '.scr',
  '.vbs',
]);

export interface StoredFileMetadata {
  storageKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

@Injectable()
export class FileStorageService {
  private readonly rootDir: string;

  constructor(@Optional() @Inject(FILE_STORAGE_ROOT_DIR) rootDir?: string) {
    this.rootDir = path.resolve(
      rootDir ?? process.env.UPLOAD_DIR ?? path.resolve(process.cwd(), 'uploads'),
    );
  }

  getRootDir(): string {
    return this.rootDir;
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
      throw new BadRequestError('Invalid file path');
    }

    return resolved;
  }

  private sanitizeCategory(category: string): string {
    const cleaned = category.trim().replace(/[^a-zA-Z0-9_-]/g, '');
    if (!cleaned) {
      throw new BadRequestError('Invalid upload category');
    }
    return cleaned;
  }

  private sanitizeFileName(originalName: string): string {
    const base = path.basename(originalName).trim();
    if (!base) {
      return 'attachment';
    }
    return base.replace(/[^a-zA-Z0-9._-]/g, '_');
  }

  async saveFile(params: {
    buffer: Buffer;
    originalName: string;
    mimeType: string;
    category: string;
  }): Promise<StoredFileMetadata> {
    const { buffer, originalName, mimeType, category } = params;

    if (!buffer || buffer.length === 0) {
      throw new BadRequestError('Uploaded file cannot be empty');
    }
    if (buffer.length > MAX_UPLOAD_SIZE_BYTES) {
      throw new BadRequestError('Uploaded file exceeds maximum allowed size of 10 MB');
    }

    const safeFileName = this.sanitizeFileName(originalName);
    const ext = path.extname(safeFileName).toLowerCase();
    if (DISALLOWED_EXTENSIONS.has(ext)) {
      throw new BadRequestError(`File extension "${ext}" is not permitted`);
    }

    const safeCategory = this.sanitizeCategory(category);
    const storedName = `${randomUUID()}-${safeFileName}`;
    const storageKey = `${safeCategory}/${storedName}`;
    const targetPath = this.resolveSafePath(storageKey);

    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, buffer);

    return {
      storageKey,
      fileName: safeFileName,
      mimeType: mimeType || 'application/octet-stream',
      sizeBytes: buffer.length,
    };
  }

  async readFile(storageKey: string): Promise<Buffer> {
    const targetPath = this.resolveSafePath(storageKey);
    try {
      return await fs.readFile(targetPath);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException)?.code;
      if (code === 'ENOENT') {
        throw new NotFoundError('Stored file not found');
      }
      throw error;
    }
  }

  async deleteFile(storageKey: string): Promise<void> {
    const targetPath = this.resolveSafePath(storageKey);
    try {
      await fs.unlink(targetPath);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException)?.code;
      if (code === 'ENOENT') {
        return;
      }
      throw error;
    }
  }
}
