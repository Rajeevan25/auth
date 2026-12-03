import { jest } from '@jest/globals';
import { BadRequestException } from '@nestjs/common';
import { FinanceSettingsService } from './finance-settings.service';

describe('FinanceSettingsService', () => {
  it('blocks updating a locked statutory rule after payroll journals are posted', async () => {
    const prismaMock = {
      statutoryRule: {
        findUnique: jest.fn<() => Promise<any>>().mockResolvedValue({
          id: 'rule-1',
          ruleCode: 'LK_EPF_EMPLOYEE',
          isLocked: true,
        }),
      },
    } as any;

    const service = new FinanceSettingsService(prismaMock);

    await expect(
      service.updateStatutoryRule('rule-1', { ratePercent: 9 }, 'user-1'),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks resetting a locked statutory rule', async () => {
    const prismaMock = {
      statutoryRule: {
        findUnique: jest.fn<() => Promise<any>>().mockResolvedValue({
          id: 'rule-1',
          ruleCode: 'LK_EPF_EMPLOYEE',
          isLocked: true,
        }),
      },
    } as any;

    const service = new FinanceSettingsService(prismaMock);

    await expect(service.resetStatutoryRuleToDefault('rule-1', 'user-1')).rejects.toThrow(
      BadRequestException,
    );
  });
});
