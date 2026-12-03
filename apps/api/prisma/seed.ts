import {
  AccountType,
  AccrualType,
  BudgetPeriodType,
  BudgetScopeType,
  BudgetStatus,
  CustomerInvoiceStatus,
  DepartmentObjectiveStatus,
  DepartmentRequestStatus,
  DepartmentRequestType,
  EmploymentStatus,
  EmploymentType,
  ExpenseClaimStatus,
  FiscalPeriodStatus,
  MilestoneStatus,
  PrismaClient,
  ProjectStatus,
  PurchaseOrderStatus,
  RagStatus,
  RecurringFrequency,
  StatutoryRoundingMode,
  StatutoryRuleType,
  TaskDependencyType,
  TaskParticipantRole,
  TaskStatus,
  TeamStatus,
  ThreeWayMatchStatus,
  UserRole,
  VendorInvoiceStatus,
  WorkflowScope,
  WorkPriority,
} from '@prisma/client';
import bcrypt from 'bcryptjs';
import { DEFAULT_TASK_WORKFLOW_TRANSITIONS } from '../src/work-access/workflow-engine.service';

const prisma = new PrismaClient();

const SALT_ROUNDS = 12;

const SEED_DEPARTMENTS: Array<{
  name: string;
  code: string;
  description: string;
  budget: number;
  budgetCurrency: string;
  branchLocation: string;
  costCenter: string;
  objectivesSummary: string;
  parentCode?: string;
}> = [
  {
    name: 'Platform',
    code: 'PLAT',
    description: 'Platform & Infrastructure',
    budget: 5000000,
    budgetCurrency: 'LKR',
    branchLocation: 'HQ - Floor 4',
    costCenter: 'CC-PLAT-010',
    objectivesSummary: 'Maintain 99.95% platform uptime and shared engineering foundations.',
  },
  {
    name: 'Administration',
    code: 'ADMIN',
    description: 'General Administration',
    budget: 2200000,
    budgetCurrency: 'LKR',
    branchLocation: 'HQ - Floor 1',
    costCenter: 'CC-ADMIN-020',
    objectivesSummary: 'Ensure workplace governance, compliance, and facility operations.',
  },
  {
    name: 'Human Resources',
    code: 'HR',
    description: 'People Operations & Talent',
    budget: 2800000,
    budgetCurrency: 'LKR',
    branchLocation: 'HQ - Floor 2',
    costCenter: 'CC-HR-030',
    objectivesSummary: 'Streamline hiring, onboarding automation, and employee engagement.',
  },
  {
    name: 'Finance',
    code: 'FIN',
    description: 'Finance & Payroll',
    budget: 3000000,
    budgetCurrency: 'LKR',
    branchLocation: 'HQ - Floor 2',
    costCenter: 'CC-FIN-040',
    objectivesSummary: 'Deliver accurate statutory payroll, budgeting, and financial controls.',
  },
  {
    name: 'Engineering',
    code: 'ENG',
    description: 'Software Engineering',
    budget: 6500000,
    budgetCurrency: 'LKR',
    branchLocation: 'HQ - Floor 4',
    costCenter: 'CC-ENG-050',
    objectivesSummary: 'Ship core enterprise product modules with high reliability and velocity.',
    parentCode: 'PLAT',
  },
  {
    name: 'Information Technology',
    code: 'IT',
    description: 'Enterprise IT, Security & Cloud Operations',
    budget: 4500000,
    budgetCurrency: 'LKR',
    branchLocation: 'HQ - Floor 3',
    costCenter: 'CC-IT-100',
    objectivesSummary: 'Enforce zero-trust security, endpoint readiness, and cloud resilience.',
    parentCode: 'PLAT',
  },
  {
    name: 'Marketing',
    code: 'MKT',
    description: 'Brand, Digital Growth & Demand Generation',
    budget: 3200000,
    budgetCurrency: 'LKR',
    branchLocation: 'HQ - Floor 2',
    costCenter: 'CC-MKT-200',
    objectivesSummary: 'Expand qualified pipeline and brand visibility across digital channels.',
  },
  {
    name: 'Operations',
    code: 'OPS',
    description: 'Business Operations & Service Delivery',
    budget: 3800000,
    budgetCurrency: 'LKR',
    branchLocation: 'Operations Hub',
    costCenter: 'CC-OPS-300',
    objectivesSummary: 'Optimize cross-functional delivery SLAs and operational readiness.',
  },
];

const SEED_DESIGNATIONS = [
  { name: 'Senior', code: 'SENIOR', level: 4, leaveQuota: 24, description: '5+ years experience' },
  { name: 'Junior', code: 'JUNIOR', level: 2, leaveQuota: 18, description: '1-4 years experience' },
  { name: 'Associate', code: 'ASSOCIATE', level: 1, leaveQuota: 15, description: '0-1 year (fresher)' },
  { name: 'Trainee', code: 'TRAINEE', level: 0, leaveQuota: 6, description: 'Intern / probation' },
];

const SEED_USERS: Array<{
  employeeCode: string;
  email: string;
  name: string;
  password: string;
  role: UserRole;
  designationCode?: string;
  departmentCode: string;
  employmentType?: EmploymentType;
  managerEmail?: string;
}> = [
  {
    employeeCode: 'EMP-001',
    email: 'superadmin@hrm.dev',
    name: 'Super Admin',
    password: 'Password123',
    role: UserRole.SUPER_ADMIN,
    departmentCode: 'PLAT',
  },
  {
    employeeCode: 'EMP-002',
    email: 'admin@hrm.dev',
    name: 'Admin User',
    password: 'Password123',
    role: UserRole.ADMIN,
    departmentCode: 'ADMIN',
  },
  {
    employeeCode: 'EMP-003',
    email: 'hr.manager@hrm.dev',
    name: 'HR Manager',
    password: 'Password123',
    role: UserRole.HR_MANAGER,
    departmentCode: 'HR',
  },
  {
    employeeCode: 'EMP-004',
    email: 'hr.executive@hrm.dev',
    name: 'HR Executive',
    password: 'Password123',
    role: UserRole.HR_EXECUTIVE,
    departmentCode: 'HR',
    managerEmail: 'hr.manager@hrm.dev',
  },
  {
    employeeCode: 'EMP-005',
    email: 'recruiter@hrm.dev',
    name: 'Recruiter',
    password: 'Password123',
    role: UserRole.RECRUITER,
    departmentCode: 'HR',
    managerEmail: 'hr.manager@hrm.dev',
  },
  {
    employeeCode: 'EMP-006',
    email: 'finance.manager@hrm.dev',
    name: 'Finance Manager',
    password: 'Password123',
    role: UserRole.FINANCE_MANAGER,
    departmentCode: 'FIN',
  },
  {
    employeeCode: 'EMP-007',
    email: 'finance.exec@hrm.dev',
    name: 'Finance Executive',
    password: 'Password123',
    role: UserRole.FINANCE_EXECUTIVE,
    departmentCode: 'FIN',
    managerEmail: 'finance.manager@hrm.dev',
  },
  {
    employeeCode: 'EMP-008',
    email: 'manager@hrm.dev',
    name: 'Team Manager',
    password: 'Password123',
    role: UserRole.MANAGER,
    departmentCode: 'ENG',
  },
  {
    employeeCode: 'EMP-009',
    email: 'teamlead@hrm.dev',
    name: 'Team Lead',
    password: 'Password123',
    role: UserRole.TEAM_LEAD,
    departmentCode: 'ENG',
    managerEmail: 'manager@hrm.dev',
  },
  {
    employeeCode: 'EMP-010',
    email: 'senior@hrm.dev',
    name: 'Senior Employee',
    password: 'Password123',
    role: UserRole.EMPLOYEE,
    designationCode: 'SENIOR',
    departmentCode: 'ENG',
    managerEmail: 'teamlead@hrm.dev',
  },
  {
    employeeCode: 'EMP-011',
    email: 'junior@hrm.dev',
    name: 'Junior Employee',
    password: 'Password123',
    role: UserRole.EMPLOYEE,
    designationCode: 'JUNIOR',
    departmentCode: 'ENG',
    managerEmail: 'teamlead@hrm.dev',
  },
  {
    employeeCode: 'EMP-012',
    email: 'associate@hrm.dev',
    name: 'Associate Employee',
    password: 'Password123',
    role: UserRole.EMPLOYEE,
    designationCode: 'ASSOCIATE',
    departmentCode: 'ENG',
    managerEmail: 'teamlead@hrm.dev',
  },
  {
    employeeCode: 'EMP-013',
    email: 'trainee@hrm.dev',
    name: 'Trainee Employee',
    password: 'Password123',
    role: UserRole.EMPLOYEE,
    designationCode: 'TRAINEE',
    departmentCode: 'ENG',
    employmentType: EmploymentType.INTERN,
    managerEmail: 'teamlead@hrm.dev',
  },
];

