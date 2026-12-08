import { BenefitCategory, PrismaClient, UserRole } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const plans = [
    {
      code: 'MED_STANDARD',
      name: 'Comprehensive Medical Insurance',
      category: BenefitCategory.MEDICAL_INSURANCE,
      employerContribution: 12000,
      employeeContribution: 2000,
      coverageLimit: 500000,
    },
    {
      code: 'LIFE_COVER',
      name: 'Group Life & Accident Cover',
      category: BenefitCategory.LIFE_INSURANCE,
      employerContribution: 4500,
      employeeContribution: 0,
      coverageLimit: 2000000,
    },
    {
      code: 'WELLNESS_ALLOW',
      name: 'Annual Wellness & Gym Scheme',
      category: BenefitCategory.WELLNESS,
      employerContribution: 5000,
      employeeContribution: 0,
      coverageLimit: 60000,
    },
  ];
  for (const p of plans) {
    await prisma.benefitPlan.upsert({
      where: { code: p.code },
      create: p,
      update: { name: p.name },
    });
  }

  const wf = await prisma.approvalWorkflow.findFirst({ where: { processKey: 'ROSTER.SWAP' } });
  if (!wf) {
    await prisma.approvalWorkflow.create({
      data: {
        module: 'ROSTERING',
        processKey: 'ROSTER.SWAP',
        name: 'Shift Swap Approval',
        levels: {
          create: [{ levelOrder: 1, approverType: 'REPORTING_MANAGER', isOptional: false }],
        },
      },
    });
  }

  // Note: benefits.medical.read is intentionally NOT granted to HR by default
  const perms = [
    { key: 'rostering.manage', module: 'rostering', description: 'Create and publish shift rosters' },
    { key: 'benefits.manage', module: 'benefits', description: 'Manage benefit plans and enrolments' },
    { key: 'benefits.medical.read', module: 'benefits', description: 'View confidential medical claim details' },
  ];
  for (const p of perms) {
    const perm = await prisma.permission.upsert({
      where: { key: p.key },
      create: p,
      update: { description: p.description },
    });
    if (p.key !== 'benefits.medical.read') {
      const roles = await prisma.role.findMany({
        where: { code: { in: [UserRole.ADMIN, UserRole.HR_MANAGER] } },
      });
      for (const r of roles) {
        await prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: r.id, permissionId: perm.id } },
          create: { roleId: r.id, permissionId: perm.id, scope: 'ALL' },
          update: {},
        });
      }
    }
  }

  console.log('Phase 9 & 10 seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
