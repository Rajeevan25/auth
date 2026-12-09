import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../platform/notifications/notifications.service';

const STARTER_SKILLS = [
  { code: 'SK-TS', name: 'TypeScript', category: 'Programming', skillType: 'TECHNICAL' },
  { code: 'SK-SQL', name: 'SQL & Databases', category: 'Database Management', skillType: 'TECHNICAL' },
  { code: 'SK-SYS', name: 'System Design', category: 'Architecture', skillType: 'TECHNICAL' },
  { code: 'SK-CLOUD', name: 'Cloud Infrastructure', category: 'Cloud Computing', skillType: 'TECHNICAL' },
  { code: 'SK-COMM', name: 'Stakeholder Communication', category: 'Communication', skillType: 'SOFT' },
  { code: 'SK-LEAD', name: 'Engineering Leadership', category: 'Leadership', skillType: 'LEADERSHIP' },
];

@Injectable()
export class SkillsCareerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  private async ensureStarterSkills() {
    const count = await this.prisma.skill.count();
    if (count === 0) {
      await this.prisma.skill.createMany({
        data: STARTER_SKILLS,
        skipDuplicates: true,
      });
    }
  }

  async listSkills(category?: string) {
    await this.ensureStarterSkills();
    return this.prisma.skill.findMany({
      where: {
        isActive: true,
        ...(category ? { category } : {}),
      },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });
  }

  async createSkill(dto: {
    code: string;
    name: string;
    category: string;
    description?: string;
    skillType?: string;
  }) {
    return this.prisma.skill.create({
      data: {
        code: dto.code.trim().toUpperCase(),
        name: dto.name.trim(),
        category: dto.category.trim(),
        description: dto.description?.trim() ?? null,
        skillType: dto.skillType ?? 'TECHNICAL',
      },
    });
  }

  async getEmployeeSkills(employeeId: string) {
    await this.ensureStarterSkills();
    return this.prisma.employeeSkill.findMany({
      where: { employeeId },
      include: { skill: true },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async upsertSelfSkill(employeeId: string, skillId: string, selfLevel: number) {
    if (selfLevel < 1 || selfLevel > 5) {
      throw new BadRequestException('Proficiency level must be between 1 and 5');
    }
    return this.prisma.employeeSkill.upsert({
      where: { employeeId_skillId: { employeeId, skillId } },
      update: { selfLevel, lastAssessedAt: new Date() },
      create: { employeeId, skillId, selfLevel },
      include: { skill: true },
    });
  }

  async managerAssessSkill(
    employeeId: string,
    skillId: string,
    managerLevel: number,
  ) {
    if (managerLevel < 1 || managerLevel > 5) {
      throw new BadRequestException('Proficiency level must be between 1 and 5');
    }
    return this.prisma.employeeSkill.upsert({
      where: { employeeId_skillId: { employeeId, skillId } },
      update: {
        managerLevel,
        verificationSource: 'MANAGER',
        lastAssessedAt: new Date(),
      },
      create: {
        employeeId,
        skillId,
        selfLevel: managerLevel,
        managerLevel,
        verificationSource: 'MANAGER',
      },
      include: { skill: true },
    });
  }

  async listJobProfiles() {
    return this.prisma.jobProfile.findMany({
      where: { isActive: true },
      include: {
        skills: { include: { skill: true } },
      },
      orderBy: [{ jobFamily: 'asc' }, { title: 'asc' }],
    });
  }

  async createJobProfile(dto: {
    code: string;
    title: string;
    jobFamily: string;
    gradeLevel?: string;
    description?: string;
    responsibilities?: string;
    skills?: Array<{ skillId: string; requiredLevel: number; isMandatory?: boolean }>;
  }) {
    return this.prisma.jobProfile.create({
      data: {
        code: dto.code.trim().toUpperCase(),
        title: dto.title.trim(),
        jobFamily: dto.jobFamily.trim(),
        gradeLevel: dto.gradeLevel ?? null,
        description: dto.description ?? null,
        responsibilities: dto.responsibilities ?? null,
        skills: dto.skills?.length
          ? {
              create: dto.skills.map((s) => ({
                skillId: s.skillId,
                requiredLevel: s.requiredLevel,
                isMandatory: s.isMandatory ?? true,
              })),
            }
          : undefined,
      },
      include: { skills: { include: { skill: true } } },
    });
  }

  async analyzeSkillGaps(employeeId: string, jobProfileId: string) {
    const profile = await this.prisma.jobProfile.findUnique({
      where: { id: jobProfileId },
      include: { skills: { include: { skill: true } } },
    });
    if (!profile) throw new NotFoundException('Job profile not found');

    const empSkills = await this.prisma.employeeSkill.findMany({
      where: { employeeId },
    });
    const empMap = new Map(empSkills.map((s) => [s.skillId, s]));

    const gaps = profile.skills.map((req) => {
      const emp = empMap.get(req.skillId);
      const currentLevel =
        emp?.verifiedLevel ?? emp?.managerLevel ?? emp?.selfLevel ?? 0;
      const gap = Math.max(0, req.requiredLevel - currentLevel);
      return {
        skillId: req.skillId,
        skillName: req.skill.name,
        category: req.skill.category,
        requiredLevel: req.requiredLevel,
        currentLevel,
        gap,
        isMandatory: req.isMandatory,
      };
    });

    const gapSkillIds = gaps.filter((g) => g.gap > 0).map((g) => g.skillId);
    const recommendedCourses = gapSkillIds.length
      ? await this.prisma.learningCourse.findMany({
          where: {
            status: 'PUBLISHED',
            skillIds: { hasSome: gapSkillIds },
          },
          select: {
            id: true,
            code: true,
            title: true,
            category: true,
            level: true,
            durationMinutes: true,
            skillIds: true,
          },
          take: 10,
        })
      : [];

    return {
      jobProfile: {
        id: profile.id,
        code: profile.code,
        title: profile.title,
        jobFamily: profile.jobFamily,
      },
      gaps,
      recommendedCourses,
    };
  }

  async listCareerPaths() {
    return this.prisma.careerPath.findMany({
      include: {
        steps: {
          orderBy: { stepOrder: 'asc' },
          include: { jobProfile: true },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async createCareerPath(dto: {
    name: string;
    jobFamily: string;
    description?: string;
    steps?: Array<{ jobProfileId: string; stepOrder: number; track?: string }>;
  }) {
    return this.prisma.careerPath.create({
      data: {
        name: dto.name.trim(),
        jobFamily: dto.jobFamily.trim(),
        description: dto.description ?? null,
        steps: dto.steps?.length
          ? {
              create: dto.steps.map((st) => ({
                jobProfileId: st.jobProfileId,
                stepOrder: st.stepOrder,
                track: st.track ?? 'TECHNICAL',
              })),
            }
          : undefined,
      },
      include: { steps: { include: { jobProfile: true } } },
    });
  }

  // ── Internal Job Marketplace & Gigs ────────────────────────────────────────

  async listOpportunities(type?: string) {
    return this.prisma.internalOpportunity.findMany({
      where: {
        status: 'OPEN',
        ...(type ? { type } : {}),
      },
      include: {
        _count: { select: { applications: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createOpportunity(
    publisherId: string,
    dto: {
      title: string;
      type?: string;
      departmentName?: string;
      description: string;
      requiredSkillIds?: string[];
      commitmentHours?: number;
      durationWeeks?: number;
    },
  ) {
    return this.prisma.internalOpportunity.create({
      data: {
        title: dto.title.trim(),
        type: dto.type ?? 'VACANCY',
        departmentName: dto.departmentName ?? null,
        description: dto.description.trim(),
        requiredSkillIds: dto.requiredSkillIds ?? [],
        commitmentHours: dto.commitmentHours ?? null,
        durationWeeks: dto.durationWeeks ?? null,
        publishedById: publisherId,
      },
    });
  }

  async applyToOpportunity(
    opportunityId: string,
    employeeId: string,
    coverNote?: string,
  ) {
    const opp = await this.prisma.internalOpportunity.findUnique({
      where: { id: opportunityId },
    });
    if (!opp || opp.status !== 'OPEN') {
      throw new BadRequestException('Opportunity is not open');
    }

    const app = await this.prisma.internalApplication.upsert({
      where: { opportunityId_employeeId: { opportunityId, employeeId } },
      update: { coverNote: coverNote ?? null },
      create: {
        opportunityId,
        employeeId,
        coverNote: coverNote ?? null,
      },
    });

    await this.notifications.notify({
      userIds: [opp.publishedById],
      type: 'INTERNAL_APPLICATION',
      title: `New Internal Application: ${opp.title}`,
      body: 'An employee has applied for an internal opportunity.',
      linkUrl: '/hr/skills-career',
      entityType: 'INTERNAL_OPPORTUNITY',
      entityId: opp.id,
    });

    return app;
  }

  async listMyApplications(employeeId: string) {
    return this.prisma.internalApplication.findMany({
      where: { employeeId },
      include: { opportunity: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async listMentorships(employeeId: string) {
    return this.prisma.mentorshipRelationship.findMany({
      where: {
        OR: [{ mentorId: employeeId }, { menteeId: employeeId }],
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async requestMentorship(
    menteeId: string,
    dto: { mentorId: string; focusArea: string },
  ) {
    if (dto.mentorId === menteeId) {
      throw new BadRequestException('Cannot mentor yourself');
    }
    return this.prisma.mentorshipRelationship.create({
      data: {
        mentorId: dto.mentorId,
        menteeId,
        focusArea: dto.focusArea.trim(),
      },
    });
  }
}
