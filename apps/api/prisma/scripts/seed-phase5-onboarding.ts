import { OnboardingTaskPhase, PrismaClient, TemplateStatus, UserRole } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const existing = await prisma.onboardingTemplate.findUnique({
    where: { code: 'DEFAULT_ONBOARDING' },
  });

  if (!existing) {
    await prisma.onboardingTemplate.create({
      data: {
        code: 'DEFAULT_ONBOARDING',
        name: 'Standard Employee Onboarding Plan',
        isDefault: true,
        versions: {
          create: {
            version: 1,
            status: TemplateStatus.PUBLISHED,
            publishedAt: new Date(),
            tasks: {
              create: [
                {
                  title: 'Submit identity & banking details',
                  phase: OnboardingTaskPhase.PRE_BOARDING,
                  ownerRole: 'EMPLOYEE',
                  dueOffsetDays: -3,
                  actionType: 'DOCUMENT_REQUEST',
                  requiresEvidence: true,
                  sortOrder: 1,
                },
                {
                  title: 'Acknowledge company code of conduct & policies',
                  phase: OnboardingTaskPhase.PRE_BOARDING,
                  ownerRole: 'EMPLOYEE',
                  dueOffsetDays: -1,
                  actionType: 'POLICY_ACK',
                  sortOrder: 2,
                },
                {
                  title: 'Create company email & system accounts',
                  phase: OnboardingTaskPhase.DAY_1,
                  ownerRole: 'IT',
                  dueOffsetDays: 0,
                  actionType: 'IT_REQUEST',
                  sortOrder: 3,
                },
                {
                  title: 'Assign laptop & workstation equipment',
                  phase: OnboardingTaskPhase.DAY_1,
                  ownerRole: 'ASSET_MANAGER',
                  dueOffsetDays: 0,
                  actionType: 'ASSET_REQUEST',
                  sortOrder: 4,
                },
                {
                  title: 'Assign onboarding buddy',
                  phase: OnboardingTaskPhase.DAY_1,
                  ownerRole: 'HR',
                  dueOffsetDays: 1,
                  actionType: 'TASK',
                  sortOrder: 5,
                },
                {
                  title: 'Complete company orientation & compliance training',
                  phase: OnboardingTaskPhase.WEEK_1,
                  ownerRole: 'HR',
                  dueOffsetDays: 7,
                  actionType: 'TRAINING',
                  sortOrder: 6,
                },
                {
                  title: 'Day 30 check-in & role clarity discussion',
                  phase: OnboardingTaskPhase.DAY_30,
                  ownerRole: 'MANAGER',
                  dueOffsetDays: 30,
                  actionType: 'REVIEW',
                  sortOrder: 7,
                },
                {
                  title: 'Day 60 progress review',
                  phase: OnboardingTaskPhase.DAY_60,
                  ownerRole: 'MANAGER',
                  dueOffsetDays: 60,
                  actionType: 'REVIEW',
                  sortOrder: 8,
                },
                {
                  title: 'Day 90 onboarding & probation assessment',
                  phase: OnboardingTaskPhase.DAY_90,
                  ownerRole: 'MANAGER',
                  dueOffsetDays: 90,
                  actionType: 'REVIEW',
                  requiresReviewer: true,
                  sortOrder: 9,
                },
              ],
            },
          },
        },
      },
    });
  }

  const perms = [
    { key: 'onboarding.read', module: 'onboarding', description: 'View onboarding cases and tasks' },
    { key: 'onboarding.manage', module: 'onboarding', description: 'Manage onboarding cases, templates, and buddies' },
    { key: 'onboarding.activate', module: 'onboarding', description: 'Activate pre-boarding candidates as employees' },
  ];
  for (const p of perms) {
    const perm = await prisma.permission.upsert({
      where: { key: p.key },
      create: p,
      update: { description: p.description },
    });
    const roles = await prisma.role.findMany({
      where: { code: { in: [UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE] } },
    });
    for (const r of roles) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: r.id, permissionId: perm.id } },
        create: { roleId: r.id, permissionId: perm.id, scope: 'ALL' },
        update: {},
      });
    }
  }

  console.log('Phase 5 seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
