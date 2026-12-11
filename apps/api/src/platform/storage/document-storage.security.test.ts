import { jest } from '@jest/globals';
import { DocumentSensitivity, MalwareScanStatus } from '@prisma/client';
import { DocumentStorageService } from './document-storage.service';
import { NotFoundError, ForbiddenError } from '../../utils/errors';

describe('DocumentStorageService Security (IDOR & Scan Gate)', () => {
  const createService = (objOverrides: Record<string, unknown> = {}) => {
    const fileAccessLogCreate = jest.fn<any>().mockResolvedValue({});
    const mockPrisma = {
      storedObject: {
        findUnique: jest.fn<any>().mockResolvedValue({
          id: 'obj-1',
          storageKey: 'vault/doc.enc',
          originalName: 'payslip.pdf',
          detectedMime: 'application/pdf',
          ownerId: 'user-a',
          createdById: 'user-a',
          resourceType: 'EMPLOYEE_DOCUMENT',
          resourceId: 'user-a',
          sensitivity: DocumentSensitivity.CONFIDENTIAL,
          scanStatus: MalwareScanStatus.CLEAN,
          deletedAt: null,
          ...objOverrides,
        }),
      },
      documentVersion: { findFirst: jest.fn<any>().mockResolvedValue(null) },
      generatedDocument: { findFirst: jest.fn<any>().mockResolvedValue(null) },
      signatureRequest: { findUnique: jest.fn<any>().mockResolvedValue(null) },
      fileAccessLog: { create: fileAccessLogCreate },
    } as any;

    return {
      service: new DocumentStorageService(mockPrisma),
      fileAccessLogCreate,
    };
  };

  it('blocks User B from issuing a download link for User A file (404 + audit log)', async () => {
    const { service, fileAccessLogCreate } = createService();
    await expect(
      service.issueDownloadLink({
        objectId: 'obj-1',
        userId: 'user-b',
        userRole: 'EMPLOYEE',
      }),
    ).rejects.toThrow(NotFoundError);

    expect(fileAccessLogCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          objectId: 'obj-1',
          actorId: 'user-b',
          action: 'FILE_ACCESS_DENIED',
        }),
      }),
    );
  });

  it('allows owner to issue a short-lived (60s) download link', async () => {
    const { service, fileAccessLogCreate } = createService();
    const res = await service.issueDownloadLink({
      objectId: 'obj-1',
      userId: 'user-a',
      userRole: 'EMPLOYEE',
    });

    expect(res.token).toBeTruthy();
    expect(res.url).toContain('/api/files/download?token=');
    expect(fileAccessLogCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: 'LINK_ISSUED' }),
      }),
    );
  });

  it('allows HR_MANAGER to access employee file', async () => {
    const { service } = createService();
    const res = await service.issueDownloadLink({
      objectId: 'obj-1',
      userId: 'hr-1',
      userRole: 'HR_MANAGER',
    });
    expect(res.token).toBeTruthy();
  });

  it('blocks downloading INFECTED files even for owner', async () => {
    const { service } = createService({ scanStatus: MalwareScanStatus.INFECTED });
    await expect(
      service.issueDownloadLink({
        objectId: 'obj-1',
        userId: 'user-a',
        userRole: 'EMPLOYEE',
      }),
    ).rejects.toThrow(ForbiddenError);
  });
});
