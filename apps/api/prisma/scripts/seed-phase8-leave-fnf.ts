import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const wf = await prisma.approvalWorkflow.findFirst({
    where: { processKey: 'LEAVE.ENCASHMENT' },
  });
  if (!wf) {
    await prisma.approvalWorkflow.create({
      data: {
        module: 'LEAVE',
        processKey: 'LEAVE.ENCASHMENT',
        name: 'Leave Encashment Approval',
        levels: {
          create: [
            { levelOrder: 1, approverType: 'ROLE', approverRoleCode: 'HR_MANAGER', isOptional: false },
            { levelOrder: 2, approverType: 'ROLE', approverRoleCode: 'FINANCE_MANAGER', isOptional: false },
          ],
        },
      },
    });
  }

  const gratuity = await prisma.gratuityRuleVersion.findFirst({ where: { version: 1 } });
  if (!gratuity) {
    await prisma.gratuityRuleVersion.create({
      data: {
        version: 1,
        name: 'Sri Lanka Statutory Gratuity Rule',
        minServiceYears: 5,
        employerMinHeadcount: 15,
        halfMonthDivisor: 2,
        respectContinuityFlag: true,
        legalBasis:
          'Payment of Gratuity Act No. 12 of 1983 (requires >= 5 years continuous service and employer coverage threshold of 15+ employees)',
        effectiveFrom: new Date('2020-01-01'),
      },
    });
  }

  console.log('Phase 8 seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
