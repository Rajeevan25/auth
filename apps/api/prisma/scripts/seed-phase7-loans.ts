import { LoanInterestMethod, LoanProductCategory, PrismaClient, TemplateStatus, UserRole } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const products = [
    {
      code: 'PERSONAL_LOAN',
      name: 'Employee Personal Loan',
      category: LoanProductCategory.PERSONAL_LOAN,
      interestMethod: LoanInterestMethod.REDUCING_BALANCE,
      annualInterestRate: 8.5,
      minAmount: 10000,
      maxAmount: 500000,
      maxInstallments: 24,
      minServiceMonths: 6,
      excludeProbation: true,
    },
    {
      code: 'EMERGENCY_LOAN',
      name: 'Emergency Assistance Loan',
      category: LoanProductCategory.EMERGENCY_LOAN,
      interestMethod: LoanInterestMethod.INTEREST_FREE,
      annualInterestRate: 0,
      minAmount: 5000,
      maxAmount: 150000,
      maxInstallments: 12,
      minServiceMonths: 0,
      excludeProbation: false,
    },
    {
      code: 'SALARY_ADVANCE',
      name: 'Monthly Salary Advance',
      category: LoanProductCategory.SALARY_ADVANCE,
      interestMethod: LoanInterestMethod.INTEREST_FREE,
      annualInterestRate: 0,
      minAmount: 5000,
      maxAmount: 100000,
      maxInstallments: 3,
      minServiceMonths: 0,
      excludeProbation: true,
    },
  ];
  for (const p of products) {
    await prisma.loanProduct.upsert({
      where: { code: p.code },
      create: p,
      update: { name: p.name },
    });
  }

  const wf = await prisma.approvalWorkflow.findFirst({ where: { processKey: 'LOANS.APPLICATION' } });
  if (!wf) {
    await prisma.approvalWorkflow.create({
      data: {
        module: 'LOANS',
        processKey: 'LOANS.APPLICATION',
        name: 'Employee Loan & Advance Approval',
        levels: {
          create: [
            { levelOrder: 1, approverType: 'REPORTING_MANAGER', isOptional: true },
            { levelOrder: 2, approverType: 'ROLE', approverRoleCode: 'HR_MANAGER', isOptional: false },
            { levelOrder: 3, approverType: 'ROLE', approverRoleCode: 'FINANCE_MANAGER', isOptional: false },
          ],
        },
      },
    });
  }

  const tpl = await prisma.letterTemplate.findFirst({
    where: { key: 'LOAN_AGREEMENT', legalEntityId: null },
  });
  if (!tpl) {
    await prisma.letterTemplate.create({
      data: {
        key: 'LOAN_AGREEMENT',
        name: 'Employee Loan Agreement & Payroll Deduction Authorization',
        category: 'LOANS',
        versions: {
          create: {
            version: 1,
            status: TemplateStatus.PUBLISHED,
            publishedAt: new Date(),
            bodyHtml: `<h2>Employee Loan & Deduction Authorization</h2>
<p>Application #: <strong>{{applicationNumber}}</strong></p>
<p>Borrower: <strong>{{employeeName}}</strong></p>
<p>Product: <strong>{{productName}}</strong> | Principal: <strong>{{amount}}</strong> | Installments: <strong>{{installments}}</strong> | Rate: {{interestRate}}% p.a.</p>
<p>I authorize monthly payroll deductions in accordance with the repayment schedule and settlement recovery terms.</p>`,
          },
        },
      },
    });
  }

  const perms = [
    { key: 'loans.read', module: 'loans', description: 'View employee loans and advances' },
    { key: 'loans.manage', module: 'loans', description: 'Manage loan products and deductions' },
    { key: 'loans.disburse', module: 'loans', description: 'Disburse approved loans and record settlements' },
  ];
  for (const p of perms) {
    const perm = await prisma.permission.upsert({
      where: { key: p.key },
      create: p,
      update: { description: p.description },
    });
    const roles = await prisma.role.findMany({
      where: { code: { in: [UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.FINANCE_MANAGER] } },
    });
    for (const r of roles) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: r.id, permissionId: perm.id } },
        create: { roleId: r.id, permissionId: perm.id, scope: 'ALL' },
        update: {},
      });
    }
  }

  console.log('Phase 7 seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
