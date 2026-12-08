import { ClearanceDepartment, PrismaClient, TemplateStatus, UserRole } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  // 1. Resignation Reasons
  const reasons = [
    { code: 'CAREER', name: 'Better career opportunity' },
    { code: 'PERSONAL', name: 'Personal reasons' },
    { code: 'EDUCATION', name: 'Higher education' },
    { code: 'RELOCATION', name: 'Relocation' },
    { code: 'COMPENSATION', name: 'Compensation' },
    { code: 'ENVIRONMENT', name: 'Work environment' },
    { code: 'RETIREMENT', name: 'Retirement' },
    { code: 'OTHER', name: 'Other' },
  ];
  for (const r of reasons) {
    await prisma.resignationReason.upsert({
      where: { code: r.code },
      create: r,
      update: { name: r.name },
    });
  }

  // 2. Default Clearance Template
  const existingTpl = await prisma.clearanceTemplate.findFirst({ where: { isDefault: true } });
  if (!existingTpl) {
    await prisma.clearanceTemplate.create({
      data: {
        name: 'Standard Employee Exit Clearance',
        isDefault: true,
        items: {
          create: [
            { department: ClearanceDepartment.MANAGER, title: 'Tasks, handover & project clearance', dueOffsetDays: -1 },
            { department: ClearanceDepartment.IT, title: 'Email, systems, credentials & device access deactivation', dueOffsetDays: 0 },
            { department: ClearanceDepartment.ASSETS, title: 'Laptop, phone, ID card & company equipment return', dueOffsetDays: 0 },
            { department: ClearanceDepartment.FINANCE, title: 'Loans, salary advances & outstanding expense clearance', dueOffsetDays: 0 },
            { department: ClearanceDepartment.HR, title: 'Documents, leave & employment records verification', dueOffsetDays: 0 },
            { department: ClearanceDepartment.ADMIN, title: 'Access cards, keys & facility clearance', dueOffsetDays: 0 },
            { department: ClearanceDepartment.SECURITY, title: 'Physical access & security clearance', dueOffsetDays: 0 },
          ],
        },
      },
    });
  }

  // 3. Approval Workflows
  const workflows = [
    {
      module: 'OFFBOARDING',
      processKey: 'OFFBOARDING.RESIGNATION',
      name: 'Resignation Approval Chain',
      levels: [
        { levelOrder: 1, approverType: 'REPORTING_MANAGER', isOptional: true },
        { levelOrder: 2, approverType: 'DEPARTMENT_HEAD', isOptional: true },
        { levelOrder: 3, approverType: 'ROLE', approverRoleCode: 'HR_MANAGER', isOptional: false },
      ],
    },
    {
      module: 'OFFBOARDING',
      processKey: 'SETTLEMENT.APPROVE',
      name: 'Final Settlement Approval',
      levels: [
        { levelOrder: 1, approverType: 'ROLE', approverRoleCode: 'HR_MANAGER', isOptional: false },
        { levelOrder: 2, approverType: 'ROLE', approverRoleCode: 'FINANCE_MANAGER', isOptional: false },
      ],
    },
  ];
  for (const wf of workflows) {
    const found = await prisma.approvalWorkflow.findFirst({ where: { processKey: wf.processKey } });
    if (!found) {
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

  // 4. Exit Letter Templates
  const templates = [
    {
      key: 'RELIEVING_LETTER',
      name: 'Relieving Letter',
      category: 'EXIT',
      bodyHtml: `<h2>Relieving Letter</h2>
<p>Exit Case: {{caseNumber}}</p>
<p>This is to certify that <strong>{{employeeName}}</strong> ({{employeeCode}}), holding the position of <strong>{{designation}}</strong> in <strong>{{department}}</strong>, has been relieved of their duties effective close of business on <strong>{{lastWorkingDate}}</strong>.</p>`,
    },
    {
      key: 'EXPERIENCE_CERTIFICATE',
      name: 'Experience Certificate',
      category: 'EXIT',
      bodyHtml: `<h2>Experience Certificate</h2>
<p>This certifies that <strong>{{employeeName}}</strong> served as <strong>{{designation}}</strong> in <strong>{{department}}</strong> until <strong>{{lastWorkingDate}}</strong>.</p>`,
    },
    {
      key: 'FINAL_SETTLEMENT_STATEMENT',
      name: 'Full & Final Settlement Statement',
      category: 'EXIT',
      bodyHtml: `<h2>Full & Final Settlement Statement</h2>
<p>Settlement #: <strong>{{settlementNumber}}</strong></p>
<p>Employee: <strong>{{employeeName}}</strong></p>
<p>Total Earnings: {{currency}} {{totalEarnings}}</p>
<p>Total Deductions: {{currency}} {{totalDeductions}}</p>
<p><strong>Net Payable: {{currency}} {{netPayable}}</strong></p>
<p>Payment Reference: {{paymentReference}}</p>`,
    },
  ];
  for (const tpl of templates) {
    const existing = await prisma.letterTemplate.findFirst({
      where: { key: tpl.key, legalEntityId: null },
    });
    if (!existing) {
      await prisma.letterTemplate.create({
        data: {
          key: tpl.key,
          name: tpl.name,
          category: tpl.category,
          versions: {
            create: {
              version: 1,
              status: TemplateStatus.PUBLISHED,
              bodyHtml: tpl.bodyHtml,
              publishedAt: new Date(),
            },
          },
        },
      });
    }
  }

  // 5. Permissions
  const perms = [
    { key: 'offboarding.read', module: 'offboarding', description: 'View offboarding and exit cases' },
    { key: 'offboarding.manage', module: 'offboarding', description: 'Manage exit cases and notice periods' },
    { key: 'offboarding.clearance.waive', module: 'offboarding', description: 'Waive exit clearance items' },
    { key: 'offboarding.rehire.manage', module: 'offboarding', description: 'Manage confidential rehire eligibility' },
    { key: 'settlement.prepare', module: 'offboarding', description: 'Prepare final settlement components' },
    { key: 'settlement.verify', module: 'offboarding', description: 'Finance verify final settlement' },
    { key: 'settlement.approve', module: 'offboarding', description: 'Approve final settlement' },
    { key: 'settlement.pay', module: 'offboarding', description: 'Record final settlement payment' },
  ];
  for (const p of perms) {
    const perm = await prisma.permission.upsert({
      where: { key: p.key },
      create: p,
      update: { description: p.description },
    });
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

  console.log('Phase 3 seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
