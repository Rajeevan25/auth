import { jest, describe, it, expect, beforeEach } from '@jest/globals';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { RecruitmentService } from './recruitment.service';
import { RecruitmentStorageService } from './storage.service';

describe('RecruitmentService (Phase 1)', () => {
  const mockPrisma = {
    position: {
      findUnique: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
      update: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    },
    hiringRequisition: {
      findUnique: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    },
    recruitmentAuditLog: {
      create: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    },
  };

  let service: RecruitmentService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new RecruitmentService(mockPrisma as never);
  });

  it('rejects position creation for non-HR-admin roles', async () => {
    await expect(
      service.createPosition(
        { userId: 'u1', role: UserRole.EMPLOYEE },
        {
          title: 'Engineer',
          departmentId: 'd1',
          employmentType: 'FULL_TIME',
          approvedHeadcount: 1,
          currency: 'LKR',
          requiredSkills: [],
          minExperienceYears: 0,
          status: 'ACTIVE',
        },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('prevents reducing approvedHeadcount below filled + reserved', async () => {
    mockPrisma.position.findUnique.mockResolvedValue({
      id: 'pos1',
      filledHeadcount: 3,
      reservedHeadcount: 1,
    });

    await expect(
      service.updatePosition(
        { userId: 'hr1', role: UserRole.HR_MANAGER },
        'pos1',
        { approvedHeadcount: 3 },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks linking a vacancy to an unapproved requisition', async () => {
    mockPrisma.position.findUnique.mockResolvedValue({
      id: 'pos1',
      departmentId: 'd1',
      currency: 'LKR',
      requiredSkills: [],
    });
    mockPrisma.hiringRequisition.findUnique.mockResolvedValue({
      id: 'req1',
      status: 'IN_APPROVAL',
    });

    await expect(
      service.createVacancy(
        { userId: 'rec1', role: UserRole.RECRUITER },
        {
          title: 'Backend Dev',
          positionId: 'pos1',
          requisitionId: 'req1',
          openings: 1,
          workArrangement: 'HYBRID',
          employmentType: 'FULL_TIME',
          minExperienceYears: 0,
          currency: 'LKR',
          isSalaryConfidential: false,
          jdTechnicalSkills: [],
          jdSoftSkills: [],
        },
      ),
    ).rejects.toThrow(BadRequestException);
  });
});

describe('RecruitmentStorageService', () => {
  it('rejects files whose magic bytes do not match declared MIME type', async () => {
    const storage = new RecruitmentStorageService();
    const fakePdf = Buffer.from('NOT_A_PDF_FILE');

    await expect(
      storage.saveBuffer('cvs', 'resume.pdf', 'application/pdf', fakePdf),
    ).rejects.toThrow(BadRequestException);
  });
});


import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { RecruitmentPhase2Service } from './recruitment-phase2.service';
import { CandidatePortalService } from './candidate-portal.service';

describe('RecruitmentPhase2Service (Phase 2)', () => {
  it('prevents duplicate application for the same candidate and vacancy', async () => {
    const prisma = {
      candidate: { findUnique: jest.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValue({ id: 'c1' }) },
      jobVacancy: { findUnique: jest.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValue({ id: 'v1' }) },
      application: {
        findUnique: jest.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValue({
          id: 'a1',
          applicationCode: 'APP-2026-00001',
        }),
      },
    };
    const svc = new RecruitmentPhase2Service(
      prisma as never,
      {} as never,
      {} as never,
    );

    await expect(
      svc.createApplication(
        { userId: 'rec1', role: UserRole.RECRUITER },
        { candidateId: 'c1', vacancyId: 'v1', source: 'DIRECT' },
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('requires a rejectionReason when moving an application to REJECTED', async () => {
    const prisma = {
      application: {
        findUnique: jest.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValue({
          id: 'a1',
          status: 'SCREENING',
          currentStageId: 's1',
        }),
      },
    };
    const svc = new RecruitmentPhase2Service(
      prisma as never,
      {} as never,
      {} as never,
    );

    await expect(
      svc.moveApplicationStage(
        { userId: 'rec1', role: UserRole.RECRUITER },
        'a1',
        { toStatus: 'REJECTED' },
      ),
    ).rejects.toThrow(BadRequestException);
  });
});

describe('CandidatePortalService (Phase 2)', () => {
  it('rejects expired or missing candidate portal tokens', async () => {
    const prisma = {
      candidateAccessToken: {
        findUnique: jest.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValue({
          id: 't1',
          expiresAt: new Date(Date.now() - 60_000),
          revokedAt: null,
          candidate: { anonymizedAt: null },
        }),
      },
    };
    const svc = new CandidatePortalService(
      prisma as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await expect(svc.resolveCandidateFromToken('expired-token')).rejects.toThrow(
      UnauthorizedException,
    );
  });
});


import { RecruitmentPhase3Service } from './recruitment-phase3.service';

describe('RecruitmentPhase3Service (Phase 3)', () => {
  it('blocks scheduling an interview when an interviewer has a time conflict', async () => {
    const prisma = {
      interviewAssignment: {
        findMany: jest.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValue([
          {
            interview: { interviewCode: 'INT-2026-00001' },
            interviewer: { user: { name: 'Alice' } },
          },
        ]),
      },
    };
    const svc = new RecruitmentPhase3Service(prisma as never, {} as never);

    await expect(
      svc.scheduleInterview(
        { userId: 'hr1', role: UserRole.RECRUITER },
        {
          applicationId: 'app1',
          scheduledStartUtc: '2026-12-10T09:00:00.000Z',
          scheduledEndUtc: '2026-12-10T10:00:00.000Z',
          candidateTimeZone: 'Asia/Colombo',
          format: 'ONLINE',
          platformType: 'MS_TEAMS',
          assignments: [{ interviewerId: 'iv1', role: 'PANEL' }],
        },
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('prevents OBSERVER from submitting formal interview evaluations', async () => {
    const prisma = {
      interviewAssignment: {
        findFirst: jest.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValue({
          id: 'asgn1',
          role: 'OBSERVER',
          evaluation: null,
        }),
      },
    };
    const svc = new RecruitmentPhase3Service(prisma as never, {} as never);

    await expect(
      svc.submitEvaluation(
        { userId: 'obs1', role: UserRole.EMPLOYEE },
        'int1',
        {
          ratings: [{ area: 'Coding', weightPercent: 100, score: 4 }],
          recommendation: 'HIRE',
        },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('redacts peer evaluations until the interviewer submits their own', async () => {
    const prisma = {
      interview: {
        findMany: jest.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValue([
          {
            id: 'int1',
            interviewCode: 'INT-2026-00002',
            assignments: [
              {
                id: 'a1',
                interviewer: { userId: 'me' },
                evaluation: null,
              },
              {
                id: 'a2',
                interviewer: { userId: 'peer' },
                evaluation: {
                  id: 'ev2',
                  weightedScore: '4.5',
                  recommendation: 'STRONG_HIRE',
                  submittedAt: new Date(),
                },
              },
            ],
          },
        ]),
      },
    };
    const svc = new RecruitmentPhase3Service(prisma as never, {} as never);
    const result = await svc.listInterviews(
      { userId: 'me', role: UserRole.EMPLOYEE },
      {},
    );

    expect(result[0].assignments[1].evaluation).toMatchObject({ redacted: true });
  });
});


import { RecruitmentPhase4Service } from './recruitment-phase4.service';

describe('RecruitmentPhase4Service (Phase 4)', () => {
  it('blocks sending an offer when position has no available headcount', async () => {
    const mockTx = {
      position: {
        findUnique: jest.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValue({
          id: 'pos1',
          title: 'Software Engineer',
          approvedHeadcount: 1,
          filledHeadcount: 1,
          reservedHeadcount: 0,
        }),
      },
    };
    const prisma = {
      offer: {
        findUnique: jest.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValue({
          id: 'off1',
          positionId: 'pos1',
          applicationId: 'app1',
          status: 'DRAFT',
          application: { candidate: { email: 'a@b.com', fullName: 'A' }, vacancy: { title: 'SE' } },
        }),
      },
      $transaction: jest.fn(async (fn: (tx: typeof mockTx) => Promise<unknown>) => fn(mockTx)),
    };
    const svc = new RecruitmentPhase4Service(
      prisma as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await expect(
      svc.sendOffer({ userId: 'hr1', role: UserRole.HR_MANAGER }, 'off1'),
    ).rejects.toThrow(ConflictException);
  });

  it('blocks Day-1 joining handover when pre-employment checks are pending', async () => {
    const prisma = {
      onboardingHandover: {
        findUnique: jest.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValue({
          id: 'h1',
          status: 'PREBOARDING',
          offer: { proposedJoiningDate: new Date(), probationMonths: 3 },
          application: {
            candidate: { fullName: 'Jane', email: 'jane@example.com' },
            preEmploymentChecks: [{ checkType: 'BACKGROUND', status: 'PENDING' }],
          },
        }),
      },
    };
    const svc = new RecruitmentPhase4Service(
      prisma as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await expect(
      svc.confirmJoinedHandover(
        { userId: 'hr1', role: UserRole.HR_MANAGER },
        'h1',
        { workEmail: 'jane@company.com' },
      ),
    ).rejects.toThrow(BadRequestException);
  });
});


import { RecruitmentPhase5Service } from './recruitment-phase5.service';

describe('RecruitmentPhase5Service (Phase 5)', () => {
  it('blocks analytics access for regular EMPLOYEE role', async () => {
    const svc = new RecruitmentPhase5Service({} as never, {} as never);
    await expect(
      svc.getAnalytics({ userId: 'emp1', role: UserRole.EMPLOYEE }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('computes Cost-per-Hire and Offer Acceptance Rate accurately', async () => {
    const now = new Date('2026-12-10T00:00:00Z');
    const applied = new Date('2026-12-01T00:00:00Z');
    const published = new Date('2026-11-25T00:00:00Z');

    const prisma = {
      position: {
        findMany: jest.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValue([
          { departmentId: 'd1', approvedHeadcount: 5, filledHeadcount: 1, reservedHeadcount: 0 },
        ]),
      },
      jobVacancy: {
        findMany: jest.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValue([
          { id: 'v1', departmentId: 'd1', status: 'PUBLISHED', publishedAt: published },
        ]),
      },
      application: {
        findMany: jest.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValue([
          {
            id: 'a1',
            source: 'CAREER_PORTAL',
            status: 'HIRED',
            appliedAt: applied,
            vacancy: { departmentId: 'd1', publishedAt: published },
          },
        ]),
      },
      interview: {
        findMany: jest.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValue([
          { status: 'COMPLETED' },
        ]),
      },
      offer: {
        findMany: jest.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValue([
          {
            status: 'ACCEPTED',
            acceptedAt: now,
            application: { appliedAt: applied, vacancy: { publishedAt: published } },
          },
        ]),
      },
      recruitmentExpense: {
        findMany: jest.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValue([
          { amount: '50000', currency: 'LKR', category: 'JOB_BOARD' },
        ]),
      },
      department: {
        findMany: jest.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValue([
          { id: 'd1', name: 'IT' },
        ]),
      },
      interviewerProfile: {
        findMany: jest.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValue([]),
      },
    };

    const svc = new RecruitmentPhase5Service(prisma as never, {} as never);
    const result = await svc.getAnalytics({
      userId: 'hr1',
      role: UserRole.HR_MANAGER,
    });

    expect(result.kpis.costPerHire).toBe(50000);
    expect(result.kpis.offerAcceptanceRate).toBe(100);
    expect(result.kpis.avgTimeToHireDays).toBe(9);
    expect(result.kpis.avgTimeToFillDays).toBe(15);
  });
});
