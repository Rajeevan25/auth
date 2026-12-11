import { jest } from '@jest/globals';
import { MilestoneStatus, ProjectStatus, UserRole, WorkPriority } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestError, ConflictError, ForbiddenError } from '../utils/errors';
import { FileStorageService } from '../work-access/file-storage.service';
import { WorkAccessService } from '../work-access/work-access.service';
import { WorkScopeService } from '../work-access/work-scope.service';
import { WorkflowEngineService } from '../work-access/workflow-engine.service';
import { ProjectsService } from './projects.service';

describe('ProjectsService', () => {
  let service: ProjectsService;
  const fn = () => jest.fn<(...args: any[]) => any>();

  const mockTx = {
    project: { create: fn(), update: fn() },
    projectDepartment: { createMany: fn(), upsert: fn(), delete: fn() },
    projectMember: { upsert: fn() },
    projectAuditLog: { create: fn() },
    projectMilestone: { create: fn(), update: fn(), delete: fn() },
    projectDocument: { create: fn(), delete: fn() },
  };

  const mockPrisma = {
    project: { findUnique: fn(), findMany: fn() },
    department: { findUnique: fn() },
    user: { findUnique: fn() },
    projectDepartment: { findUnique: fn() },
    projectTask: { count: fn() },
    projectMilestone: { count: fn(), findUnique: fn(), findMany: fn() },
    projectDocument: { findUnique: fn(), findMany: fn() },
    projectMember: { findUnique: fn() },
    projectAuditLog: { findMany: fn() },
    $transaction: fn(),
  };

  const mockWorkAccess = {
    isAdmin: fn(),
    isDepartmentHead: fn(),
    getHeadedDepartmentIds: fn(),
    canCreateProjectInDepartment: fn(),
    canManageProject: fn(),
    canApproveProject: fn(),
    resolveProjectActorRoles: fn(),
  };

  const mockWorkScope = {
    buildProjectVisibilityWhere: fn(),
    assertCanViewProject: fn(),
  };

  const mockFileStorage = {
    saveFile: fn(),
    readFile: fn(),
    deleteFile: fn(),
  };

  const workflowEngine = new WorkflowEngineService(mockPrisma as unknown as PrismaService);

  beforeEach(() => {
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: typeof mockTx) => any) => cb(mockTx));
    mockWorkAccess.isAdmin.mockImplementation(
      (role: UserRole) => role === UserRole.SUPER_ADMIN || role === UserRole.ADMIN,
    );
    mockWorkScope.buildProjectVisibilityWhere.mockResolvedValue({});
    mockWorkScope.assertCanViewProject.mockResolvedValue(undefined);
    service = new ProjectsService(
      mockPrisma as unknown as PrismaService,
      mockWorkAccess as unknown as WorkAccessService,
      mockWorkScope as unknown as WorkScopeService,
      workflowEngine,
      mockFileStorage as unknown as FileStorageService,
    );
  });

  describe('createProject', () => {
    it('rejects unauthorized user from creating a project', async () => {
      mockWorkAccess.canCreateProjectInDepartment.mockResolvedValue(false);

      await expect(
        service.createProject(
          {
            code: 'NEW-1',
            name: 'New Project',
            owningDepartmentId: 'dept-1',
            priority: WorkPriority.MEDIUM,
            isBillableDefault: true,
          },
          { userId: 'u-emp', role: UserRole.EMPLOYEE },
        ),
      ).rejects.toThrow(ForbiddenError);
    });

    it('rejects duplicate project code with ConflictError', async () => {
      mockWorkAccess.canCreateProjectInDepartment.mockResolvedValue(true);
      mockPrisma.project.findUnique.mockResolvedValue({ id: 'existing' });

      await expect(
        service.createProject(
          {
            code: 'ERP-2026',
            name: 'Dup',
            owningDepartmentId: 'dept-1',
            priority: WorkPriority.HIGH,
            isBillableDefault: true,
          },
          { userId: 'u-mgr', role: UserRole.MANAGER },
        ),
      ).rejects.toThrow(ConflictError);
    });

    it('creates project in DRAFT status and logs PROJECT_CREATED', async () => {
      mockWorkAccess.canCreateProjectInDepartment.mockResolvedValue(true);
      mockPrisma.project.findUnique.mockResolvedValue(null);
      mockPrisma.department.findUnique.mockResolvedValue({
        id: 'dept-1',
        name: 'ENG',
        code: 'ENG',
        isActive: true,
      });
      mockPrisma.user.findUnique.mockResolvedValue({ id: 'u-pm', name: 'PM', isActive: true });
      mockTx.project.create.mockResolvedValue({
        id: 'proj-1',
        code: 'NEW-1',
        name: 'New Project',
        status: ProjectStatus.DRAFT,
        budget: 1000000,
        spentBudget: 0,
      });

      const res = await service.createProject(
        {
          code: 'NEW-1',
          name: 'New Project',
          owningDepartmentId: 'dept-1',
          projectManagerId: 'u-pm',
          priority: WorkPriority.HIGH,
          budget: 1000000,
          isBillableDefault: true,
        },
        { userId: 'u-mgr', role: UserRole.MANAGER },
      );

      expect(res.status).toBe(ProjectStatus.DRAFT);
      expect(res.budget).toBe(1000000);
      expect(mockTx.projectAuditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'PROJECT_CREATED',
            toStatus: ProjectStatus.DRAFT,
          }),
        }),
      );
    });
  });

  describe('transitionProject', () => {
    it('blocks COMPLETED transition when open tasks or milestones exist unless forced', async () => {
      mockPrisma.project.findUnique.mockResolvedValue({
        id: 'proj-1',
        code: 'ERP-2026',
        name: 'ERP',
        status: ProjectStatus.TESTING_REVIEW,
        owningDepartmentId: 'dept-1',
        projectManagerId: 'u-pm',
        sponsorId: 'u-sp',
      });
      mockWorkAccess.resolveProjectActorRoles.mockResolvedValue(new Set(['PROJECT_MANAGER']));
      mockPrisma.projectTask.count.mockResolvedValue(2);
      mockPrisma.projectMilestone.count.mockResolvedValue(1);

      await expect(
        service.transitionProject(
          'proj-1',
          { toStatus: ProjectStatus.COMPLETED, forceCompleteWithOpenWork: false },
          { userId: 'u-pm', role: UserRole.MANAGER },
        ),
      ).rejects.toThrow(BadRequestError);

      mockTx.project.update.mockResolvedValue({
        id: 'proj-1',
        status: ProjectStatus.COMPLETED,
        budget: 500000,
        spentBudget: 400000,
      });

      const forced = await service.transitionProject(
        'proj-1',
        { toStatus: ProjectStatus.COMPLETED, forceCompleteWithOpenWork: true },
        { userId: 'u-pm', role: UserRole.MANAGER },
      );

      expect(forced.status).toBe(ProjectStatus.COMPLETED);
    });

    it('records cancellationReason and sets isActive=false on CANCELLED', async () => {
      mockPrisma.project.findUnique.mockResolvedValue({
        id: 'proj-1',
        status: ProjectStatus.ACTIVE,
        owningDepartmentId: 'dept-1',
        projectManagerId: 'u-pm',
        sponsorId: null,
      });
      mockWorkAccess.resolveProjectActorRoles.mockResolvedValue(new Set(['PROJECT_MANAGER']));
      mockTx.project.update.mockResolvedValue({
        id: 'proj-1',
        status: ProjectStatus.CANCELLED,
        isActive: false,
        budget: null,
        spentBudget: 0,
      });

      await service.transitionProject(
        'proj-1',
        {
          toStatus: ProjectStatus.CANCELLED,
          reason: 'Scope superseded by Q2 initiative',
          forceCompleteWithOpenWork: false,
        },
        { userId: 'u-pm', role: UserRole.MANAGER },
      );

      expect(mockTx.project.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: ProjectStatus.CANCELLED,
            cancellationReason: 'Scope superseded by Q2 initiative',
            isActive: false,
          }),
        }),
      );
    });
  });

  describe('participating departments & milestones & documents', () => {
    it('prevents adding the owning department as a participating department', async () => {
      mockPrisma.project.findUnique.mockResolvedValue({
        id: 'proj-1',
        status: ProjectStatus.PLANNING,
        owningDepartmentId: 'dept-1',
        projectManagerId: 'u-pm',
        sponsorId: null,
      });
      mockWorkAccess.canManageProject.mockResolvedValue(true);

      await expect(
        service.addParticipatingDepartment(
          'proj-1',
          { departmentId: 'dept-1', role: 'CONTRIBUTING' },
          { userId: 'u-pm', role: UserRole.MANAGER },
        ),
      ).rejects.toThrow(BadRequestError);
    });

    it('stamps completedAt when milestone status is COMPLETED', async () => {
      mockPrisma.project.findUnique.mockResolvedValue({
        id: 'proj-1',
        status: ProjectStatus.ACTIVE,
        owningDepartmentId: 'dept-1',
        projectManagerId: 'u-pm',
        sponsorId: null,
      });
      mockWorkAccess.canManageProject.mockResolvedValue(true);
      mockTx.projectMilestone.create.mockResolvedValue({
        id: 'ms-1',
        title: 'Release v1',
        status: MilestoneStatus.COMPLETED,
      });

      await service.createMilestone(
        'proj-1',
        { title: 'Release v1', status: MilestoneStatus.COMPLETED, orderIndex: 1 },
        { userId: 'u-pm', role: UserRole.MANAGER },
      );

      expect(mockTx.projectMilestone.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: MilestoneStatus.COMPLETED,
            completedAt: expect.any(Date),
          }),
        }),
      );
    });

    it('uploads and deletes a project document via FileStorageService', async () => {
      mockPrisma.project.findUnique.mockResolvedValue({
        id: 'proj-1',
        status: ProjectStatus.ACTIVE,
        owningDepartmentId: 'dept-1',
        projectManagerId: 'u-pm',
        sponsorId: null,
      });
      mockWorkAccess.canManageProject.mockResolvedValue(true);
      mockFileStorage.saveFile.mockResolvedValue({
        storageKey: 'project-docs/123-charter.pdf',
        fileName: 'charter.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 12,
      });
      mockTx.projectDocument.create.mockResolvedValue({
        id: 'doc-1',
        title: 'Charter',
        fileName: 'charter.pdf',
      });

      const uploaded = await service.uploadDocument(
        'proj-1',
        {
          title: 'Charter',
          fileName: 'charter.pdf',
          mimeType: 'application/pdf',
          category: 'CHARTER',
          contentBase64: Buffer.from('hello world!').toString('base64'),
        },
        { userId: 'u-pm', role: UserRole.MANAGER },
      );

      expect(uploaded.id).toBe('doc-1');
      expect(mockFileStorage.saveFile).toHaveBeenCalled();

      mockPrisma.projectDocument.findUnique.mockResolvedValue({
        id: 'doc-1',
        projectId: 'proj-1',
        title: 'Charter',
        fileName: 'charter.pdf',
        storageKey: 'project-docs/123-charter.pdf',
        uploadedById: 'u-pm',
      });

      await service.deleteDocument('proj-1', 'doc-1', {
        userId: 'u-pm',
        role: UserRole.MANAGER,
      });
      expect(mockFileStorage.deleteFile).toHaveBeenCalledWith('project-docs/123-charter.pdf');
    });
  });
});