async function main() {
  console.log('[Seed] Seeding departments...');
  const departmentByCode = new Map<string, string>();
  for (const dept of SEED_DEPARTMENTS) {
    const record = await prisma.department.upsert({
      where: { code: dept.code },
      update: {
        name: dept.name,
        description: dept.description,
        budget: dept.budget,
        budgetCurrency: dept.budgetCurrency,
        branchLocation: dept.branchLocation,
        costCenter: dept.costCenter,
        objectivesSummary: dept.objectivesSummary,
        isActive: true,
      },
      create: {
        name: dept.name,
        code: dept.code,
        description: dept.description,
        budget: dept.budget,
        budgetCurrency: dept.budgetCurrency,
        branchLocation: dept.branchLocation,
        costCenter: dept.costCenter,
        objectivesSummary: dept.objectivesSummary,
        isActive: true,
      },
    });
    departmentByCode.set(dept.code, record.id);
  }

  // Link parent departments after all departments exist
  for (const dept of SEED_DEPARTMENTS) {
    if (dept.parentCode) {
      const deptId = departmentByCode.get(dept.code);
      const parentId = departmentByCode.get(dept.parentCode);
      if (deptId && parentId) {
        await prisma.department.update({
          where: { id: deptId },
          data: { parentDepartmentId: parentId },
        });
      }
    }
  }

  console.log('[Seed] Seeding designations...');
  const designationByCode = new Map<string, string>();
  for (const desig of SEED_DESIGNATIONS) {
    const record = await prisma.designation.upsert({
      where: { code: desig.code },
      update: {
        name: desig.name,
        level: desig.level,
        leaveQuota: desig.leaveQuota,
        description: desig.description,
        isActive: true,
      },
      create: desig,
    });
    designationByCode.set(desig.code, record.id);
  }

  console.log('[Seed] Seeding HRM users & profiles...\n');
  const userIdByEmail = new Map<string, string>();

  for (const seed of SEED_USERS) {
    const passwordHash = await bcrypt.hash(seed.password, SALT_ROUNDS);
    const departmentId = departmentByCode.get(seed.departmentCode) ?? null;
    const designationId = seed.designationCode
      ? (designationByCode.get(seed.designationCode) ?? null)
      : null;

    const user = await prisma.user.upsert({
      where: { email: seed.email },
      update: {
        passwordHash,
        role: seed.role,
        designationId,
        departmentId,
        failedAttempts: 0,
        lockedUntil: null,
      },
      create: {
        email: seed.email,
        name: seed.name,
        passwordHash,
        role: seed.role,
        designationId,
        departmentId,
        failedAttempts: 0,
        lockedUntil: null,
      },
    });

    userIdByEmail.set(seed.email, user.id);

    await prisma.userProfile.upsert({
      where: { userId: user.id },
      update: {
        employeeCode: seed.employeeCode,
        employmentType: seed.employmentType ?? EmploymentType.FULL_TIME,
      },
      create: {
        userId: user.id,
        employeeCode: seed.employeeCode,
        employmentType: seed.employmentType ?? EmploymentType.FULL_TIME,
        joiningDate: new Date('2025-01-01T00:00:00.000Z'),
        workLocation: 'HQ',
      },
    });

    const label = seed.designationCode
      ? `${seed.role} / ${seed.designationCode}`
      : seed.role;
    console.log(`  ✓ ${seed.email.padEnd(30)} [${label}]  pw: ${seed.password}`);
  }

  // Link managers and department heads after all users exist
  for (const seed of SEED_USERS) {
    if (seed.managerEmail) {
      const userId = userIdByEmail.get(seed.email);
      const managerId = userIdByEmail.get(seed.managerEmail);
      if (userId && managerId) {
        await prisma.user.update({
          where: { id: userId },
          data: { managerId },
        });
      }
    }
  }

  const departmentHeads: Array<{ code: string; email: string }> = [
    { code: 'HR', email: 'hr.manager@hrm.dev' },
    { code: 'FIN', email: 'finance.manager@hrm.dev' },
    { code: 'ENG', email: 'manager@hrm.dev' },
    { code: 'IT', email: 'superadmin@hrm.dev' },
    { code: 'MKT', email: 'hr.manager@hrm.dev' },
    { code: 'OPS', email: 'admin@hrm.dev' },
  ];

  for (const head of departmentHeads) {
    const deptId = departmentByCode.get(head.code);
    const headId = userIdByEmail.get(head.email);
    if (deptId && headId) {
      await prisma.department.update({
        where: { id: deptId },
        data: { headId },
      });
    }
  }

  // ── Leave Management Seed ───────────────────────────────────────────────────
  await prisma.workSchedule.upsert({
    where: { name: 'Standard Mon-Fri' },
    update: {},
    create: {
      name: 'Standard Mon-Fri',
      workingDays: [1, 2, 3, 4, 5],
      hoursPerDay: 8,
      isDefault: true,
    },
  });

  const currentYear = new Date().getUTCFullYear();
  await prisma.leaveYearConfig.upsert({
    where: { year: currentYear },
    update: {},
    create: {
      year: currentYear,
      startDate: new Date(Date.UTC(currentYear, 0, 1)),
      endDate: new Date(Date.UTC(currentYear, 11, 31)),
      isActive: true,
    },
  });

  const leaveTypesSeed = [
    {
      code: 'ANNUAL',
      name: 'Annual Leave',
      description: 'Paid vacation and planned time off',
      isPaid: true,
      allowHalfDay: true,
      allowHourly: false,
      color: '#2563eb',
      policy: {
        annualQuota: 18,
        accrualType: AccrualType.UPFRONT,
        carryForwardAllowed: true,
        maxCarryForwardDays: 5,
        minNoticeDays: 2,
        maxConsecutiveDays: 15,
        requiresDocAfterDays: null,
      },
    },
    {
      code: 'SICK',
      name: 'Sick Leave',
      description: 'Paid medical and recovery leave',
      isPaid: true,
      allowHalfDay: true,
      allowHourly: false,
      color: '#ef4444',
      policy: {
        annualQuota: 10,
        accrualType: AccrualType.UPFRONT,
        carryForwardAllowed: false,
        maxCarryForwardDays: 0,
        minNoticeDays: 0,
        maxConsecutiveDays: 10,
        requiresDocAfterDays: 2,
      },
    },
    {
      code: 'CASUAL',
      name: 'Casual Leave',
      description: 'Short-notice personal errands or urgent matters',
      isPaid: true,
      allowHalfDay: true,
      allowHourly: true,
      color: '#10b981',
      policy: {
        annualQuota: 6,
        accrualType: AccrualType.UPFRONT,
        carryForwardAllowed: false,
        maxCarryForwardDays: 0,
        minNoticeDays: 0,
        maxConsecutiveDays: 3,
        requiresDocAfterDays: null,
      },
    },
    {
      code: 'UNPAID',
      name: 'Unpaid Leave',
      description: 'Leave without pay when paid balances are exhausted',
      isPaid: false,
      allowHalfDay: true,
      allowHourly: false,
      color: '#64748b',
      policy: {
        annualQuota: 30,
        accrualType: AccrualType.UPFRONT,
        carryForwardAllowed: false,
        maxCarryForwardDays: 0,
        minNoticeDays: 1,
        maxConsecutiveDays: 30,
        requiresDocAfterDays: null,
      },
    },
  ];

  for (const lt of leaveTypesSeed) {
    const typeRecord = await prisma.leaveType.upsert({
      where: { code: lt.code },
      update: { name: lt.name, color: lt.color, allowHourly: lt.allowHourly },
      create: {
        code: lt.code,
        name: lt.name,
        description: lt.description,
        isPaid: lt.isPaid,
        allowHalfDay: lt.allowHalfDay,
        allowHourly: lt.allowHourly,
        color: lt.color,
      },
    });

    const existingDefaultPolicy = await prisma.leavePolicy.findFirst({
      where: {
        leaveTypeId: typeRecord.id,
        employmentType: null,
        designationId: null,
      },
    });

    if (!existingDefaultPolicy) {
      await prisma.leavePolicy.create({
        data: {
          leaveTypeId: typeRecord.id,
          annualQuota: lt.policy.annualQuota,
          accrualType: lt.policy.accrualType,
          carryForwardAllowed: lt.policy.carryForwardAllowed,
          maxCarryForwardDays: lt.policy.maxCarryForwardDays,
          minNoticeDays: lt.policy.minNoticeDays,
          maxConsecutiveDays: lt.policy.maxConsecutiveDays,
          requiresDocAfterDays: lt.policy.requiresDocAfterDays,
        },
      });
    }
  }

  const existingDefaultRule = await prisma.approvalThresholdRule.findFirst({
    where: { leaveTypeId: null, departmentId: null },
  });
  if (!existingDefaultRule) {
    await prisma.approvalThresholdRule.create({
      data: {
        name: 'Standard Multi-Level Approval',
        requireManagerApproval: true,
        requireDeptHeadAboveDays: 5,
        requireHrVerification: true,
        isActive: true,
      },
    });
  }

  const holidaysSeed = [
    { name: "New Year's Day", month: 0, day: 1 },
    { name: 'Spring Break Holiday', month: 3, day: 10 },
    { name: 'Labor Day', month: 4, day: 1 },
    { name: 'Independence Day', month: 6, day: 4 },
    { name: 'Thanksgiving Day', month: 10, day: 26 },
    { name: 'Christmas Day', month: 11, day: 25 },
  ];

  for (const h of holidaysSeed) {
    const date = new Date(Date.UTC(currentYear, h.month, h.day));
    await prisma.holiday.upsert({
      where: { date_name: { date, name: h.name } },
      update: {},
      create: {
        name: h.name,
        date,
        year: currentYear,
        isOptional: false,
      },
    });
  }

  // ─── Payroll Config, Sri Lanka EPF/ETF Components, Grades & APIT 2025/2026 ───
  await prisma.payrollConfig.upsert({
    where: { code: 'DEFAULT' },
    update: {},
    create: {
      code: 'DEFAULT',
      defaultCurrency: 'LKR',
      defaultFrequency: 'MONTHLY',
      cutoffDayOfMonth: 25,
      payDayOfMonth: 28,
      unpaidLeaveBasis: 'WORKING_DAYS',
      overtimeMultiplierWeekday: 1.5,
      overtimeMultiplierWeekend: 2.0,
      overtimeMultiplierHoliday: 2.0,
      employeeEpfRate: 8.0,
      employerEpfRate: 12.0,
      employerEtfRate: 3.0,
      statutoryRounding: 'TWO_DECIMALS',
      requireTwoStepApproval: true,
      enforceSegregationOfDuties: true,
    },
  });

  const payrollComponents = [
    {
      code: 'BASIC',
      name: 'Basic Salary',
      category: 'EARNING' as const,
      calculationType: 'FIXED' as const,
      isTaxable: true,
      isEpfEtfLiable: true,
      isStatutory: false,
      isProratedOnLeave: true,
      displayOrder: 10,
    },
    {
      code: 'HOUSING',
      name: 'Housing Allowance',
      category: 'EARNING' as const,
      calculationType: 'FIXED' as const,
      isTaxable: true,
      isEpfEtfLiable: true,
      isStatutory: false,
      isProratedOnLeave: true,
      displayOrder: 20,
    },
    {
      code: 'TRANSPORT',
      name: 'Transport Allowance',
      category: 'EARNING' as const,
      calculationType: 'FIXED' as const,
      isTaxable: true,
      isEpfEtfLiable: true,
      isStatutory: false,
      isProratedOnLeave: true,
      displayOrder: 30,
    },
    {
      code: 'MEAL',
      name: 'Meal Allowance',
      category: 'EARNING' as const,
      calculationType: 'FIXED' as const,
      isTaxable: true,
      isEpfEtfLiable: true,
      isStatutory: false,
      isProratedOnLeave: true,
      displayOrder: 40,
    },
    {
      code: 'OVERTIME',
      name: 'Overtime',
      category: 'EARNING' as const,
      calculationType: 'VARIABLE_INPUT' as const,
      isTaxable: true,
      isEpfEtfLiable: false,
      isStatutory: false,
      isProratedOnLeave: false,
      displayOrder: 50,
    },
    {
      code: 'BONUS',
      name: 'Performance Bonus',
      category: 'EARNING' as const,
      calculationType: 'VARIABLE_INPUT' as const,
      isTaxable: true,
      isEpfEtfLiable: false,
      isStatutory: false,
      isProratedOnLeave: false,
      displayOrder: 60,
    },
    {
      code: 'EPF_EMP',
      name: 'Employee EPF (8%)',
      category: 'DEDUCTION' as const,
      calculationType: 'PERCENTAGE_OF_GROSS' as const,
      defaultValue: 8,
      isTaxable: false,
      isEpfEtfLiable: false,
      isStatutory: true,
      isProratedOnLeave: false,
      displayOrder: 110,
    },
    {
      code: 'APIT',
      name: 'APIT / PAYE Income Tax',
      category: 'DEDUCTION' as const,
      calculationType: 'VARIABLE_INPUT' as const,
      isTaxable: false,
      isEpfEtfLiable: false,
      isStatutory: true,
      isProratedOnLeave: false,
      displayOrder: 120,
    },
    {
      code: 'UNPAID_LEAVE',
      name: 'Unpaid Leave Deduction',
      category: 'DEDUCTION' as const,
      calculationType: 'VARIABLE_INPUT' as const,
      isTaxable: false,
      isEpfEtfLiable: false,
      isStatutory: false,
      isProratedOnLeave: false,
      displayOrder: 130,
    },
    {
      code: 'ADVANCE',
      name: 'Salary Advance Recovery',
      category: 'DEDUCTION' as const,
      calculationType: 'VARIABLE_INPUT' as const,
      isTaxable: false,
      isEpfEtfLiable: false,
      isStatutory: false,
      isProratedOnLeave: false,
      displayOrder: 140,
    },
    {
      code: 'OTHER_DED',
      name: 'Other Deductions',
      category: 'DEDUCTION' as const,
      calculationType: 'VARIABLE_INPUT' as const,
      isTaxable: false,
      isEpfEtfLiable: false,
      isStatutory: false,
      isProratedOnLeave: false,
      displayOrder: 150,
    },
    {
      code: 'EPF_EMPR',
      name: 'Employer EPF (12%)',
      category: 'EMPLOYER_CONTRIBUTION' as const,
      calculationType: 'PERCENTAGE_OF_GROSS' as const,
      defaultValue: 12,
      isTaxable: false,
      isEpfEtfLiable: false,
      isStatutory: true,
      isProratedOnLeave: false,
      displayOrder: 210,
    },
    {
      code: 'ETF_EMPR',
      name: 'Employer ETF (3%)',
      category: 'EMPLOYER_CONTRIBUTION' as const,
      calculationType: 'PERCENTAGE_OF_GROSS' as const,
      defaultValue: 3,
      isTaxable: false,
      isEpfEtfLiable: false,
      isStatutory: true,
      isProratedOnLeave: false,
      displayOrder: 220,
    },
  ];

  for (const comp of payrollComponents) {
    await prisma.salaryComponent.upsert({
      where: { code: comp.code },
      update: {},
      create: comp,
    });
  }

  const existingApit = await prisma.taxSlabSet.findUnique({
    where: { name: 'Sri Lanka APIT Table 01 (2025/2026)' },
  });
  if (!existingApit) {
    await prisma.taxSlabSet.create({
      data: {
        name: 'Sri Lanka APIT Table 01 (2025/2026)',
        taxTableType: 'PRIMARY_MONTHLY',
        currency: 'LKR',
        effectiveFrom: new Date('2025-04-01T00:00:00.000Z'),
        isActive: true,
        slabs: {
          create: [
            { minAmount: 0, maxAmount: 150000, ratePercent: 0, constantDeduction: 0, sortOrder: 1 },
            { minAmount: 150001, maxAmount: 233333, ratePercent: 6, constantDeduction: 9000, sortOrder: 2 },
            { minAmount: 233334, maxAmount: 275000, ratePercent: 18, constantDeduction: 37000, sortOrder: 3 },
            { minAmount: 275001, maxAmount: 316667, ratePercent: 24, constantDeduction: 53500, sortOrder: 4 },
            { minAmount: 316668, maxAmount: 358333, ratePercent: 30, constantDeduction: 72500, sortOrder: 5 },
            { minAmount: 358334, maxAmount: null, ratePercent: 36, constantDeduction: 94000, sortOrder: 6 },
          ],
        },
      },
    });
  }

  const gradeSeeds = [
    { code: 'G-TRAINEE', name: 'Grade T1 - Trainee', designationCode: 'TRAINEE', minSalary: 40000, midSalary: 55000, maxSalary: 75000 },
    { code: 'G-ASSOC', name: 'Grade A1 - Associate', designationCode: 'ASSOCIATE', minSalary: 80000, midSalary: 110000, maxSalary: 140000 },
    { code: 'G-JUNIOR', name: 'Grade J1 - Junior', designationCode: 'JUNIOR', minSalary: 120000, midSalary: 160000, maxSalary: 210000 },
    { code: 'G-SENIOR', name: 'Grade S1 - Senior', designationCode: 'SENIOR', minSalary: 200000, midSalary: 280000, maxSalary: 380000 },
  ];

  for (const g of gradeSeeds) {
    const des = await prisma.designation.findUnique({ where: { code: g.designationCode } });
    const existingGrade = await prisma.salaryGrade.findUnique({ where: { code: g.code } });
    if (!existingGrade) {
      await prisma.salaryGrade.create({
        data: {
          code: g.code,
          name: g.name,
          designationId: des?.id ?? null,
          minSalary: g.minSalary,
          midSalary: g.midSalary,
          maxSalary: g.maxSalary,
          currency: 'LKR',
          bands: {
            create: [
              { name: 'Band A (Entry)', minAmount: g.minSalary, maxAmount: g.midSalary },
              { name: 'Band B (Established)', minAmount: g.midSalary, maxAmount: g.maxSalary },
            ],
          },
        },
      });
    }
  }

  console.log('\n[Seed] Seeding Organizational Work Management...');

  const superAdminId = userIdByEmail.get('superadmin@hrm.dev')!;
  const adminId = userIdByEmail.get('admin@hrm.dev')!;
  const hrManagerId = userIdByEmail.get('hr.manager@hrm.dev')!;
  const financeManagerId = userIdByEmail.get('finance.manager@hrm.dev')!;
  const managerId = userIdByEmail.get('manager@hrm.dev')!;
  const teamLeadId = userIdByEmail.get('teamlead@hrm.dev')!;
  const seniorId = userIdByEmail.get('senior@hrm.dev')!;
  const juniorId = userIdByEmail.get('junior@hrm.dev')!;
  const associateId = userIdByEmail.get('associate@hrm.dev')!;
  const traineeId = userIdByEmail.get('trainee@hrm.dev')!;

  // 1. Department Objectives (2 each for ENG, IT, HR, FIN, MKT, OPS)
  const deptObjectivesSeed: Array<{
    deptCode: string;
    title: string;
    description: string;
    status: DepartmentObjectiveStatus;
    progressPercent: number;
    ownerId: string;
  }> = [
    {
      deptCode: 'ENG',
      title: 'Deliver Enterprise Work Management v1',
      description: 'Roll out department, project, team, and task management modules.',
      status: DepartmentObjectiveStatus.ON_TRACK,
      progressPercent: 65,
      ownerId: managerId,
    },
    {
      deptCode: 'ENG',
      title: 'Reduce Critical Production Defect Rate',
      description: 'Achieve <1% post-release regression rate across core services.',
      status: DepartmentObjectiveStatus.ON_TRACK,
      progressPercent: 80,
      ownerId: teamLeadId,
    },
    {
      deptCode: 'IT',
      title: 'Zero-Trust Access Hardening',
      description: 'Roll out SSO enforcement and service-to-service mTLS.',
      status: DepartmentObjectiveStatus.AT_RISK,
      progressPercent: 40,
      ownerId: superAdminId,
    },
    {
      deptCode: 'IT',
      title: 'Automated Endpoint Compliance',
      description: 'Ensure 100% laptop encryption and automated patching across HQ.',
      status: DepartmentObjectiveStatus.ON_TRACK,
      progressPercent: 75,
      ownerId: superAdminId,
    },
    {
      deptCode: 'HR',
      title: 'Digital Onboarding Workflow',
      description: 'Automate Day-1 provisioning and induction checklists.',
      status: DepartmentObjectiveStatus.COMPLETED,
      progressPercent: 100,
      ownerId: hrManagerId,
    },
    {
      deptCode: 'HR',
      title: 'Quarterly Performance Review Readiness',
      description: 'Align department KPIs and team velocity benchmarks.',
      status: DepartmentObjectiveStatus.ON_TRACK,
      progressPercent: 55,
      ownerId: hrManagerId,
    },
    {
      deptCode: 'FIN',
      title: 'Project Budget Variance Tracking',
      description: 'Monitor department and project burn rates within 5% variance.',
      status: DepartmentObjectiveStatus.ON_TRACK,
      progressPercent: 70,
      ownerId: financeManagerId,
    },
    {
      deptCode: 'FIN',
      title: 'Monthly Statutory Payroll SLA',
      description: 'Close payroll reconciliation by the 25th of every month.',
      status: DepartmentObjectiveStatus.COMPLETED,
      progressPercent: 100,
      ownerId: financeManagerId,
    },
    {
      deptCode: 'MKT',
      title: 'Q4 Enterprise Lead Generation',
      description: 'Generate 400 qualified enterprise leads via targeted campaigns.',
      status: DepartmentObjectiveStatus.ON_TRACK,
      progressPercent: 45,
      ownerId: hrManagerId,
    },
    {
      deptCode: 'MKT',
      title: 'Product Launch Collateral Refresh',
      description: 'Publish case studies and interactive product tour assets.',
      status: DepartmentObjectiveStatus.NOT_STARTED,
      progressPercent: 10,
      ownerId: hrManagerId,
    },
    {
      deptCode: 'OPS',
      title: 'Cross-Department Delivery Playbook',
      description: 'Standardize handoffs between Engineering, IT, and Operations.',
      status: DepartmentObjectiveStatus.ON_TRACK,
      progressPercent: 60,
      ownerId: adminId,
    },
    {
      deptCode: 'OPS',
      title: 'Incident Escalation SLA < 30m',
      description: 'Maintain sub-30-minute triage across operational queues.',
      status: DepartmentObjectiveStatus.ON_TRACK,
      progressPercent: 85,
      ownerId: adminId,
    },
  ];

  for (const obj of deptObjectivesSeed) {
    const departmentId = departmentByCode.get(obj.deptCode);
    if (!departmentId) continue;
    const existing = await prisma.departmentObjective.findFirst({
      where: { departmentId, title: obj.title },
    });
    if (!existing) {
      await prisma.departmentObjective.create({
        data: {
          departmentId,
          title: obj.title,
          description: obj.description,
          status: obj.status,
          progressPercent: obj.progressPercent,
          targetDate: new Date('2026-12-31T00:00:00.000Z'),
          ownerId: obj.ownerId,
        },
      });
    }
  }

  // 2. Global Default Workflow Transition Rules
  for (const rule of DEFAULT_TASK_WORKFLOW_TRANSITIONS) {
    await prisma.workflowTransitionRule.upsert({
      where: {
        scope_scopeId_fromStatus_toStatus: {
          scope: WorkflowScope.GLOBAL,
          scopeId: 'GLOBAL',
          fromStatus: rule.fromStatus,
          toStatus: rule.toStatus,
        },
      },
      update: {
        allowedActors: rule.allowedActors,
        requiresComment: rule.requiresComment,
        requiresReviewer: rule.requiresReviewer,
        isActive: true,
      },
      create: {
        scope: WorkflowScope.GLOBAL,
        scopeId: 'GLOBAL',
        fromStatus: rule.fromStatus,
        toStatus: rule.toStatus,
        allowedActors: rule.allowedActors,
        requiresComment: rule.requiresComment,
        requiresReviewer: rule.requiresReviewer,
        isActive: true,
      },
    });
  }

  // 3. Sample Projects
  const engDeptId = departmentByCode.get('ENG')!;
  const itDeptId = departmentByCode.get('IT')!;
  const hrDeptId = departmentByCode.get('HR')!;
  const finDeptId = departmentByCode.get('FIN')!;
  const mktDeptId = departmentByCode.get('MKT')!;
  const opsDeptId = departmentByCode.get('OPS')!;

  const erpProject = await prisma.project.upsert({
    where: { code: 'ERP-2026' },
    update: {
      name: 'Enterprise Work Platform Rollout',
      description:
        'Organization-wide work management platform connecting departments, projects, teams, and task execution.',
      owningDepartmentId: engDeptId,
      projectManagerId: managerId,
      sponsorId: superAdminId,
      approvedById: managerId,
      approvedAt: new Date('2026-09-15T10:00:00.000Z'),
      startDate: new Date('2026-09-20T00:00:00.000Z'),
      targetDate: new Date('2026-12-30T00:00:00.000Z'),
      priority: WorkPriority.HIGH,
      status: ProjectStatus.IN_PROGRESS,
      budget: 2500000,
      spentBudget: 820000,
      isActive: true,
      isBillableDefault: true,
    },
    create: {
      code: 'ERP-2026',
      name: 'Enterprise Work Platform Rollout',
      description:
        'Organization-wide work management platform connecting departments, projects, teams, and task execution.',
      clientName: 'Internal Enterprise',
      owningDepartmentId: engDeptId,
      projectManagerId: managerId,
      sponsorId: superAdminId,
      approvedById: managerId,
      approvedAt: new Date('2026-09-15T10:00:00.000Z'),
      startDate: new Date('2026-09-20T00:00:00.000Z'),
      targetDate: new Date('2026-12-30T00:00:00.000Z'),
      priority: WorkPriority.HIGH,
      status: ProjectStatus.IN_PROGRESS,
      budget: 2500000,
      spentBudget: 820000,
      isActive: true,
      isBillableDefault: true,
    },
  });

  const itSecProject = await prisma.project.upsert({
    where: { code: 'IT-SEC-01' },
    update: {
      name: 'Zero-Trust Infrastructure Upgrade',
      description: 'Upgrade identity perimeter, VPNless access, and secret rotation.',
      owningDepartmentId: itDeptId,
      projectManagerId: managerId,
      sponsorId: superAdminId,
      startDate: new Date('2026-12-10T00:00:00.000Z'),
      targetDate: new Date('2027-03-31T00:00:00.000Z'),
      priority: WorkPriority.CRITICAL,
      status: ProjectStatus.PENDING_APPROVAL,
      budget: 1800000,
      spentBudget: 0,
      isActive: true,
      isBillableDefault: false,
    },
    create: {
      code: 'IT-SEC-01',
      name: 'Zero-Trust Infrastructure Upgrade',
      description: 'Upgrade identity perimeter, VPNless access, and secret rotation.',
      clientName: 'Internal IT Security',
      owningDepartmentId: itDeptId,
      projectManagerId: managerId,
      sponsorId: superAdminId,
      startDate: new Date('2026-12-10T00:00:00.000Z'),
      targetDate: new Date('2027-03-31T00:00:00.000Z'),
      priority: WorkPriority.CRITICAL,
      status: ProjectStatus.PENDING_APPROVAL,
      budget: 1800000,
      spentBudget: 0,
      isActive: true,
      isBillableDefault: false,
    },
  });

  const mktProject = await prisma.project.upsert({
    where: { code: 'MKT-Q4' },
    update: {
      name: 'Q4 Digital Growth Campaign',
      description: 'Multi-channel demand generation and product launch campaign.',
      owningDepartmentId: mktDeptId,
      projectManagerId: teamLeadId,
      sponsorId: adminId,
      startDate: new Date('2026-12-01T00:00:00.000Z'),
      targetDate: new Date('2027-01-31T00:00:00.000Z'),
      priority: WorkPriority.MEDIUM,
      status: ProjectStatus.PLANNING,
      budget: 950000,
      spentBudget: 50000,
      isActive: true,
      isBillableDefault: false,
    },
    create: {
      code: 'MKT-Q4',
      name: 'Q4 Digital Growth Campaign',
      description: 'Multi-channel demand generation and product launch campaign.',
      clientName: 'Growth & Marketing',
      owningDepartmentId: mktDeptId,
      projectManagerId: teamLeadId,
      sponsorId: adminId,
      startDate: new Date('2026-12-01T00:00:00.000Z'),
      targetDate: new Date('2027-01-31T00:00:00.000Z'),
      priority: WorkPriority.MEDIUM,
      status: ProjectStatus.PLANNING,
      budget: 950000,
      spentBudget: 50000,
      isActive: true,
      isBillableDefault: false,
    },
  });

  const hrProject = await prisma.project.upsert({
    where: { code: 'HR-ONB-26' },
    update: {
      name: 'Employee Onboarding Automation',
      description: 'Automated Day-1 employee provisioning, checklists, and policy sign-off.',
      owningDepartmentId: hrDeptId,
      projectManagerId: hrManagerId,
      sponsorId: adminId,
      approvedById: adminId,
      approvedAt: new Date('2026-06-05T09:00:00.000Z'),
      startDate: new Date('2026-06-10T00:00:00.000Z'),
      targetDate: new Date('2026-10-15T00:00:00.000Z'),
      actualCompletionDate: new Date('2026-10-12T00:00:00.000Z'),
      priority: WorkPriority.MEDIUM,
      status: ProjectStatus.COMPLETED,
      budget: 600000,
      spentBudget: 575000,
      isActive: true,
      isBillableDefault: false,
    },
    create: {
      code: 'HR-ONB-26',
      name: 'Employee Onboarding Automation',
      description: 'Automated Day-1 employee provisioning, checklists, and policy sign-off.',
      clientName: 'People Operations',
      owningDepartmentId: hrDeptId,
      projectManagerId: hrManagerId,
      sponsorId: adminId,
      approvedById: adminId,
      approvedAt: new Date('2026-06-05T09:00:00.000Z'),
      startDate: new Date('2026-06-10T00:00:00.000Z'),
      targetDate: new Date('2026-10-15T00:00:00.000Z'),
      actualCompletionDate: new Date('2026-10-12T00:00:00.000Z'),
      priority: WorkPriority.MEDIUM,
      status: ProjectStatus.COMPLETED,
      budget: 600000,
      spentBudget: 575000,
      isActive: true,
      isBillableDefault: false,
    },
  });

  // Participating Departments
  const participatingLinks = [
    { projectId: erpProject.id, departmentId: itDeptId, role: 'INFRASTRUCTURE' },
    { projectId: erpProject.id, departmentId: opsDeptId, role: 'ROLLOUT_SUPPORT' },
    { projectId: itSecProject.id, departmentId: engDeptId, role: 'CONTRIBUTING' },
    { projectId: mktProject.id, departmentId: finDeptId, role: 'BUDGET_CONTROL' },
    { projectId: hrProject.id, departmentId: itDeptId, role: 'IT_PROVISIONING' },
  ];
  for (const link of participatingLinks) {
    await prisma.projectDepartment.upsert({
      where: {
        projectId_departmentId: {
          projectId: link.projectId,
          departmentId: link.departmentId,
        },
      },
      update: { role: link.role },
      create: link,
    });
  }

  // Department Requests
  const deptRequestsSeed = [
    {
      departmentId: engDeptId,
      projectId: erpProject.id,
      requestedById: teamLeadId,
      type: DepartmentRequestType.BUDGET_CHANGE,
      title: 'Additional QA Automation Tooling Budget',
      description: 'Requesting LKR 250,000 for automated end-to-end test runners.',
      requestedAmount: 250000,
      status: DepartmentRequestStatus.PENDING,
    },
    {
      departmentId: itDeptId,
      projectId: itSecProject.id,
      requestedById: managerId,
      type: DepartmentRequestType.CROSS_DEPT_SUPPORT,
      title: 'Zero-Trust Security Review Sign-off',
      description: 'Cross-department support from Engineering for SSO migration testing.',
      requestedAmount: null,
      status: DepartmentRequestStatus.APPROVED,
      reviewerId: superAdminId,
      reviewComment: 'Approved for Q1 rollout window.',
      reviewedAt: new Date('2026-11-28T10:00:00.000Z'),
    },
  ];
  for (const reqSeed of deptRequestsSeed) {
    const existing = await prisma.departmentRequest.findFirst({
      where: { departmentId: reqSeed.departmentId, title: reqSeed.title },
    });
    if (!existing) {
      await prisma.departmentRequest.create({ data: reqSeed });
    }
  }

  // Milestones
  const milestonesSeed = [
    {
      projectId: erpProject.id,
      title: 'Domain Schema & Policy Foundation',
      description: 'Finalize database models, RBAC policies, and workflow engine.',
      dueDate: new Date('2026-10-15T00:00:00.000Z'),
      completedAt: new Date('2026-10-14T16:00:00.000Z'),
      status: MilestoneStatus.COMPLETED,
      ownerId: teamLeadId,
      orderIndex: 1,
    },
    {
      projectId: erpProject.id,
      title: 'Department & Project Governance APIs',
      description: 'Complete lifecycle approval, budget tracking, and document management.',
      dueDate: new Date('2026-12-12T00:00:00.000Z'),
      status: MilestoneStatus.IN_PROGRESS,
      ownerId: managerId,
      orderIndex: 2,
    },
    {
      projectId: erpProject.id,
      title: 'Employee Workspace & UAT Sign-off',
      description: 'Full organization rollout and user acceptance sign-off.',
      dueDate: new Date('2026-12-28T00:00:00.000Z'),
      status: MilestoneStatus.PENDING,
      ownerId: seniorId,
      orderIndex: 3,
    },
    {
      projectId: hrProject.id,
      title: 'Automated Provisioning Live',
      description: 'All new hires provisioned automatically on Day 1.',
      dueDate: new Date('2026-10-10T00:00:00.000Z'),
      completedAt: new Date('2026-10-10T12:00:00.000Z'),
      status: MilestoneStatus.COMPLETED,
      ownerId: hrManagerId,
      orderIndex: 1,
    },
  ];
  for (const ms of milestonesSeed) {
    const existing = await prisma.projectMilestone.findFirst({
      where: { projectId: ms.projectId, title: ms.title },
    });
    if (!existing) {
      await prisma.projectMilestone.create({ data: ms });
    }
  }

  // Project Audit Logs
  const projectAuditSeed = [
    {
      projectId: erpProject.id,
      actorId: managerId,
      action: 'PROJECT_CREATED',
      fromStatus: null,
      toStatus: ProjectStatus.DRAFT,
      reason: 'Initial project charter drafted',
    },
    {
      projectId: erpProject.id,
      actorId: managerId,
      action: 'STATUS_CHANGED',
      fromStatus: ProjectStatus.PENDING_APPROVAL,
      toStatus: ProjectStatus.ACTIVE,
      reason: 'Approved by Engineering Department Head',
    },
    {
      projectId: itSecProject.id,
      actorId: managerId,
      action: 'STATUS_CHANGED',
      fromStatus: ProjectStatus.DRAFT,
      toStatus: ProjectStatus.PLANNING,
      reason: 'Security scope and milestones defined',
    },
    {
      projectId: itSecProject.id,
      actorId: managerId,
      action: 'SUBMITTED_FOR_APPROVAL',
      fromStatus: ProjectStatus.PLANNING,
      toStatus: ProjectStatus.PENDING_APPROVAL,
      reason: 'Submitted to IT Department Head and Sponsor for approval',
    },
    {
      projectId: hrProject.id,
      actorId: hrManagerId,
      action: 'PROJECT_COMPLETED',
      fromStatus: ProjectStatus.TESTING_REVIEW,
      toStatus: ProjectStatus.COMPLETED,
      reason: 'All onboarding automation milestones verified in production',
    },
  ];
  for (const log of projectAuditSeed) {
    const existing = await prisma.projectAuditLog.findFirst({
      where: {
        projectId: log.projectId,
        action: log.action,
        toStatus: log.toStatus,
      },
    });
    if (!existing) {
      await prisma.projectAuditLog.create({ data: log });
    }
  }

  // 4. Project Teams & Members
  const coreApiTeam = await prisma.projectTeam.upsert({
    where: { projectId_code: { projectId: erpProject.id, code: 'CORE-API' } },
    update: {
      name: 'Core API & Workflow Team',
      description: 'Backend APIs, Prisma data layer, and workflow enforcement.',
      headId: teamLeadId,
      status: TeamStatus.ACTIVE,
      objectives: 'Deliver secure, well-tested REST endpoints and RBAC policies.',
      weeklyCapacityHours: 120,
    },
    create: {
      projectId: erpProject.id,
      name: 'Core API & Workflow Team',
      code: 'CORE-API',
      description: 'Backend APIs, Prisma data layer, and workflow enforcement.',
      headId: teamLeadId,
      status: TeamStatus.ACTIVE,
      objectives: 'Deliver secure, well-tested REST endpoints and RBAC policies.',
      weeklyCapacityHours: 120,
    },
  });

  const webUiTeam = await prisma.projectTeam.upsert({
    where: { projectId_code: { projectId: erpProject.id, code: 'WEB-UI' } },
    update: {
      name: 'Web Workspace UI Team',
      description: 'React dashboards, Kanban boards, and employee workspace.',
      headId: seniorId,
      status: TeamStatus.ACTIVE,
      objectives: 'Ship responsive, accessible interfaces across all work views.',
      weeklyCapacityHours: 100,
    },
    create: {
      projectId: erpProject.id,
      name: 'Web Workspace UI Team',
      code: 'WEB-UI',
      description: 'React dashboards, Kanban boards, and employee workspace.',
      headId: seniorId,
      status: TeamStatus.ACTIVE,
      objectives: 'Ship responsive, accessible interfaces across all work views.',
      weeklyCapacityHours: 100,
    },
  });

  const growthTeam = await prisma.projectTeam.upsert({
    where: { projectId_code: { projectId: mktProject.id, code: 'GROWTH-OPS' } },
    update: {
      name: 'Growth Operations Team',
      description: 'Campaign execution, analytics, and launch assets.',
      headId: teamLeadId,
      status: TeamStatus.ACTIVE,
      objectives: 'Prepare Q4 campaign landing pages and attribution tracking.',
      weeklyCapacityHours: 60,
    },
    create: {
      projectId: mktProject.id,
      name: 'Growth Operations Team',
      code: 'GROWTH-OPS',
      description: 'Campaign execution, analytics, and launch assets.',
      headId: teamLeadId,
      status: TeamStatus.ACTIVE,
      objectives: 'Prepare Q4 campaign landing pages and attribution tracking.',
      weeklyCapacityHours: 60,
    },
  });

  const teamMembersSeed = [
    { teamId: coreApiTeam.id, projectId: erpProject.id, userId: teamLeadId, roleInTeam: 'TEAM_HEAD', allocationPercent: 60, weeklyCapacityHours: 24 },
    { teamId: coreApiTeam.id, projectId: erpProject.id, userId: seniorId, roleInTeam: 'BACKEND_LEAD', allocationPercent: 50, weeklyCapacityHours: 20 },
    { teamId: coreApiTeam.id, projectId: erpProject.id, userId: juniorId, roleInTeam: 'ENGINEER', allocationPercent: 80, weeklyCapacityHours: 32 },
    { teamId: webUiTeam.id, projectId: erpProject.id, userId: seniorId, roleInTeam: 'TEAM_HEAD', allocationPercent: 50, weeklyCapacityHours: 20 },
    { teamId: webUiTeam.id, projectId: erpProject.id, userId: associateId, roleInTeam: 'FRONTEND_DEV', allocationPercent: 100, weeklyCapacityHours: 40 },
    { teamId: webUiTeam.id, projectId: erpProject.id, userId: traineeId, roleInTeam: 'TRAINEE_DEV', allocationPercent: 75, weeklyCapacityHours: 30 },
    { teamId: growthTeam.id, projectId: mktProject.id, userId: teamLeadId, roleInTeam: 'TEAM_HEAD', allocationPercent: 25, weeklyCapacityHours: 10 },
    { teamId: growthTeam.id, projectId: mktProject.id, userId: associateId, roleInTeam: 'CONTENT_SUPPORT', allocationPercent: 20, weeklyCapacityHours: 8 },
  ];

  for (const tm of teamMembersSeed) {
    await prisma.projectTeamMember.upsert({
      where: { teamId_userId: { teamId: tm.teamId, userId: tm.userId } },
      update: {
        roleInTeam: tm.roleInTeam,
        allocationPercent: tm.allocationPercent,
        weeklyCapacityHours: tm.weeklyCapacityHours,
        isActive: true,
      },
      create: {
        teamId: tm.teamId,
        userId: tm.userId,
        roleInTeam: tm.roleInTeam,
        allocationPercent: tm.allocationPercent,
        weeklyCapacityHours: tm.weeklyCapacityHours,
        isActive: true,
      },
    });

    await prisma.projectMember.upsert({
      where: { projectId_userId: { projectId: tm.projectId, userId: tm.userId } },
      update: { role: tm.roleInTeam },
      create: { projectId: tm.projectId, userId: tm.userId, role: tm.roleInTeam },
    });
  }

  // Labels
  const labelsSeed = [
    { projectId: erpProject.id, name: 'Backend', color: '#2563eb' },
    { projectId: erpProject.id, name: 'Frontend', color: '#8b5cf6' },
    { projectId: erpProject.id, name: 'Security', color: '#dc2626' },
    { projectId: erpProject.id, name: 'UX Polish', color: '#10b981' },
  ];
  const labelMap = new Map<string, string>();
  for (const lbl of labelsSeed) {
    let existing = await prisma.workLabel.findFirst({
      where: { projectId: lbl.projectId, name: lbl.name },
    });
    if (!existing) {
      existing = await prisma.workLabel.create({ data: lbl });
    }
    labelMap.set(lbl.name, existing.id);
  }

  // 5. Tasks & Subtasks
  const erpTasksSeed = [
    {
      taskCode: 'ERP-101',
      name: 'Implement Project Lifecycle Approval API',
      description: 'Enforce Draft -> Planning -> Approval -> Active state transitions and audit records.',
      teamId: coreApiTeam.id,
      assigneeId: seniorId,
      reporterId: teamLeadId,
      reviewerId: teamLeadId,
      priority: WorkPriority.HIGH,
      status: TaskStatus.COMPLETED,
      startDate: new Date('2026-11-10T00:00:00.000Z'),
      dueDate: new Date('2026-11-25T00:00:00.000Z'),
      completedAt: new Date('2026-11-24T15:30:00.000Z'),
      estimatedHours: 16,
      actualHours: 14.5,
      progressPercent: 100,
    },
    {
      taskCode: 'ERP-102',
      name: 'Build Team Workload & Capacity Aggregator',
      description: 'Calculate per-member capacity vs assigned task hours and surface over-allocation.',
      teamId: coreApiTeam.id,
      assigneeId: juniorId,
      reporterId: teamLeadId,
      reviewerId: seniorId,
      priority: WorkPriority.CRITICAL,
      status: TaskStatus.IN_PROGRESS,
      startDate: new Date('2026-11-26T00:00:00.000Z'),
      dueDate: new Date('2026-12-06T00:00:00.000Z'),
      estimatedHours: 20,
      actualHours: 9.5,
      progressPercent: 50,
    },
    {
      taskCode: 'ERP-103',
      name: 'Design Personal Workspace Dashboard',
      description: 'Employee dashboard with My Tasks, My Subtasks, My Projects, and My Teams.',
      teamId: webUiTeam.id,
      assigneeId: associateId,
      reporterId: seniorId,
      reviewerId: seniorId,
      priority: WorkPriority.HIGH,
      status: TaskStatus.IN_REVIEW,
      startDate: new Date('2026-11-22T00:00:00.000Z'),
      dueDate: new Date('2026-12-03T00:00:00.000Z'),
      estimatedHours: 14,
      actualHours: 13,
      progressPercent: 90,
    },
    {
      taskCode: 'ERP-104',
      name: 'Configure SSO Callback Redirect Rules',
      description: 'Wait on IT perimeter certificate renewal before completing OAuth test run.',
      teamId: coreApiTeam.id,
      assigneeId: juniorId,
      reporterId: managerId,
      reviewerId: teamLeadId,
      priority: WorkPriority.MEDIUM,
      status: TaskStatus.BLOCKED,
      blockedReason: 'Waiting on IT Security approval for IT-SEC-01 sandbox certificate.',
      startDate: new Date('2026-11-28T00:00:00.000Z'),
      dueDate: new Date('2026-12-01T00:00:00.000Z'),
      estimatedHours: 8,
      actualHours: 2,
      progressPercent: 20,
    },
    {
      taskCode: 'ERP-105',
      name: 'Create Kanban Drag-and-Drop Column Cards',
      description: 'Build accessible task cards with priority badges and due date indicators.',
      teamId: webUiTeam.id,
      assigneeId: traineeId,
      reporterId: seniorId,
      reviewerId: associateId,
      priority: WorkPriority.MEDIUM,
      status: TaskStatus.TO_DO,
      startDate: new Date('2026-12-03T00:00:00.000Z'),
      dueDate: new Date('2026-12-10T00:00:00.000Z'),
      estimatedHours: 10,
      actualHours: 0,
      progressPercent: 0,
    },
    {
      taskCode: 'ERP-106',
      name: 'Export Department & Project CSV Reports',
      description: 'Add printable summary and CSV export for Department Heads and PMs.',
      teamId: webUiTeam.id,
      assigneeId: associateId,
      reporterId: managerId,
      reviewerId: seniorId,
      priority: WorkPriority.LOW,
      status: TaskStatus.BACKLOG,
      startDate: new Date('2026-12-12T00:00:00.000Z'),
      dueDate: new Date('2026-12-20T00:00:00.000Z'),
      estimatedHours: 6,
      actualHours: 0,
      progressPercent: 0,
    },
  ];

  const taskByCode = new Map<string, string>();
  for (const t of erpTasksSeed) {
    const taskRecord = await prisma.projectTask.upsert({
      where: { projectId_taskCode: { projectId: erpProject.id, taskCode: t.taskCode } },
      update: {
        name: t.name,
        description: t.description,
        teamId: t.teamId,
        assigneeId: t.assigneeId,
        reporterId: t.reporterId,
        reviewerId: t.reviewerId,
        priority: t.priority,
        status: t.status,
        blockedReason: t.blockedReason ?? null,
        startDate: t.startDate,
        dueDate: t.dueDate,
        completedAt: t.completedAt ?? null,
        estimatedHours: t.estimatedHours,
        actualHours: t.actualHours,
        progressPercent: t.progressPercent,
        isBillable: true,
        isActive: true,
      },
      create: {
        projectId: erpProject.id,
        taskCode: t.taskCode,
        name: t.name,
        description: t.description,
        teamId: t.teamId,
        assigneeId: t.assigneeId,
        reporterId: t.reporterId,
        reviewerId: t.reviewerId,
        priority: t.priority,
        status: t.status,
        blockedReason: t.blockedReason ?? null,
        startDate: t.startDate,
        dueDate: t.dueDate,
        completedAt: t.completedAt ?? null,
        estimatedHours: t.estimatedHours,
        actualHours: t.actualHours,
        progressPercent: t.progressPercent,
        isBillable: true,
        isActive: true,
      },
    });
    taskByCode.set(t.taskCode, taskRecord.id);
  }

  // Subtasks under ERP-102
  const erp102Id = taskByCode.get('ERP-102')!;
  const erp101Id = taskByCode.get('ERP-101')!;
  const erp103Id = taskByCode.get('ERP-103')!;

  const subtasksSeed = [
    {
      taskCode: 'ERP-102-A',
      parentTaskId: erp102Id,
      name: 'Query active allocation percentages across projects',
      teamId: coreApiTeam.id,
      assigneeId: juniorId,
      reporterId: teamLeadId,
      reviewerId: seniorId,
      priority: WorkPriority.HIGH,
      status: TaskStatus.COMPLETED,
      dueDate: new Date('2026-12-01T00:00:00.000Z'),
      completedAt: new Date('2026-11-30T17:00:00.000Z'),
      estimatedHours: 8,
      actualHours: 6.5,
      progressPercent: 100,
    },
    {
      taskCode: 'ERP-102-B',
      parentTaskId: erp102Id,
      name: 'Compute overdue & remaining hours per team member',
      teamId: coreApiTeam.id,
      assigneeId: juniorId,
      reporterId: teamLeadId,
      reviewerId: seniorId,
      priority: WorkPriority.HIGH,
      status: TaskStatus.IN_PROGRESS,
      dueDate: new Date('2026-12-05T00:00:00.000Z'),
      estimatedHours: 12,
      actualHours: 3,
      progressPercent: 25,
    },
  ];
  for (const sub of subtasksSeed) {
    await prisma.projectTask.upsert({
      where: { projectId_taskCode: { projectId: erpProject.id, taskCode: sub.taskCode } },
      update: {
        parentTaskId: sub.parentTaskId,
        name: sub.name,
        teamId: sub.teamId,
        assigneeId: sub.assigneeId,
        reporterId: sub.reporterId,
        reviewerId: sub.reviewerId,
        priority: sub.priority,
        status: sub.status,
        dueDate: sub.dueDate,
        completedAt: sub.completedAt ?? null,
        estimatedHours: sub.estimatedHours,
        actualHours: sub.actualHours,
        progressPercent: sub.progressPercent,
        isBillable: true,
        isActive: true,
      },
      create: {
        projectId: erpProject.id,
        parentTaskId: sub.parentTaskId,
        taskCode: sub.taskCode,
        name: sub.name,
        teamId: sub.teamId,
        assigneeId: sub.assigneeId,
        reporterId: sub.reporterId,
        reviewerId: sub.reviewerId,
        priority: sub.priority,
        status: sub.status,
        dueDate: sub.dueDate,
        completedAt: sub.completedAt ?? null,
        estimatedHours: sub.estimatedHours,
        actualHours: sub.actualHours,
        progressPercent: sub.progressPercent,
        isBillable: true,
        isActive: true,
      },
    });
  }

  // Planning tasks in MKT-Q4 & Completed task in HR-ONB-26
  await prisma.projectTask.upsert({
    where: { projectId_taskCode: { projectId: mktProject.id, taskCode: 'MKT-101' } },
    update: {},
    create: {
      projectId: mktProject.id,
      teamId: growthTeam.id,
      taskCode: 'MKT-101',
      name: 'Finalize Q4 Campaign Messaging Brief',
      assigneeId: associateId,
      reporterId: teamLeadId,
      reviewerId: hrManagerId,
      priority: WorkPriority.MEDIUM,
      status: TaskStatus.TO_DO,
      dueDate: new Date('2026-12-15T00:00:00.000Z'),
      estimatedHours: 8,
      isBillable: false,
    },
  });

  await prisma.projectTask.upsert({
    where: { projectId_taskCode: { projectId: hrProject.id, taskCode: 'HR-101' } },
    update: {},
    create: {
      projectId: hrProject.id,
      taskCode: 'HR-101',
      name: 'Publish Automated Welcome Kit Workflow',
      assigneeId: hrManagerId,
      reporterId: adminId,
      reviewerId: adminId,
      priority: WorkPriority.MEDIUM,
      status: TaskStatus.COMPLETED,
      completedAt: new Date('2026-10-10T11:00:00.000Z'),
      estimatedHours: 12,
      actualHours: 11,
      progressPercent: 100,
      isBillable: false,
    },
  });

  // Dependency: ERP-103 depends on ERP-101 (completed)
  await prisma.taskDependency.upsert({
    where: {
      taskId_dependsOnTaskId: { taskId: erp103Id, dependsOnTaskId: erp101Id },
    },
    update: { type: TaskDependencyType.BLOCKS },
    create: {
      taskId: erp103Id,
      dependsOnTaskId: erp101Id,
      type: TaskDependencyType.BLOCKS,
    },
  });

  // Task Participants (Collaborator & Watcher)
  const participantSeeds = [
    { taskId: erp102Id, userId: seniorId, role: TaskParticipantRole.COLLABORATOR, addedById: teamLeadId },
    { taskId: erp102Id, userId: managerId, role: TaskParticipantRole.WATCHER, addedById: teamLeadId },
    { taskId: erp103Id, userId: traineeId, role: TaskParticipantRole.COLLABORATOR, addedById: seniorId },
  ];
  for (const p of participantSeeds) {
    await prisma.taskParticipant.upsert({
      where: { taskId_userId_role: { taskId: p.taskId, userId: p.userId, role: p.role } },
      update: {},
      create: p,
    });
  }

  // Task Labels
  const backendLabelId = labelMap.get('Backend');
  const frontendLabelId = labelMap.get('Frontend');
  if (backendLabelId) {
    await prisma.taskLabel.upsert({
      where: { taskId_labelId: { taskId: erp102Id, labelId: backendLabelId } },
      update: {},
      create: { taskId: erp102Id, labelId: backendLabelId },
    });
  }
  if (frontendLabelId) {
    await prisma.taskLabel.upsert({
      where: { taskId_labelId: { taskId: erp103Id, labelId: frontendLabelId } },
      update: {},
      create: { taskId: erp103Id, labelId: frontendLabelId },
    });
  }

  // Task Comment & Audit Log
  const existingComment = await prisma.taskComment.findFirst({
    where: { taskId: erp103Id, authorId: associateId },
  });
  if (!existingComment) {
    await prisma.taskComment.create({
      data: {
        taskId: erp103Id,
        authorId: associateId,
        body: 'Personal workspace KPI cards and task filters are ready for review.',
        isReviewNote: true,
      },
    });
  }

  const existingTaskAudit = await prisma.taskAuditLog.findFirst({
    where: { taskId: erp101Id, action: 'STATUS_CHANGED' },
  });
  if (!existingTaskAudit) {
    await prisma.taskAuditLog.create({
      data: {
        taskId: erp101Id,
        actorId: teamLeadId,
        action: 'STATUS_CHANGED',
        fromValueJson: { status: TaskStatus.IN_REVIEW },
        toValueJson: { status: TaskStatus.COMPLETED },
        comment: 'Approved lifecycle transition tests and audit logging.',
      },
    });
  }

  // Team Progress Report & Activity Log
  const existingReport = await prisma.teamProgressReport.findFirst({
    where: {
      teamId: coreApiTeam.id,
      periodStart: new Date('2026-11-24T00:00:00.000Z'),
    },
  });
  if (!existingReport) {
    await prisma.teamProgressReport.create({
      data: {
        teamId: coreApiTeam.id,
        projectId: erpProject.id,
        submittedById: teamLeadId,
        periodStart: new Date('2026-11-24T00:00:00.000Z'),
        periodEnd: new Date('2026-11-30T00:00:00.000Z'),
        ragStatus: RagStatus.AMBER,
        summary: 'Lifecycle API shipped; workload aggregator is 50% complete. One SSO task blocked on IT cert.',
        accomplishments: 'Completed ERP-101 with full unit test coverage.',
        blockers: 'ERP-104 waiting on IT-SEC-01 approval.',
        nextSteps: 'Finish ERP-102-B and verify team timesheet metrics.',
        snapshotMetricsJson: { completedTasks: 2, inProgressTasks: 2, blockedTasks: 1 },
      },
    });
  }

  const existingTeamActivity = await prisma.teamActivityLog.findFirst({
    where: { teamId: coreApiTeam.id, action: 'TEAM_CREATED' },
  });
  if (!existingTeamActivity) {
    await prisma.teamActivityLog.create({
      data: {
        teamId: coreApiTeam.id,
        actorId: managerId,
        action: 'TEAM_CREATED',
        detailsJson: { teamCode: 'CORE-API', headId: teamLeadId },
      },
    });
  }

  // ─── Sri Lanka (LK) Country Pack: Finance Settings, GL Accounts & Statutory Rules ───
  await prisma.financeSetting.upsert({
    where: { code: 'DEFAULT' },
    update: {},
    create: {
      code: 'DEFAULT',
      countryCode: 'LK',
      baseCurrency: 'LKR',
      fiscalYearStartMonth: 4,
      statutoryRounding: StatutoryRoundingMode.TWO_DECIMALS,
      isCustomized: false,
    },
  });

  const lkAccounts: Array<{
    code: string;
    name: string;
    accountType: AccountType;
    subType: string;
    description: string;
  }> = [
    {
      code: '5100',
      name: 'Salary & Wages Expense',
      accountType: AccountType.EXPENSE,
      subType: 'PAYROLL_EXPENSE',
      description: 'Gross employee salary and allowance expense.',
    },
    {
      code: '5110',
      name: 'EPF Employer Expense',
      accountType: AccountType.EXPENSE,
      subType: 'PAYROLL_EXPENSE',
      description: 'Employer 12% EPF contribution expense.',
    },
    {
      code: '5120',
      name: 'ETF Employer Expense',
      accountType: AccountType.EXPENSE,
      subType: 'PAYROLL_EXPENSE',
      description: 'Employer 3% ETF contribution expense.',
    },
    {
      code: '2100',
      name: 'Net Salary Payable',
      accountType: AccountType.LIABILITY,
      subType: 'PAYROLL_LIABILITY',
      description: 'Net employee salaries payable prior to bank disbursement.',
    },
    {
      code: '2110',
      name: 'EPF Payable',
      accountType: AccountType.LIABILITY,
      subType: 'PAYROLL_LIABILITY',
      description: 'Combined Employee (8%) + Employer (12%) EPF payable to Central Bank / Labour Dept.',
    },
    {
      code: '2120',
      name: 'ETF Payable',
      accountType: AccountType.LIABILITY,
      subType: 'PAYROLL_LIABILITY',
      description: 'Employer 3% ETF payable to ETF Board.',
    },
    {
      code: '2130',
      name: 'APIT Payable',
      accountType: AccountType.LIABILITY,
      subType: 'PAYROLL_LIABILITY',
      description: 'Advance Personal Income Tax (APIT) deducted from payroll, payable to IRD.',
    },
    {
      code: '2200',
      name: 'VAT Output Payable',
      accountType: AccountType.LIABILITY,
      subType: 'TAX_PAYABLE',
      description: 'Indirect sales tax payable (kept separate from payroll mapping).',
    },
    {
      code: '1200',
      name: 'VAT Input Receivable',
      accountType: AccountType.ASSET,
      subType: 'TAX_RECEIVABLE',
      description: 'Recoverable input VAT on vendor purchases (kept separate from payroll mapping).',
    },
    {
      code: '2210',
      name: 'SSCL Payable',
      accountType: AccountType.LIABILITY,
      subType: 'TAX_PAYABLE',
      description: 'Social Security Contribution Levy payable (kept separate from payroll mapping).',
    },
  ];

  const accountByCode = new Map<string, string>();
  for (const acc of lkAccounts) {
    const saved = await prisma.glAccount.upsert({
      where: { code: acc.code },
      update: {},
      create: {
        ...acc,
        currency: 'LKR',
        countryPackCode: 'LK',
        isSystemDefault: true,
        isActive: true,
      },
    });
    accountByCode.set(acc.code, saved.id);
  }

  const apitSlabSet = await prisma.taxSlabSet.findUnique({
    where: { name: 'Sri Lanka APIT Table 01 (2025/2026)' },
  });

  const lkRules = [
    {
      ruleCode: 'LK_EPF_EMPLOYEE',
      name: 'EPF Employee Contribution (8%)',
      ruleType: StatutoryRuleType.EPF_EMPLOYEE,
      isPayrollMapped: true,
      ratePercent: 8.0,
      taxSlabSetId: null,
      calculationBase: 'EPF_ETF_LIABLE_COMPONENTS',
      effectiveFrom: new Date('2025-04-01T00:00:00.000Z'),
      debitAccountId: null,
      creditAccountId: accountByCode.get('2110') ?? null,
      disclaimerNote: 'Default LK rate (8% employee deduction, credited to EPF Payable). Verify with Labour Department / accountant.',
    },
    {
      ruleCode: 'LK_EPF_EMPLOYER',
      name: 'EPF Employer Contribution (12%)',
      ruleType: StatutoryRuleType.EPF_EMPLOYER,
      isPayrollMapped: true,
      ratePercent: 12.0,
      taxSlabSetId: null,
      calculationBase: 'EPF_ETF_LIABLE_COMPONENTS',
      effectiveFrom: new Date('2025-04-01T00:00:00.000Z'),
      debitAccountId: accountByCode.get('5110') ?? null,
      creditAccountId: accountByCode.get('2110') ?? null,
      disclaimerNote: 'Default LK rate (12% employer expense, credited to EPF Payable). Verify with Labour Department / accountant.',
    },
    {
      ruleCode: 'LK_ETF_EMPLOYER',
      name: 'ETF Employer Contribution (3%)',
      ruleType: StatutoryRuleType.ETF_EMPLOYER,
      isPayrollMapped: true,
      ratePercent: 3.0,
      taxSlabSetId: null,
      calculationBase: 'EPF_ETF_LIABLE_COMPONENTS',
      effectiveFrom: new Date('2025-04-01T00:00:00.000Z'),
      debitAccountId: accountByCode.get('5120') ?? null,
      creditAccountId: accountByCode.get('2120') ?? null,
      disclaimerNote: 'Default LK rate (3% employer expense, credited to ETF Payable). Verify with ETF Board / accountant.',
    },
    {
      ruleCode: 'LK_APIT_PRIMARY',
      name: 'APIT Monthly Income Tax (Slab Table)',
      ruleType: StatutoryRuleType.APIT,
      isPayrollMapped: true,
      ratePercent: null,
      taxSlabSetId: apitSlabSet?.id ?? null,
      calculationBase: 'TAXABLE_COMPONENTS',
      effectiveFrom: new Date('2025-04-01T00:00:00.000Z'),
      debitAccountId: null,
      creditAccountId: accountByCode.get('2130') ?? null,
      disclaimerNote: 'Default LK APIT effective-dated slab table, credited to APIT Payable. Verify with IRD / accountant.',
    },
    {
      ruleCode: 'LK_VAT_STANDARD',
      name: 'Value Added Tax (VAT 18%)',
      ruleType: StatutoryRuleType.VAT,
      isPayrollMapped: false,
      ratePercent: 18.0,
      taxSlabSetId: null,
      calculationBase: 'INVOICE_NET',
      effectiveFrom: new Date('2025-04-01T00:00:00.000Z'),
      debitAccountId: null,
      creditAccountId: accountByCode.get('2200') ?? null,
      disclaimerNote: 'Sales/purchase tax only — excluded from payroll GL mapping. Verify with IRD.',
    },
    {
      ruleCode: 'LK_SSCL_STANDARD',
      name: 'Social Security Contribution Levy (SSCL 2.5%)',
      ruleType: StatutoryRuleType.SSCL,
      isPayrollMapped: false,
      ratePercent: 2.5,
      taxSlabSetId: null,
      calculationBase: 'TURNOVER_NET',
      effectiveFrom: new Date('2025-04-01T00:00:00.000Z'),
      debitAccountId: null,
      creditAccountId: accountByCode.get('2210') ?? null,
      disclaimerNote: 'Turnover tax only — excluded from payroll GL mapping. Verify with IRD.',
    },
  ];

  for (const rule of lkRules) {
    await prisma.statutoryRule.upsert({
      where: { ruleCode: rule.ruleCode },
      update: {},
      create: {
        countryCode: 'LK',
        ruleCode: rule.ruleCode,
        name: rule.name,
        ruleType: rule.ruleType,
        isPayrollMapped: rule.isPayrollMapped,
        ratePercent: rule.ratePercent,
        taxSlabSetId: rule.taxSlabSetId,
        calculationBase: rule.calculationBase,
        effectiveFrom: rule.effectiveFrom,
        roundingMode: StatutoryRoundingMode.TWO_DECIMALS,
        debitAccountId: rule.debitAccountId,
        creditAccountId: rule.creditAccountId,
        isDefault: true,
        isCustomized: false,
        isLocked: false,
        defaultSnapshotJson: {
          ratePercent: rule.ratePercent,
          calculationBase: rule.calculationBase,
          isPayrollMapped: rule.isPayrollMapped,
        },
        disclaimerNote: rule.disclaimerNote,
        isActive: true,
      },
    });
  }

  // Mark trainee/junior sample profile on probation for realistic HR Overview metrics
  await prisma.userProfile.updateMany({
    where: { user: { designation: { code: 'TRAINEE' } } },
    data: {
      employmentStatus: EmploymentStatus.PROBATION,
      probationEndDate: new Date('2027-01-31T00:00:00.000Z'),
    },
  });

  // ─── Phase 2 & 3 Seed: Fiscal Period, Cost Centres, Budgets, Expense Categories & Matrix ───
  await prisma.fiscalPeriod.upsert({
    where: { code: '2026-12' },
    update: {},
    create: {
      code: '2026-12',
      name: 'December 2026',
      startDate: new Date('2026-12-01T00:00:00.000Z'),
      endDate: new Date('2026-12-31T00:00:00.000Z'),
      status: FiscalPeriodStatus.OPEN,
    },
  });

  const allDepts = await prisma.department.findMany({ select: { id: true, code: true, name: true, branchLocation: true } });
  const deptByCode = new Map(allDepts.map((d) => [d.code, d]));

  const costCentersSeed = [
    { code: 'CC-IT-100', name: 'IT Department Operations', deptCode: 'IT', branchLocation: 'HQ - Floor 3' },
    { code: 'CC-HR-030', name: 'HR & People Operations', deptCode: 'HR', branchLocation: 'HQ - Floor 2' },
    { code: 'CC-FIN-040', name: 'Finance & Payroll', deptCode: 'FIN', branchLocation: 'HQ - Floor 2' },
    { code: 'CC-ENG-050', name: 'Software Engineering', deptCode: 'ENG', branchLocation: 'HQ - Floor 4' },
    { code: 'CC-MKT-060', name: 'Marketing Operations', deptCode: 'MKT', branchLocation: 'HQ - Floor 1' },
    { code: 'CC-COL-BR', name: 'Colombo Branch', deptCode: null, branchLocation: 'Colombo' },
    { code: 'CC-JAF-BR', name: 'Jaffna Branch', deptCode: null, branchLocation: 'Jaffna' },
  ];

  const ccByCode = new Map<string, string>();
  for (const cc of costCentersSeed) {
    const saved = await prisma.costCenter.upsert({
      where: { code: cc.code },
      update: {},
      create: {
        code: cc.code,
        name: cc.name,
        departmentId: cc.deptCode ? deptByCode.get(cc.deptCode)?.id ?? null : null,
        branchLocation: cc.branchLocation,
        isActive: true,
      },
    });
    ccByCode.set(cc.code, saved.id);
  }

  const budgetsSeed = [
    {
      code: 'BUD-2026-IT',
      name: 'IT Department Annual Budget 2026',
      deptCode: 'IT',
      ccCode: 'CC-IT-100',
      approvedAmount: 15000000,
      actualAmount: 9000000,
      committedAmount: 2250000,
    },
    {
      code: 'BUD-2026-HR',
      name: 'HR Department Annual Budget 2026',
      deptCode: 'HR',
      ccCode: 'CC-HR-030',
      approvedAmount: 5000000,
      actualAmount: 3000000,
      committedAmount: 0,
    },
    {
      code: 'BUD-2026-FIN',
      name: 'Finance Department Annual Budget 2026',
      deptCode: 'FIN',
      ccCode: 'CC-FIN-040',
      approvedAmount: 4000000,
      actualAmount: 2000000,
      committedAmount: 0,
    },
    {
      code: 'BUD-2026-MKT',
      name: 'Marketing Annual Budget 2026',
      deptCode: 'MKT',
      ccCode: 'CC-MKT-060',
      approvedAmount: 8000000,
      actualAmount: 6000000,
      committedAmount: 0,
    },
  ];

  for (const b of budgetsSeed) {
    await prisma.budget.upsert({
      where: { code: b.code },
      update: {},
      create: {
        code: b.code,
        name: b.name,
        fiscalYear: 2026,
        periodType: BudgetPeriodType.ANNUAL,
        scopeType: BudgetScopeType.DEPARTMENT,
        departmentId: deptByCode.get(b.deptCode)?.id ?? null,
        costCenterId: ccByCode.get(b.ccCode) ?? null,
        currency: 'LKR',
        approvedAmount: b.approvedAmount,
        actualAmount: b.actualAmount,
        committedAmount: b.committedAmount,
        status: BudgetStatus.APPROVED,
      },
    });
  }

  const categoriesSeed = [
    { code: 'TRAVEL', name: 'Bus / Intercity Travel', glAccountCode: '6110', requiresItApproval: false },
    { code: 'HOTEL', name: 'Hotel & Lodging', glAccountCode: '6120', requiresItApproval: false },
    { code: 'MEALS', name: 'Meals & Subsistence', glAccountCode: '6130', requiresItApproval: false },
    { code: 'LOCAL_TRANS', name: 'Local Transportation', glAccountCode: '6140', requiresItApproval: false },
    { code: 'SOFTWARE', name: 'Software & SaaS', glAccountCode: '6200', requiresItApproval: true },
    { code: 'SUPPLIES', name: 'Office Supplies', glAccountCode: '6300', requiresItApproval: false },
  ];

  const catByCode = new Map<string, string>();
  for (const c of categoriesSeed) {
    const saved = await prisma.expenseCategory.upsert({
      where: { code: c.code },
      update: {},
      create: c,
    });
    catByCode.set(c.code, saved.id);
  }

  const matrixSeed = [
    {
      name: 'Tier 1: Up to LKR 10,000 (Manager Review)',
      minAmount: 0,
      maxAmount: 10000,
      requiredStages: ['MANAGER_REVIEW'],
      priority: 10,
    },
    {
      name: 'Tier 2: LKR 10,001 - 50,000 (Manager + Dept Head)',
      minAmount: 10001,
      maxAmount: 50000,
      requiredStages: ['MANAGER_REVIEW', 'DEPT_APPROVAL'],
      priority: 20,
    },
    {
      name: 'Tier 3: LKR 50,001 - 250,000 (Dept Head + Finance)',
      minAmount: 50001,
      maxAmount: 250000,
      requiredStages: ['DEPT_APPROVAL', 'FINANCE_REVIEW'],
      priority: 30,
    },
    {
      name: 'Tier 4: Above LKR 250,000 (Dept Head + Finance + Mgmt)',
      minAmount: 250001,
      maxAmount: null,
      requiredStages: ['DEPT_APPROVAL', 'FINANCE_REVIEW'],
      priority: 40,
    },
  ];

  for (const m of matrixSeed) {
    await prisma.approvalMatrixRule.upsert({
      where: { name: m.name },
      update: {},
      create: m,
    });
  }

  // Sample Jaffna -> Colombo Expense Claim
  const seniorUser = await prisma.user.findUnique({ where: { email: 'senior@hrm.dev' } });
  if (seniorUser) {
    const existingClaim = await prisma.expenseClaim.findUnique({ where: { claimNumber: 'EXP-2026-0001' } });
    if (!existingClaim) {
      await prisma.expenseClaim.create({
        data: {
          claimNumber: 'EXP-2026-0001',
          employeeId: seniorUser.id,
          departmentId: seniorUser.departmentId,
          costCenterId: ccByCode.get('CC-JAF-BR') ?? null,
          tripReference: 'TRIP-JAF-CMB-01',
          purpose: 'Jaffna to Colombo Client & Architecture Meeting',
          justification: 'Quarterly technical alignment at Colombo HQ.',
          expensePeriodStart: new Date('2026-12-01T00:00:00.000Z'),
          expensePeriodEnd: new Date('2026-12-02T00:00:00.000Z'),
          currency: 'LKR',
          exchangeRate: 1,
          totalAmount: 21000,
          baseAmount: 21000,
          status: ExpenseClaimStatus.FINANCE_REVIEW,
          submittedAt: new Date('2026-12-03T09:00:00.000Z'),
          items: {
            create: [
              {
                categoryId: catByCode.get('TRAVEL')!,
                description: 'Bus / Intercity Transport (Jaffna -> Colombo)',
                transactionDate: new Date('2026-12-01T00:00:00.000Z'),
                amount: 4000,
                merchant: 'SLTB Express',
                paymentMethod: 'PERSONAL_CASH',
              },
              {
                categoryId: catByCode.get('HOTEL')!,
                description: 'Hotel overnight stay in Colombo',
                transactionDate: new Date('2026-12-01T00:00:00.000Z'),
                amount: 12000,
                merchant: 'Colombo City Hotel',
                paymentMethod: 'PERSONAL_CARD',
              },
              {
                categoryId: catByCode.get('MEALS')!,
                description: 'Meals during 2-day meeting',
                transactionDate: new Date('2026-12-02T00:00:00.000Z'),
                amount: 3000,
                merchant: 'Cafe Colombo',
                paymentMethod: 'PERSONAL_CASH',
              },
              {
                categoryId: catByCode.get('LOCAL_TRANS')!,
                description: 'Local transportation in Colombo',
                transactionDate: new Date('2026-12-02T00:00:00.000Z'),
                amount: 2000,
                merchant: 'PickMe',
                paymentMethod: 'PERSONAL_CASH',
              },
            ],
          },
        },
      });
    }
  }

  // ─── Phase 4-6 Seed: Vendors, PO/GRN/Invoices, Company Expenses, Recurring, Cards, Cash, Bank, AR ───
  const cebVendor = await prisma.vendor.upsert({
    where: { code: 'VND-CEB' },
    update: {},
    create: {
      code: 'VND-CEB',
      companyName: 'Ceylon Electricity Board',
      contactPerson: 'Corporate Billing',
      email: 'billing@ceb.lk',
      category: 'Utilities',
      paymentTermsDays: 30,
    },
  });

  const googleVendor = await prisma.vendor.upsert({
    where: { code: 'VND-GOOGLE' },
    update: {},
    create: {
      code: 'VND-GOOGLE',
      companyName: 'Google Asia Pacific Pte Ltd',
      contactPerson: 'Workspace Billing',
      email: 'workspace-billing@google.com',
      category: 'Software & Cloud',
      paymentTermsDays: 15,
    },
  });

  const dialogVendor = await prisma.vendor.upsert({
    where: { code: 'VND-DIALOG' },
    update: {},
    create: {
      code: 'VND-DIALOG',
      companyName: 'Dialog Enterprise',
      contactPerson: 'Enterprise Account Mgr',
      email: 'enterprise@dialog.lk',
      category: 'Internet & Telecom',
      paymentTermsDays: 30,
    },
  });

  const po1 = await prisma.purchaseOrder.upsert({
    where: { poNumber: 'PO-2026-0001' },
    update: {},
    create: {
      poNumber: 'PO-2026-0001',
      vendorId: dialogVendor.id,
      departmentId: deptByCode.get('IT')?.id ?? null,
      costCenterId: ccByCode.get('CC-IT-100') ?? null,
      description: 'Dedicated Fiber & Cloud Backup Links (Q4)',
      totalAmount: 450000,
      status: PurchaseOrderStatus.RECEIVED,
      approvedAt: new Date('2026-11-15T00:00:00.000Z'),
    },
  });

  const grn1 = await prisma.goodsReceivedNote.upsert({
    where: { grnNumber: 'GRN-2026-0001' },
    update: {},
    create: {
      grnNumber: 'GRN-2026-0001',
      poId: po1.id,
      receivedDate: new Date('2026-11-28T00:00:00.000Z'),
      receivedAmount: 450000,
      notes: 'Service confirmed by IT Infrastructure Lead',
    },
  });

  await prisma.vendorInvoice.upsert({
    where: { invoiceNumber: 'VINV-DLG-9921' },
    update: {},
    create: {
      invoiceNumber: 'VINV-DLG-9921',
      vendorId: dialogVendor.id,
      poId: po1.id,
      grnId: grn1.id,
      description: 'Dedicated Fiber & Cloud Backup Links (Q4)',
      invoiceDate: new Date('2026-12-01T00:00:00.000Z'),
      dueDate: new Date('2026-12-31T00:00:00.000Z'),
      subtotalAmount: 450000,
      taxAmount: 81000,
      totalAmount: 531000,
      departmentId: deptByCode.get('IT')?.id ?? null,
      costCenterId: ccByCode.get('CC-IT-100') ?? null,
      threeWayMatchStatus: ThreeWayMatchStatus.MATCHED,
      status: VendorInvoiceStatus.FINANCE_APPROVED,
    },
  });

  await prisma.companyExpense.upsert({
    where: { expenseCode: 'CEXP-2026-0001' },
    update: {},
    create: {
      expenseCode: 'CEXP-2026-0001',
      category: 'Utilities',
      vendorId: cebVendor.id,
      description: 'Colombo HQ Electricity Bill (December 2026 - Accrual in Dec, Paid in Jan)',
      invoiceNumber: 'CEB-DEC-2026-881',
      invoiceDate: new Date('2026-12-02T00:00:00.000Z'),
      dueDate: new Date('2027-01-10T00:00:00.000Z'),
      amount: 100000,
      taxAmount: 0,
      departmentId: deptByCode.get('ADMIN')?.id ?? null,
      branchLocation: 'Colombo HQ',
      costCenterId: ccByCode.get('CC-COL-BR') ?? null,
      paymentMethod: 'BANK_TRANSFER',
      approvalStatus: 'APPROVED',
      paymentStatus: 'UNPAID',
    },
  });

  const existingRec = await prisma.recurringExpense.findFirst({ where: { name: 'Google Workspace' } });
  if (!existingRec) {
    await prisma.recurringExpense.createMany({
      data: [
        {
          name: 'Google Workspace',
          vendorId: googleVendor.id,
          category: 'Software',
          departmentId: deptByCode.get('IT')?.id ?? null,
          costCenterId: ccByCode.get('CC-IT-100') ?? null,
          frequency: RecurringFrequency.MONTHLY,
          expectedAmount: 25000,
          currency: 'LKR',
          startDate: new Date('2026-01-01T00:00:00.000Z'),
          nextRenewalDate: new Date('2027-01-01T00:00:00.000Z'),
          paymentMethod: 'COMPANY_CARD',
          ownerName: 'IT Manager',
          unusedLicenseCount: 2,
          status: 'ACTIVE',
        },
        {
          name: 'Office Building Rental (Colombo HQ)',
          category: 'Rent',
          departmentId: deptByCode.get('ADMIN')?.id ?? null,
          costCenterId: ccByCode.get('CC-COL-BR') ?? null,
          frequency: RecurringFrequency.MONTHLY,
          expectedAmount: 650000,
          currency: 'LKR',
          startDate: new Date('2026-01-01T00:00:00.000Z'),
          nextRenewalDate: new Date('2027-01-01T00:00:00.000Z'),
          paymentMethod: 'BANK_TRANSFER',
          ownerName: 'Admin Head',
          unusedLicenseCount: 0,
          status: 'ACTIVE',
        },
      ],
    });
  }

  const itManager = await prisma.user.findUnique({ where: { email: 'manager@hrm.dev' } });
  if (itManager) {
    const existingCard = await prisma.corporateCard.findFirst({ where: { maskedLast4: '4821' } });
    if (!existingCard) {
      await prisma.corporateCard.create({
        data: {
          cardholderId: itManager.id,
          cardholderName: itManager.name,
          maskedLast4: '4821',
          spendingLimit: 500000,
          approvedCategories: ['Software', 'Cloud', 'Travel'],
          status: 'ACTIVE',
          transactions: {
            create: [
              {
                merchant: 'Google Workspace',
                category: 'Software',
                amount: 25000,
                transactionDate: new Date('2026-12-01T00:00:00.000Z'),
                reconciled: true,
              },
            ],
          },
        },
      });
    }
  }

  await prisma.pettyCashAccount.upsert({
    where: { name: 'Colombo HQ Petty Cash' },
    update: {},
    create: {
      name: 'Colombo HQ Petty Cash',
      custodianName: 'Finance Executive',
      openingBalance: 50000,
      currentBalance: 42500,
      floatLimit: 50000,
      lastReconciledAt: new Date('2026-11-30T00:00:00.000Z'),
      vouchers: {
        create: [
          {
            voucherNumber: 'PCV-2026-0001',
            type: 'EXPENSE',
            amount: 7500,
            description: 'Courier & Office Stationery',
          },
        ],
      },
    },
  });

  await prisma.bankAccount.upsert({
    where: { accountName: 'Commercial Bank - LKR Operating' },
    update: {},
    create: {
      accountName: 'Commercial Bank - LKR Operating',
      bankName: 'Commercial Bank of Ceylon',
      accountNumberMasked: '**** 7834',
      currency: 'LKR',
      currentBalance: 24500000,
      glAccountCode: '1100',
      transactions: {
        create: [
          {
            txDate: new Date('2026-12-01T00:00:00.000Z'),
            description: 'Customer Retainer Receipt - Lanka Retail PLC',
            type: 'CREDIT',
            amount: 3200000,
            reconciled: true,
          },
          {
            txDate: new Date('2026-12-02T00:00:00.000Z'),
            description: 'November Payroll Disbursement',
            type: 'DEBIT',
            amount: 2850000,
            reconciled: true,
          },
        ],
      },
    },
  });

  const customer1 = await prisma.customer.upsert({
    where: { code: 'CUST-LANKA-01' },
    update: {},
    create: {
      code: 'CUST-LANKA-01',
      name: 'Lanka Retail PLC',
      email: 'ap@lankaretail.lk',
      taxId: 'VAT-114029381',
    },
  });

  await prisma.customerInvoice.upsert({
    where: { invoiceNumber: 'INV-2026-0101' },
    update: {},
    create: {
      invoiceNumber: 'INV-2026-0101',
      customerId: customer1.id,
      description: 'Enterprise HRM Implementation & Annual SaaS License',
      revenueType: 'SUBSCRIPTION',
      issueDate: new Date('2026-11-15T00:00:00.000Z'),
      dueDate: new Date('2026-12-15T00:00:00.000Z'),
      subtotalAmount: 4500000,
      taxAmount: 810000,
      totalAmount: 5310000,
      paidAmount: 3200000,
      status: CustomerInvoiceStatus.PARTIALLY_PAID,
    },
  });

  // ─── Phase 1: Admin Console & Super Admin System Defaults ─────────────────
  const existingCompany = await prisma.companyProfile.findFirst();
  if (!existingCompany) {
    await prisma.companyProfile.create({
      data: {
        legalName: 'Acme Enterprise Pvt Ltd',
        displayName: 'Acme Enterprise',
        registrationNo: 'PV-2026-00841',
        taxId: 'TIN-114029381',
        industry: 'Technology & Enterprise Software',
        website: 'https://acme-enterprise.local',
        email: 'admin@acme-enterprise.local',
        phone: '+94 11 234 5678',
        address: 'No. 45, Galle Road, Colombo 03',
        city: 'Colombo',
        country: 'Sri Lanka',
        timezone: 'Asia/Colombo',
        currency: 'LKR',
        dateFormat: 'YYYY-MM-DD',
        fiscalYearStartMonth: 1,
      },
    });
  }

  await prisma.branchLocation.upsert({
    where: { code: 'HQ-CMB' },
    update: {},
    create: {
      name: 'Colombo Head Office',
      code: 'HQ-CMB',
      address: 'No. 45, Galle Road, Colombo 03',
      city: 'Colombo',
      country: 'Sri Lanka',
      timezone: 'Asia/Colombo',
      phone: '+94 11 234 5678',
      isHeadquarters: true,
      isActive: true,
    },
  });

  const seedPermissions = [
    { key: 'admin.dashboard.read', module: 'dashboard', description: 'View Admin Console dashboard and metrics' },
    { key: 'admin.org.read', module: 'organization', description: 'View company profile, branches, and org chart' },
    { key: 'admin.org.write', module: 'organization', description: 'Edit company profile, branches, and org structure' },
    { key: 'admin.users.read', module: 'users', description: 'View user accounts, groups, invites, and sessions' },
    { key: 'admin.users.write', module: 'users', description: 'Manage user accounts, invites, groups, and lockouts' },
    { key: 'admin.roles.read', module: 'roles', description: 'View roles and permission assignments' },
    { key: 'admin.roles.write', module: 'roles', description: 'Create/edit custom roles and permissions' },
    { key: 'admin.audit.read', module: 'audit', description: 'View company audit logs and activity history' },
    { key: 'system.dashboard.read', module: 'system', description: 'View Super Admin system health dashboard' },
    { key: 'system.settings.write', module: 'system', description: 'Manage feature flags, providers, and system settings' },
    { key: 'system.maintenance.write', module: 'system', description: 'Toggle maintenance mode and system announcements' },
    { key: 'system.audit.read', module: 'system', description: 'View system-level audit logs' },
  ];

  for (const perm of seedPermissions) {
    await prisma.permission.upsert({
      where: { key: perm.key },
      update: { module: perm.module, description: perm.description },
      create: perm,
    });
  }

  const allPerms = await prisma.permission.findMany();
  const permByKey = new Map(allPerms.map((p) => [p.key, p.id]));

  const seedRoles: Array<{
    code: string;
    name: string;
    description: string;
    level: number;
    isSystem: boolean;
    permissionKeys: string[];
  }> = [
    {
      code: UserRole.SUPER_ADMIN,
      name: 'Super Admin',
      description: 'Full system owner control including infrastructure, feature flags, and maintenance',
      level: 100,
      isSystem: true,
      permissionKeys: allPerms.map((p) => p.key),
    },
    {
      code: UserRole.ADMIN,
      name: 'Company Admin',
      description: 'Company-level administration, user management, roles, and org settings',
      level: 90,
      isSystem: true,
      permissionKeys: [
        'admin.dashboard.read',
        'admin.org.read',
        'admin.org.write',
        'admin.users.read',
        'admin.users.write',
        'admin.roles.read',
        'admin.roles.write',
        'admin.audit.read',
      ],
    },
    {
      code: UserRole.HR_MANAGER,
      name: 'HR Manager',
      description: 'Manage employees, departments, designations, and HR operations',
      level: 80,
      isSystem: true,
      permissionKeys: ['admin.org.read', 'admin.users.read'],
    },
    {
      code: UserRole.HR_EXECUTIVE,
      name: 'HR Executive',
      description: 'HR operations and employee onboarding',
      level: 70,
      isSystem: true,
      permissionKeys: ['admin.org.read', 'admin.users.read'],
    },
    {
      code: UserRole.RECRUITER,
      name: 'Recruiter',
      description: 'Talent acquisition and hiring pipeline',
      level: 60,
      isSystem: true,
      permissionKeys: ['admin.org.read'],
    },
    {
      code: UserRole.FINANCE_MANAGER,
      name: 'Finance Manager',
      description: 'Payroll and financial approvals',
      level: 80,
      isSystem: true,
      permissionKeys: ['admin.org.read'],
    },
    {
      code: UserRole.FINANCE_EXECUTIVE,
      name: 'Finance Executive',
      description: 'Payroll processing and finance operations',
      level: 65,
      isSystem: true,
      permissionKeys: ['admin.org.read'],
    },
    {
      code: UserRole.MANAGER,
      name: 'Manager',
      description: 'Department/team management and approvals',
      level: 60,
      isSystem: true,
      permissionKeys: ['admin.org.read'],
    },
    {
      code: UserRole.TEAM_LEAD,
      name: 'Team Lead',
      description: 'Lead small teams and direct reports',
      level: 50,
      isSystem: true,
      permissionKeys: ['admin.org.read'],
    },
    {
      code: UserRole.EMPLOYEE,
      name: 'Employee',
      description: 'Standard employee access',
      level: 10,
      isSystem: true,
      permissionKeys: [],
    },
  ];

  for (const r of seedRoles) {
    const role = await prisma.role.upsert({
      where: { code: r.code },
      update: { name: r.name, description: r.description, level: r.level, isSystem: r.isSystem },
      create: {
        code: r.code,
        name: r.name,
        description: r.description,
        level: r.level,
        isSystem: r.isSystem,
      },
    });
    for (const pk of r.permissionKeys) {
      const permissionId = permByKey.get(pk);
      if (permissionId) {
        await prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: role.id, permissionId } },
          update: {},
          create: { roleId: role.id, permissionId },
        });
      }
    }
  }

  const defaultSettings: Array<{ key: string; scope: string; value: object }> = [
    {
      key: 'system.maintenance_mode',
      scope: 'SYSTEM',
      value: { enabled: false, message: 'Scheduled maintenance is currently in progress.' },
    },
    {
      key: 'system.announcement',
      scope: 'SYSTEM',
      value: { enabled: false, title: '', message: '', severity: 'INFO' },
    },
    {
      key: 'system.feature_flags',
      scope: 'SYSTEM',
      value: {
        hrModule: true,
        financeModule: true,
        recruitmentModule: true,
        performanceModule: true,
        projectsModule: true,
        customRoles: true,
        userInvites: true,
      },
    },
    {
      key: 'system.providers',
      scope: 'SYSTEM',
      value: {
        emailProvider: 'SMTP',
        smtpHost: 'smtp.local',
        smtpPort: 587,
        oauthGoogleEnabled: false,
        oauthMicrosoftEnabled: false,
        storageProvider: 'LOCAL',
      },
    },
    {
      key: 'system.rate_limits',
      scope: 'SYSTEM',
      value: {
        globalRpm: 120,
        authLoginRpm: 10,
        apiBurstLimit: 30,
        enforceStrictIpThrottling: false,
      },
    },
    {
      key: 'company.general_settings',
      scope: 'COMPANY',
      value: {
        defaultLanguage: 'en',
        dateFormat: 'YYYY-MM-DD',
        timeFormat: '24h',
        currency: 'LKR',
        currencyPosition: 'BEFORE',
        weekStartsOn: 'MONDAY',
      },
    },
    {
      key: 'company.email_notifications',
      scope: 'COMPANY',
      value: {
        fromName: 'Acme Enterprise HR',
        fromEmail: 'noreply@acme-enterprise.local',
        notifyOnLeaveRequest: true,
        notifyOnExpenseApproval: true,
        notifyOnAccountLockout: true,
        dailyDigestEnabled: false,
      },
    },
    {
      key: 'company.security_policy',
      scope: 'COMPANY',
      value: {
        minPasswordLength: 8,
        requireUppercase: true,
        requireNumber: true,
        requireSymbol: false,
        passwordExpiryDays: 90,
        maxFailedAttempts: 5,
        lockoutDurationMinutes: 30,
        sessionTimeoutMinutes: 480,
        mfaRequiredForAdmins: false,
        mfaRequiredForAll: false,
      },
    },
    {
      key: 'company.data_retention',
      scope: 'COMPANY',
      value: {
        auditLogRetentionDays: 365,
        securityEventRetentionDays: 180,
        deletedUserArchiveDays: 90,
        autoBackupEnabled: true,
        backupFrequency: 'DAILY',
      },
    },
  ];

  for (const setting of defaultSettings) {
    await prisma.systemSetting.upsert({
      where: { key: setting.key },
      update: {},
      create: setting,
    });
  }

  const defaultSequences = [
    { entityType: 'EMPLOYEE', prefix: 'EMP-', nextNumber: 1001, padding: 4 },
    { entityType: 'INVOICE', prefix: 'INV-2026-', nextNumber: 1, padding: 4 },
    { entityType: 'EXPENSE', prefix: 'EXP-', nextNumber: 1, padding: 5 },
    { entityType: 'PROJECT', prefix: 'PRJ-', nextNumber: 1, padding: 3 },
  ];
  for (const seq of defaultSequences) {
    await prisma.numberingSequence.upsert({
      where: { entityType: seq.entityType },
      update: {},
      create: seq,
    });
  }

  console.log('\n[Seed] Done! Departments, designations, users, profiles, leave, payroll, LK statutory finance rules, work management, and Admin/System defaults seeded.');
}

main()
  .catch((e) => {
    console.error('[Seed] Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
