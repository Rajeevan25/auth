import { PrismaClient, UserRole, EmploymentType, AccrualType } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const SALT_ROUNDS = 12;

const SEED_DEPARTMENTS = [
  { name: 'Platform', code: 'PLAT', description: 'Platform & Infrastructure' },
  { name: 'Administration', code: 'ADMIN', description: 'General Administration' },
  { name: 'Human Resources', code: 'HR', description: 'People Operations & Talent' },
  { name: 'Finance', code: 'FIN', description: 'Finance & Payroll' },
  { name: 'Engineering', code: 'ENG', description: 'Software Engineering' },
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
      update: { name: dept.name, description: dept.description, isActive: true },
      create: dept,
    });
    departmentByCode.set(dept.code, record.id);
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

  console.log('\n[Seed] Done! Departments, designations, users, profiles, and leave config seeded.');
}

main()
  .catch((e) => {
    console.error('[Seed] Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
