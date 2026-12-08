import { PrismaClient, TemplateStatus, UserRole } from '@prisma/client';

const prisma = new PrismaClient();

const TEMPLATES = [
  {
    key: 'PROBATION_CONFIRMATION',
    name: 'Probation Confirmation Letter',
    category: 'HR_LETTERS',
    bodyHtml: `<h2>Probation Confirmation Letter</h2>
<p>Dear {{employeeName}} ({{employeeCode}}),</p>
<p>We are pleased to confirm your permanent employment in the <strong>{{department}}</strong> department as <strong>{{designation}}</strong>, effective <strong>{{confirmationDate}}</strong>.</p>
<p>Congratulations on successfully completing your probationary period.</p>`,
  },
  {
    key: 'PROBATION_EXTENSION',
    name: 'Probation Extension Letter',
    category: 'HR_LETTERS',
    bodyHtml: `<h2>Probation Extension Notice</h2>
<p>Dear {{employeeName}},</p>
<p>Your probationary period has been extended to <strong>{{newEndDate}}</strong>. {{reason}}</p>`,
  },
  {
    key: 'PROMOTION_LETTER',
    name: 'Promotion Letter',
    category: 'HR_LETTERS',
    bodyHtml: `<h2>Promotion Letter</h2>
<p>Reference: {{eventNumber}}</p>
<p>Dear {{employeeName}} ({{employeeCode}}),</p>
<p>Congratulations on your promotion to <strong>{{designation}}</strong> ({{grade}}) in <strong>{{department}}</strong> at {{legalEntity}}, effective <strong>{{effectiveDate}}</strong>.</p>
<p>{{reason}}</p>`,
  },
  {
    key: 'SALARY_REVISION_LETTER',
    name: 'Salary & Grade Revision Letter',
    category: 'HR_LETTERS',
    bodyHtml: `<h2>Grade & Compensation Revision Letter</h2>
<p>Reference: {{eventNumber}}</p>
<p>Dear {{employeeName}},</p>
<p>Your grade has been updated to <strong>{{grade}}</strong>, effective <strong>{{effectiveDate}}</strong>.</p>`,
  },
  {
    key: 'DESIGNATION_CHANGE_LETTER',
    name: 'Designation Change Letter',
    category: 'HR_LETTERS',
    bodyHtml: `<h2>Designation Change Letter</h2>
<p>Reference: {{eventNumber}}</p>
<p>Dear {{employeeName}},</p>
<p>Your designation has been updated to <strong>{{designation}}</strong>, effective <strong>{{effectiveDate}}</strong>.</p>`,
  },
  {
    key: 'TRANSFER_LETTER',
    name: 'Department / Branch Transfer Letter',
    category: 'HR_LETTERS',
    bodyHtml: `<h2>Transfer Letter</h2>
<p>Reference: {{eventNumber}}</p>
<p>Dear {{employeeName}},</p>
<p>You have been transferred to <strong>{{department}}</strong> at {{legalEntity}}, effective <strong>{{effectiveDate}}</strong>.</p>`,
  },
  {
    key: 'ENTITY_TRANSFER_LETTER',
    name: 'Legal Entity Transfer Letter',
    category: 'HR_LETTERS',
    bodyHtml: `<h2>Legal Entity Transfer Letter</h2>
<p>Reference: {{eventNumber}}</p>
<p>Dear {{employeeName}},</p>
<p>Your employment has been transferred to <strong>{{legalEntity}}</strong>, effective <strong>{{effectiveDate}}</strong>.</p>`,
  },
  {
    key: 'TEMPORARY_ASSIGNMENT_LETTER',
    name: 'Temporary Assignment / Secondment Letter',
    category: 'HR_LETTERS',
    bodyHtml: `<h2>Temporary Assignment Notice</h2>
<p>Reference: {{eventNumber}}</p>
<p>Dear {{employeeName}},</p>
<p>You have been placed on temporary assignment in <strong>{{department}}</strong> effective <strong>{{effectiveDate}}</strong>.</p>`,
  },
];

async function main() {
  // 1. Default ProbationPolicy
  const existingPolicy = await prisma.probationPolicy.findFirst({ where: { isDefault: true } });
  if (!existingPolicy) {
    await prisma.probationPolicy.create({
      data: {
        name: 'Standard 3-Month Probation',
        durationMonths: 3,
        reviewScheduleDays: [30, 60, 90],
        maxExtensions: 2,
        maxExtensionMonths: 3,
        isDefault: true,
      },
    });
  }

  // 2. Workflows
  const workflows = [
    {
      module: 'LIFECYCLE',
      processKey: 'PROBATION.DECISION',
      name: 'Probation Confirmation / Extension Approval',
      levels: [
        { levelOrder: 1, approverType: 'ROLE', approverRoleCode: 'HR_MANAGER', isOptional: false },
      ],
    },
    {
      module: 'LIFECYCLE',
      processKey: 'LIFECYCLE.PROMOTION',
      name: 'Promotion & Compensation Approval',
      levels: [
        { levelOrder: 1, approverType: 'REPORTING_MANAGER', isOptional: true },
        { levelOrder: 2, approverType: 'ROLE', approverRoleCode: 'HR_MANAGER', isOptional: false },
        { levelOrder: 3, approverType: 'ROLE', approverRoleCode: 'FINANCE_MANAGER', isOptional: true },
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

  // 3. Published letter templates
  for (const tpl of TEMPLATES) {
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

  // 4. Permissions
  const perms = [
    { key: 'probation.read', module: 'lifecycle', description: 'View probation records and reviews' },
    { key: 'probation.assess', module: 'lifecycle', description: 'Submit probation assessments' },
    { key: 'probation.decide', module: 'lifecycle', description: 'Decide probation confirmation or extension' },
    { key: 'promotions.request', module: 'lifecycle', description: 'Submit promotion or transfer requests' },
    { key: 'promotions.approve', module: 'lifecycle', description: 'Approve promotion or transfer requests' },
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

  console.log('Phase 2 seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
