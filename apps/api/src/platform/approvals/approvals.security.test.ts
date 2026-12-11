import { jest } from '@jest/globals';
import { UserRole } from '@prisma/client';
import { ApprovalsService } from './approvals.service';
import { NotFoundError } from '../../utils/errors';

describe('ApprovalsService Security (IDOR)', () => {
  const mockInstance = {
    id: 'inst-1',
    requesterId: 'emp-1',
    tasks: [{ assigneeId: 'mgr-1', delegatedFromId: null }],
    actions: [],
  };

  const createService = () => {
    const mockPrisma = {
      approvalInstance: { findUnique: jest.fn<any>().mockResolvedValue(mockInstance) },
    } as any;
    return new ApprovalsService(mockPrisma, {} as any, {} as any);
  };

  it('denies unrelated employee with NotFoundError on getInstanceById', async () => {
    const service = createService();
    await expect(
      service.getInstanceById('inst-1', { userId: 'intruder-1', role: UserRole.EMPLOYEE }),
    ).rejects.toThrow(NotFoundError);
  });

  it('allows requester and assignee to read approval instance', async () => {
    const service = createService();
    const asRequester = await service.getInstanceById('inst-1', {
      userId: 'emp-1',
      role: UserRole.EMPLOYEE,
    });
    expect(asRequester.id).toBe('inst-1');

    const asAssignee = await service.getInstanceById('inst-1', {
      userId: 'mgr-1',
      role: UserRole.MANAGER,
    });
    expect(asAssignee.id).toBe('inst-1');
  });
});
