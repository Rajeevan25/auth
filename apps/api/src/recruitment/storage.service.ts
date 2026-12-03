import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import * as crypto from 'crypto';
import * as fs from 'fs/promises';
import * as path from 'path';

export interface StoredFileMeta {
  storageKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
}

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/png',
  'image/jpeg',
]);

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

function hasValidMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 4) return false;
  if (mimeType === 'application/pdf') {
    return buffer.subarray(0, 4).toString('ascii') === '%PDF';
  }
  if (mimeType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (
    mimeType ===
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    // DOCX is a ZIP container (PK\x03\x04)
    return buffer[0] === 0x50 && buffer[1] === 0x4b;
  }
  if (mimeType === 'application/msword') {
    // Legacy OLE2 compound document
    return (
      buffer[0] === 0xd0 &&
      buffer[1] === 0xcf &&
      buffer[2] === 0x11 &&
      buffer[3] === 0xe0
    );
  }
  return false;
}

@Injectable()
export class RecruitmentStorageService {
  private readonly rootDir: string;

  constructor() {
    this.rootDir =
      process.env.RECRUITMENT_STORAGE_DIR ||
      path.resolve(process.cwd(), 'storage', 'recruitment');
  }

  private resolveSafePath(storageKey: string): string {
    const normalized = path.normalize(storageKey).replace(/^(\.\.(\/|\\|$))+/, '');
    const fullPath = path.resolve(this.rootDir, normalized);
    if (!fullPath.startsWith(this.rootDir)) {
      throw new BadRequestException('Invalid storage key');
    }
    return fullPath;
  }

  async saveBuffer(
    folder: string,
    originalName: string,
    mimeType: string,
    buffer: Buffer,
  ): Promise<StoredFileMeta> {
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      throw new BadRequestException(`Unsupported file type: ${mimeType}`);
    }
    if (buffer.length === 0 || buffer.length > MAX_FILE_BYTES) {
      throw new BadRequestException('File size must be between 1 byte and 10 MB');
    }
    if (!hasValidMagicBytes(buffer, mimeType)) {
      throw new BadRequestException('File content does not match declared MIME type');
    }

    const safeExt = path.extname(originalName).replace(/[^a-zA-Z0-9.]/g, '').slice(0, 12);
    const safeFolder = folder.replace(/[^a-zA-Z0-9/_-]/g, '');
    const fileId = crypto.randomUUID();
    const storageKey = path.join(safeFolder, `${fileId}${safeExt}`);
    const targetPath = this.resolveSafePath(storageKey);

    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, buffer);

    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');

    return {
      storageKey: storageKey.replace(/\\/g, '/'),
      fileName: path.basename(originalName),
      mimeType,
      sizeBytes: buffer.length,
      sha256,
    };
  }

  async readBuffer(storageKey: string): Promise<Buffer> {
    const targetPath = this.resolveSafePath(storageKey);
    try {
      return await fs.readFile(targetPath);
    } catch {
      throw new NotFoundException('Stored file not found');
    }
  }

  async deleteFile(storageKey: string): Promise<void> {
    const targetPath = this.resolveSafePath(storageKey);
    try {
      await fs.unlink(targetPath);
    } catch {
      // Ignore missing files on cleanup
    }
  }
}
