import net from 'net';
import path from 'path';

export interface MalwareScanner {
  scan(buffer: Buffer, fileName: string): Promise<'CLEAN' | 'INFECTED' | 'SKIPPED'>;
}

export class NoopMalwareScanner implements MalwareScanner {
  async scan(): Promise<'CLEAN' | 'INFECTED' | 'SKIPPED'> {
    return 'SKIPPED';
  }
}

/**
 * ClamAV daemon (`clamd`) TCP INSTREAM scanner.
 * Fails closed (throws) if `failClosed` is true and clamd is unreachable.
 */
export class ClamdMalwareScanner implements MalwareScanner {
  constructor(
    private readonly host: string,
    private readonly port = 3310,
    private readonly failClosed = true,
  ) {}

  async scan(buffer: Buffer): Promise<'CLEAN' | 'INFECTED' | 'SKIPPED'> {
    return new Promise((resolve, reject) => {
      const socket = net.createConnection({ host: this.host, port: this.port });
      let response = '';
      socket.setTimeout(10_000);

      socket.on('connect', () => {
        socket.write('zINSTREAM\0');
        const chunkSize = 64 * 1024;
        for (let offset = 0; offset < buffer.length; offset += chunkSize) {
          const slice = buffer.subarray(offset, offset + chunkSize);
          const lenBuf = Buffer.alloc(4);
          lenBuf.writeUInt32BE(slice.length, 0);
          socket.write(lenBuf);
          socket.write(slice);
        }
        const zeroBuf = Buffer.alloc(4, 0);
        socket.write(zeroBuf);
      });

      socket.on('data', (chunk) => {
        response += chunk.toString('utf8');
      });

      socket.on('end', () => {
        const clean = response.trim().replace(/\0/g, '');
        if (clean.endsWith('OK')) {
          resolve('CLEAN');
        } else if (clean.includes('FOUND')) {
          resolve('INFECTED');
        } else if (this.failClosed) {
          reject(new Error(`Unexpected ClamAV response: ${clean}`));
        } else {
          resolve('SKIPPED');
        }
      });

      const onError = (err: Error) => {
        socket.destroy();
        if (this.failClosed) {
          reject(err);
        } else {
          resolve('SKIPPED');
        }
      };

      socket.on('timeout', () => onError(new Error('ClamAV scan timed out')));
      socket.on('error', onError);
    });
  }
}

export const ALLOWED_UPLOAD_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/zip',
]);

/**
 * Inspects file magic bytes to determine the true MIME type instead of trusting
 * the client-supplied Content-Type or extension.
 */
export function detectMimeFromMagicBytes(buffer: Buffer, fileName: string): string | null {
  if (buffer.length < 4) return null;

  // PDF: %PDF-
  if (buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return 'application/pdf';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'image/png';
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // WEBP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  // ZIP / DOCX / XLSX: PK\x03\x04
  if (buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04) {
    const ext = path.extname(fileName).toLowerCase();
    if (ext === '.docx') {
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    }
    if (ext === '.xlsx') {
      return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    }
    return 'application/zip';
  }

  return null;
}
