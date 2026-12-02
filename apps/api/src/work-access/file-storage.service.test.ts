import { Test } from '@nestjs/testing';
import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import { PrismaModule } from '../prisma/prisma.module';
import { BadRequestError, NotFoundError } from '../utils/errors';
import { FileStorageService, MAX_UPLOAD_SIZE_BYTES } from './file-storage.service';
import { WorkAccessModule } from './work-access.module';
import { WorkAccessService } from './work-access.service';
import { WorkflowEngineService } from './workflow-engine.service';

describe('FileStorageService', () => {
  let tempRoot: string;
  let service: FileStorageService;

  beforeEach(async () => {
    tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'work-storage-test-'));
    service = new FileStorageService(tempRoot);
  });

  afterEach(async () => {
    await fs.rm(tempRoot, { recursive: true, force: true });
  });

  it('saves, reads, and deletes a valid file', async () => {
    const payload = Buffer.from('project charter v1');
    const saved = await service.saveFile({
      buffer: payload,
      originalName: 'charter final.pdf',
      mimeType: 'application/pdf',
      category: 'project-docs',
    });

    expect(saved.fileName).toBe('charter_final.pdf');
    expect(saved.sizeBytes).toBe(payload.length);
    expect(saved.storageKey).toMatch(/^project-docs\/.+-charter_final\.pdf$/);

    const readBack = await service.readFile(saved.storageKey);
    expect(readBack.equals(payload)).toBe(true);

    await service.deleteFile(saved.storageKey);
    await expect(service.readFile(saved.storageKey)).rejects.toThrow(NotFoundError);
  });

  it('rejects empty files and oversized files', async () => {
    await expect(
      service.saveFile({
        buffer: Buffer.alloc(0),
        originalName: 'empty.txt',
        mimeType: 'text/plain',
        category: 'task-attachments',
      }),
    ).rejects.toThrow(BadRequestError);

    await expect(
      service.saveFile({
        buffer: Buffer.alloc(MAX_UPLOAD_SIZE_BYTES + 1),
        originalName: 'huge.bin',
        mimeType: 'application/octet-stream',
        category: 'task-attachments',
      }),
    ).rejects.toThrow(BadRequestError);
  });

  it('rejects disallowed executable extensions', async () => {
    await expect(
      service.saveFile({
        buffer: Buffer.from('echo hi'),
        originalName: 'script.ps1',
        mimeType: 'text/plain',
        category: 'task-attachments',
      }),
    ).rejects.toThrow(BadRequestError);
  });

  it('blocks directory traversal on readFile and deleteFile', async () => {
    await expect(service.readFile('../../etc/passwd')).rejects.toThrow(BadRequestError);
    await expect(service.deleteFile('../outside.txt')).rejects.toThrow(BadRequestError);
  });

  it('resolves FileStorageService and WorkAccessModule providers cleanly via NestJS DI', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, WorkAccessModule],
    }).compile();

    const fileStorage = moduleRef.get(FileStorageService);
    const workAccess = moduleRef.get(WorkAccessService);
    const workflowEngine = moduleRef.get(WorkflowEngineService);

    expect(fileStorage).toBeInstanceOf(FileStorageService);
    expect(workAccess).toBeInstanceOf(WorkAccessService);
    expect(workflowEngine).toBeInstanceOf(WorkflowEngineService);

    await moduleRef.close();
  });
});
