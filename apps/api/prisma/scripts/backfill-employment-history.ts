import {
  AssignmentType,
  EmploymentStatus,
  EmploymentType,
  LifecycleEventStatus,
  LifecycleEventType,
  PrismaClient,
  SalaryStructureStatus,
  UserRole,
} from '@prisma/client';

const prisma = new PrismaClient();
const isDryRun = process.argv.includes('--dry-run');

async function main() {
  console.log(`Starting Employment History backfill (dryRun=${isDryRun})...`);

  // 1. Ensure default LegalEntity exists
  let defaultEntity = await prisma.legalEntity.findFirst({
    where: { isDefault: true },
  });
  if (!defaultEntity) {
    const company = await prisma.companyProfile.findFirst();
    if (!isDryRun) {
      defaultEntity = await prisma.legalEntity.create({
        data: {
          code: 'DEFAULT',
          legalName: company?.legalName ?? 'Default Legal Entity',
          tradingName: company?.displayName ?? null,
          registrationNo: company?.registrationNo ?? null,
          taxId: company?.taxId ?? null,
          country: company?.country ?? 'Sri Lanka',
          baseCurrency: company?.currency ?? 'LKR',
          address: company?.address ?? null,
          fiscalYearStartMonth: company?.fiscalYearStartMonth ?? 1,
          isDefault: true,
          isActive: true,
        },
      });
    }
    console.log('Default LegalEntity created/planned from CompanyProfile');
  }

  const entityId = defaultEntity?.id ?? 'DRY_RUN_ENTITY';

  // 2. Backfill BranchLocation and PayrollRun legalEntityId
  if (!isDryRun && defaultEntity) {
    await prisma.branchLocation.updateMany({
      where: { legalEntityId: null },
      data: { legalEntityId: entityId },
    });
    await prisma.payrollRun.updateMany({
      where: { legalEntityId: null },
      data: { legalEntityId: entityId },
    });
  }

  // 3. Seed Release 1 permissions and default lifecycle workflows
  const permissions = [
    { key: 'lifecycle.history.read', module: 'lifecycle', description: 'View employment history' },
    { key: 'lifecycle.events.create', module: 'lifecycle', description: 'Create lifecycle events' },
    { key: 'lifecycle.events.approve', module: 'lifecycle', description: 'Approve lifecycle events' },
    { key: 'lifecycle.events.correct', module: 'lifecycle', description: 'Apply direct org corrections' },
    { key: 'lifecycle.events.apply', module: 'lifecycle', description: 'Retry or apply lifecycle events' },
    { key: 'org.entities.manage', module: 'organization', description: 'Manage legal entities' },
  ];

  if (!isDryRun) {
    for (const p of permissions) {
      const perm = await prisma.permission.upsert({
        where: { key: p.key },
        create: p,
        update: { description: p.description },
      });
      const adminHrRoles = await prisma.role.findMany({
        where: { code: { in: [UserRole.ADMIN, UserRole.HR_MANAGER] } },
      });
      for (const r of adminHrRoles) {
        await prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: r.id, permissionId: perm.id } },
          create: { roleId: r.id, permissionId: perm.id, scope: 'ALL' },
          update: {},
        });
      }
    }

    const defaultWorkflows = [
      {
        module: 'LIFECYCLE',
        processKey: 'LIFECYCLE.EVENT',
        name: 'Standard Lifecycle Change Approval',
        levels: [
          { levelOrder: 1, approverType: 'REPORTING_MANAGER', isOptional: true },
          { levelOrder: 2, approverType: 'ROLE', approverRoleCode: 'HR_MANAGER', isOptional: false },
        ],
      },
      {
        module: 'LIFECYCLE',
        processKey: 'LIFECYCLE.ENTITY_TRANSFER',
        name: 'Multi-Entity Transfer Approval',
        levels: [
          { levelOrder: 1, approverType: 'ROLE', approverRoleCode: 'HR_MANAGER', isOptional: false },
          { levelOrder: 2, approverType: 'ROLE', approverRoleCode: 'ADMIN', isOptional: false },
        ],
      },
    ];

    for (const wf of defaultWorkflows) {
      const existing = await prisma.approvalWorkflow.findFirst({
        where: { processKey: wf.processKey },
      });
      if (!existing) {
        await prisma.approvalWorkflow.create({
          data: {
            module: wf.module,
            processKey: wf.processKey,
            name: wf.name,
            levels: { create: wf.levels },
          },
        });
      }
    }
  }

  // 4. Backfill EmploymentRecord + HIRE LifecycleEvent per User
  const users = await prisma.user.findMany({
    include: {
      profile: true,
      salaryStructures: {
        where: { status: { in: [SalaryStructureStatus.ACTIVE, SalaryStructureStatus.DRAFT] } },
        orderBy: { effectiveFrom: 'desc' },
        take: 1,
      },
      employmentRecords: { take: 1 },
    },
  });

  let createdCount = 0;
  let skippedCount = 0;

  for (const user of users) {
    if (user.employmentRecords.length > 0) {
      skippedCount += 1;
      continue;
    }

    const joinDate = user.profile?.joiningDate ?? user.createdAt;
    const validFrom = new Date(joinDate);
    validFrom.setUTCHours(0, 0, 0, 0);
    const gradeId = user.gradeId ?? user.salaryStructures[0]?.gradeId ?? null;
    const empType = user.profile?.employmentType ?? EmploymentType.FULL_TIME;
    const empStatus = user.profile?.employmentStatus ?? EmploymentStatus.ACTIVE;

    if (isDryRun) {
      console.log(`[DRY RUN] Would backfill HIRE for ${user.email} from ${validFrom.toISOString().slice(0, 10)}`);
      createdCount += 1;
      continue;
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          legalEntityId: user.legalEntityId ?? entityId,
          gradeId,
        },
      });

      const hireEvent = await tx.lifecycleEvent.create({
        data: {
          eventNumber: `EVT-BF-${user.id.slice(0, 8).toUpperCase()}`,
          employeeId: user.id,
          legalEntityId: entityId,
          eventType: LifecycleEventType.HIRE,
          effectiveDate: validFrom,
          status: LifecycleEventStatus.APPLIED,
          proposedJson: {
            legalEntityId: entityId,
            departmentId: user.departmentId,
            designationId: user.designationId,
            gradeId,
            managerId: user.managerId,
            employmentType: empType,
            employmentStatus: empStatus,
          },
          reason: 'Initial employment history backfill',
          appliedAt: new Date(),
          source: 'BACKFILL',
        },
      });

      const exitDate = user.profile?.exitDate ?? null;
      const isSeparated =
        exitDate &&
        (empStatus === EmploymentStatus.RESIGNED || empStatus === EmploymentStatus.TERMINATED);

      await tx.employmentRecord.create({
        data: {
          employeeId: user.id,
          legalEntityId: entityId,
          departmentId: user.departmentId,
          designationId: user.designationId,
          gradeId,
          managerId: user.managerId,
          branchId: user.branchId,
          employmentType: empType,
          employmentStatus: empStatus,
          assignmentType: AssignmentType.PRIMARY,
          shiftConfigId: user.shiftConfigId,
          validFrom,
          validTo: isSeparated ? exitDate : null,
          sourceEventId: hireEvent.id,
        },
      });
    });

    createdCount += 1;
  }

  console.log(`Backfill complete: ${createdCount} user(s) processed, ${skippedCount} already had records.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
