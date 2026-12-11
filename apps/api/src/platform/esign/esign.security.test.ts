import { jest } from '@jest/globals';
import { ESignService } from './esign.service';
import { NotFoundError } from '../../utils/errors';

describe('ESignService Security (IDOR)', () => {
  const mockReq = {
    id: 'req-1',
    consentTextId: 'consent-1',
    document: { employeeId: 'emp-1', issuedById: 'hr-1' },
    signatories: [{ userId: 'emp-1' }, { userId: 'mgr-1' }],
    evidences: [],
  };

  const createService = () => {
    const mockPrisma = {
      signatureRequest: { findUnique: jest.fn<any>().mockResolvedValue(mockReq) },
      consentText: { findUnique: jest.fn<any>().mockResolvedValue({ id: 'consent-1', body: 'ok' }) },
      signatureEvidence: { findMany: jest.fn<any>().mockResolvedValue([]) },
    } as any;
    return new ESignService(mockPrisma, {} as any, {} as any, {} as any);
  };

  it('denies unrelated employee with NotFoundError on getRequestById', async () => {
    const service = createService();
    await expect(
      service.getRequestById('req-1', { userId: 'intruder-1', role: 'EMPLOYEE' }),
    ).rejects.toThrow(NotFoundError);
  });

  it('denies unrelated employee with NotFoundError on verifyEvidenceChain', async () => {
    const service = createService();
    await expect(
      service.verifyEvidenceChain('req-1', { userId: 'intruder-1', role: 'EMPLOYEE' }),
    ).rejects.toThrow(NotFoundError);
  });

  it('allows signatory to read request and verify chain', async () => {
    const service = createService();
    const req = await service.getRequestById('req-1', { userId: 'mgr-1', role: 'MANAGER' });
    expect(req.id).toBe('req-1');
    const chain = await service.verifyEvidenceChain('req-1', { userId: 'emp-1', role: 'EMPLOYEE' });
    expect(chain.valid).toBe(true);
  });
});
