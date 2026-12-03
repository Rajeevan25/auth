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
