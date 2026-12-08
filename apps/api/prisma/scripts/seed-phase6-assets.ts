import { PrismaClient, TemplateStatus, UserRole } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const categories = [
    { code: 'LAPTOP', name: 'Laptops & Desktops', requiresSerial: true, isReturnable: true },
    { code: 'MONITOR', name: 'Monitors', requiresSerial: true, isReturnable: true },
    { code: 'PHONE', name: 'Mobile Phones', requiresSerial: true, isReturnable: true },
    { code: 'TABLET', name: 'Tablets', requiresSerial: true, isReturnable: true },
    { code: 'ACCESSORY', name: 'Keyboards & Accessories', requiresSerial: false, isReturnable: true },
    { code: 'FURNITURE', name: 'Office Furniture', requiresSerial: false, isReturnable: true },
    { code: 'VEHICLE', name: 'Company Vehicles', requiresSerial: true, isReturnable: true },
    { code: 'ACCESS_CARD', name: 'Access Cards & Keys', requiresSerial: true, isReturnable: true },
    { code: 'TOOLS', name: 'Tools & Equipment', requiresSerial: true, isReturnable: true },
    { code: 'SOFTWARE', name: 'Software Licences', requiresSerial: false, isReturnable: false },
    { code: 'OTHER', name: 'Other Company Property', requiresSerial: false, isReturnable: true },
  ];
  for (const c of categories) {
    await prisma.assetCategory.upsert({
      where: { code: c.code },
      create: c,
      update: { name: c.name },
    });
  }

  const wf = await prisma.approvalWorkflow.findFirst({ where: { processKey: 'ASSETS.REQUEST' } });
  if (!wf) {
    await prisma.approvalWorkflow.create({
      data: {
        module: 'ASSETS',
        processKey: 'ASSETS.REQUEST',
        name: 'Asset Request Approval',
        levels: {
          create: [
            { levelOrder: 1, approverType: 'REPORTING_MANAGER', isOptional: true },
            { levelOrder: 2, approverType: 'ROLE', approverRoleCode: 'HR_MANAGER', isOptional: false },
          ],
        },
      },
    });
  }

  const tpl = await prisma.letterTemplate.findFirst({
    where: { key: 'ASSET_HANDOVER', legalEntityId: null },
  });
  if (!tpl) {
    await prisma.letterTemplate.create({
      data: {
        key: 'ASSET_HANDOVER',
        name: 'Asset Handover & Acknowledgment Form',
        category: 'ASSETS',
        versions: {
          create: {
            version: 1,
            status: TemplateStatus.PUBLISHED,
            publishedAt: new Date(),
            bodyHtml: `<h2>Company Asset Handover Form</h2>
<p>Employee: <strong>{{employeeName}}</strong> ({{employeeCode}})</p>
<p>Asset Number: <strong>{{assetNumber}}</strong> | Model: <strong>{{model}}</strong> | S/N: {{serialNumber}}</p>
<p>Condition at Handover: {{condition}} | Accessories: {{accessories}} | Issue Date: {{issueDate}}</p>
<p>I acknowledge receipt of this company property in the stated condition and agree to return it upon request or separation.</p>`,
          },
        },
      },
    });
  }

  const perms = [
    { key: 'assets.read', module: 'assets', description: 'View company asset register' },
    { key: 'assets.manage', module: 'assets', description: 'Register, assign, inspect, and dispose assets' },
    {
      key: 'assets.direct_assign',
      module: 'assets',
      description: 'Assign assets directly to employees without an approved asset request',
    },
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

  console.log('Phase 6 seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
