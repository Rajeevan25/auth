import { DocumentSensitivity, PrismaClient, UserRole } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const categories = [
    { code: 'IDENTITY', name: 'Identity Documents', sensitivity: DocumentSensitivity.RESTRICTED, requiresVerification: true, trackExpiry: true },
    { code: 'EDUCATION', name: 'Education & Certificates', sensitivity: DocumentSensitivity.NORMAL, requiresVerification: true, trackExpiry: false },
    { code: 'EMPLOYMENT', name: 'Employment Contracts & Offers', sensitivity: DocumentSensitivity.CONFIDENTIAL, requiresVerification: false, trackExpiry: false },
    { code: 'HR_LETTERS', name: 'HR Letters', sensitivity: DocumentSensitivity.CONFIDENTIAL, requiresVerification: false, trackExpiry: false },
    { code: 'PAYROLL', name: 'Payroll & Tax Documents', sensitivity: DocumentSensitivity.RESTRICTED, requiresVerification: false, trackExpiry: false },
    { code: 'BANKING', name: 'Bank Verification Documents', sensitivity: DocumentSensitivity.RESTRICTED, requiresVerification: true, trackExpiry: false },
    { code: 'COMPLIANCE', name: 'Compliance & Work Permits', sensitivity: DocumentSensitivity.CONFIDENTIAL, requiresVerification: true, trackExpiry: true },
    { code: 'PERFORMANCE', name: 'Performance Records', sensitivity: DocumentSensitivity.CONFIDENTIAL, requiresVerification: false, trackExpiry: false },
    { code: 'EXIT', name: 'Exit & Relieving Documents', sensitivity: DocumentSensitivity.CONFIDENTIAL, requiresVerification: false, trackExpiry: false },
    { code: 'BENEFITS', name: 'Benefits & Dependant Documents', sensitivity: DocumentSensitivity.RESTRICTED, requiresVerification: true, trackExpiry: true },
  ];

  for (const c of categories) {
    await prisma.documentCategory.upsert({
      where: { code: c.code },
      create: c,
      update: { name: c.name, sensitivity: c.sensitivity },
    });
  }

  const perms = [
    { key: 'documents.read', module: 'documents', description: 'View employee documents' },
    { key: 'documents.sensitive.read', module: 'documents', description: 'View restricted identity/bank/payroll documents' },
    { key: 'documents.verify', module: 'documents', description: 'Verify or reject uploaded documents' },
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

  console.log('Phase 4 seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
