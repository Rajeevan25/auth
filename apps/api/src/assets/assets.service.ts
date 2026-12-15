import { Injectable, Logger, OnModuleInit, Optional } from '@nestjs/common';
import {
  AssetCondition,
  AssetRequestStatus,
  AssetStatus,
  ClearanceDepartment,
  ClearanceItemStatus,
  OnboardingTaskStatus,
  UserRole,
} from '@prisma/client';
import { LegalEntitiesService } from '../lifecycle/legal-entities.service';
import { OffboardingService } from '../offboarding/offboarding.service';
import { OnboardingService } from '../onboarding/onboarding.service';
import { ApprovalsService } from '../platform/approvals/approvals.service';
import { ESignService } from '../platform/esign/esign.service';
import { NumberingService } from '../platform/numbering/numbering.service';
import { TemplatesService } from '../platform/templates/templates.service';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../utils/errors';

@Injectable()
export class AssetsService implements OnModuleInit {
  private readonly logger = new Logger(AssetsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly numbering: NumberingService,
    private readonly approvals: ApprovalsService,
    private readonly templates: TemplatesService,
    private readonly esign: ESignService,
    private readonly legalEntities: LegalEntitiesService,
    @Optional() private readonly onboarding?: OnboardingService,
    @Optional() private readonly offboarding?: OffboardingService,
  ) {}

  onModuleInit(): void {
    this.approvals.registerHandler('ASSETS.REQUEST', {
      onApproved: async (instance) => {
        await this.prisma.assetRequest.updateMany({
          where: { id: instance.subjectId },
          data: { status: AssetRequestStatus.APPROVED },
        });
      },
      onRejected: async (instance) => {
        await this.prisma.assetRequest.updateMany({
          where: { id: instance.subjectId },
          data: { status: AssetRequestStatus.REJECTED },
        });
      },
    });

    if (this.onboarding) {
      this.onboarding.registerAssetRequestCreator({
        createRequestFromOnboarding: async (params) => {
          const requestNumber = await this.numbering.next('ASSET_REQ', undefined, {
            prefix: 'AREQ-',
            padding: 5,
          });
          await this.prisma.assetRequest.create({
            data: {
              requestNumber,
              employeeId: params.employeeId,
              legalEntityId: params.legalEntityId,
              title: params.title,
              source: 'ONBOARDING',
              onboardingTaskId: params.onboardingTaskId,
              status: AssetRequestStatus.APPROVED,
            },
          });
        },
      });
    }

    if (this.offboarding) {
      this.offboarding.registerClearanceProvider({
        key: 'ASSETS_MODULE',
        generateItems: async (exitCase) => {
          const active = await this.prisma.assetAssignment.findMany({
            where: { employeeId: exitCase.employeeId, returnedAt: null },
            include: { asset: true },
          });
          return active.map((a) => ({
            department: ClearanceDepartment.ASSETS,
            title: `Return ${a.asset.assetNumber} — ${a.asset.model} (${a.asset.serialNumber ?? 'No S/N'})`,
          }));
        },
      });
    }
  }

  async getOverview() {
    const [total, available, assigned, inRepair, pendingRequests] = await Promise.all([
      this.prisma.asset.count(),
      this.prisma.asset.count({ where: { status: AssetStatus.AVAILABLE } }),
      this.prisma.asset.count({ where: { status: AssetStatus.ASSIGNED } }),
      this.prisma.asset.count({ where: { status: AssetStatus.IN_REPAIR } }),
      this.prisma.assetRequest.count({
        where: { status: { in: [AssetRequestStatus.PENDING, AssetRequestStatus.APPROVED] } },
      }),
    ]);
    return { total, available, assigned, inRepair, pendingRequests };
  }

  async listCategories() {
    return this.prisma.assetCategory.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  async listAssets(status?: AssetStatus) {
    const assets = await this.prisma.asset.findMany({
      where: status ? { status } : {},
      include: {
        category: true,
        assignments: { where: { returnedAt: null }, take: 1 },
      },
      orderBy: { createdAt: 'desc' },
    });
    const holderIds = Array.from(
      new Set(assets.map((a) => a.currentHolderId).filter(Boolean) as string[]),
    );
    const holders = await this.prisma.user.findMany({
      where: { id: { in: holderIds } },
      select: { id: true, name: true, email: true },
    });
    const map = new Map(holders.map((h) => [h.id, h]));
    return assets.map((a) => ({
      ...a,
      holder: a.currentHolderId ? map.get(a.currentHolderId) ?? null : null,
    }));
  }

  async registerAsset(dto: {
    categoryId: string;
    legalEntityId?: string;
    manufacturer?: string;
    model: string;
    serialNumber?: string;
    purchaseDate?: string;
    purchaseCost?: number;
    currency?: string;
    warrantyExpiry?: string;
    condition?: AssetCondition;
  }) {
    if (dto.serialNumber) {
      const dup = await this.prisma.asset.findUnique({
        where: { serialNumber: dto.serialNumber },
      });
      if (dup) throw new ConflictError(`Asset with serial "${dto.serialNumber}" already exists`);
    }
    const defaultEntity = await this.legalEntities.getDefaultEntity();
    const assetNumber = await this.numbering.next('ASSET');

    return this.prisma.asset.create({
      data: {
        assetNumber,
        legalEntityId: dto.legalEntityId ?? defaultEntity.id,
        categoryId: dto.categoryId,
        manufacturer: dto.manufacturer ?? null,
        model: dto.model,
        serialNumber: dto.serialNumber ?? null,
        purchaseDate: dto.purchaseDate ? new Date(dto.purchaseDate) : null,
        purchaseCost: dto.purchaseCost ?? null,
        currency: dto.currency ?? 'LKR',
        warrantyExpiry: dto.warrantyExpiry ? new Date(dto.warrantyExpiry) : null,
        condition: dto.condition ?? AssetCondition.NEW,
        status: AssetStatus.AVAILABLE,
      },
      include: { category: true },
    });
  }

  async getAssignmentPolicy(actorUserId: string, actorRole: string) {
    const setting = await this.prisma.systemSetting.findUnique({
      where: { key: 'company.asset_management_settings' },
      select: { value: true },
    });
    const val = (setting?.value ?? null) as { allowDirectAssignment?: boolean } | null;
    const allowDirectAssignment = val?.allowDirectAssignment ?? true;

    let hasDirectAssignPermission = false;
    if (actorRole === UserRole.SUPER_ADMIN) {
      hasDirectAssignPermission = true;
    } else {
      const perm = await this.prisma.permission.findUnique({
        where: { key: 'assets.direct_assign' },
        select: { id: true },
      });
      if (!perm) {
        hasDirectAssignPermission = (
          [UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE] as string[]
        ).includes(actorRole);
      } else {
        const now = new Date();
        const [primaryMatch, assignedMatch] = await Promise.all([
          this.prisma.rolePermission.findFirst({
            where: {
              permissionId: perm.id,
              role: { code: actorRole, isActive: true },
            },
            select: { roleId: true },
          }),
          this.prisma.userRoleAssignment.findFirst({
            where: {
              userId: actorUserId,
              OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
              role: {
                isActive: true,
                permissions: { some: { permissionId: perm.id } },
              },
            },
            select: { id: true },
          }),
        ]);
        hasDirectAssignPermission = Boolean(primaryMatch || assignedMatch);
      }
    }

    return {
      allowDirectAssignment,
      hasDirectAssignPermission,
      canDirectAssign: allowDirectAssignment && hasDirectAssignPermission,
    };
  }

  async listRequests(employeeId?: string) {
    const requests = await this.prisma.assetRequest.findMany({
      where: employeeId ? { employeeId } : {},
      orderBy: { createdAt: 'desc' },
    });
    if (requests.length === 0) return [];

    const employeeIds = Array.from(new Set(requests.map((r) => r.employeeId)));
    const categoryIds = Array.from(
      new Set(requests.map((r) => r.categoryId).filter(Boolean) as string[]),
    );
    const fulfilledAssetIds = Array.from(
      new Set(requests.map((r) => r.fulfilledAssetId).filter(Boolean) as string[]),
    );

    const [employees, categories, fulfilledAssets] = await Promise.all([
      this.prisma.user.findMany({
        where: { id: { in: employeeIds } },
        select: { id: true, name: true, email: true },
      }),
      categoryIds.length > 0
        ? this.prisma.assetCategory.findMany({
            where: { id: { in: categoryIds } },
            select: { id: true, name: true, code: true },
          })
        : Promise.resolve([]),
      fulfilledAssetIds.length > 0
        ? this.prisma.asset.findMany({
            where: { id: { in: fulfilledAssetIds } },
            select: { id: true, assetNumber: true, model: true },
          })
        : Promise.resolve([]),
    ]);

    const empMap = new Map(employees.map((e) => [e.id, e]));
    const catMap = new Map(categories.map((c) => [c.id, c]));
    const assetMap = new Map(fulfilledAssets.map((a) => [a.id, a]));

    return requests.map((r) => ({
      ...r,
      employee: empMap.get(r.employeeId) ?? null,
      category: r.categoryId ? catMap.get(r.categoryId) ?? null : null,
      fulfilledAsset: r.fulfilledAssetId ? assetMap.get(r.fulfilledAssetId) ?? null : null,
    }));
  }

  async createRequest(
    employeeId: string,
    dto: { categoryId?: string; title: string; justification?: string },
    ipAddress?: string,
  ) {
    const emp = await this.prisma.user.findUnique({
      where: { id: employeeId },
      select: { id: true, name: true, legalEntityId: true, departmentId: true },
    });
    if (!emp) throw new NotFoundError('Employee not found');
    const defaultEntity = await this.legalEntities.getDefaultEntity();
    const legalEntityId = emp.legalEntityId ?? defaultEntity.id;
    const requestNumber = await this.numbering.next('ASSET_REQ', undefined, {
      prefix: 'AREQ-',
      padding: 5,
    });

    const req = await this.prisma.assetRequest.create({
      data: {
        requestNumber,
        employeeId,
        legalEntityId,
        categoryId: dto.categoryId ?? null,
        title: dto.title,
        justification: dto.justification ?? null,
        status: AssetRequestStatus.PENDING,
      },
    });

    const instance = await this.approvals.start({
      processKey: 'ASSETS.REQUEST',
      subjectType: 'AssetRequest',
      subjectId: req.id,
      legalEntityId,
      requesterId: employeeId,
      ipAddress,
      context: {
        employeeId,
        departmentId: emp.departmentId,
        title: `Asset Request ${requestNumber}: ${dto.title} (${emp.name})`,
        linkUrl: '/hr/services/assets',
      },
    });

    return this.prisma.assetRequest.update({
      where: { id: req.id },
      data: { approvalInstanceId: instance.id },
    });
  }

  async assignAsset(
    assetId: string,
    employeeId: string,
    issuedById: string,
    dto: { accessories?: string; expectedReturnDate?: string; requestId?: string },
    actorRole?: string,
  ) {
    if (dto.requestId) {
      const req = await this.prisma.assetRequest.findUnique({ where: { id: dto.requestId } });
      if (!req) throw new NotFoundError('Asset request not found');
      if (req.employeeId !== employeeId) {
        throw new BadRequestError('Asset request does not belong to the selected employee');
      }
      if (req.status !== AssetRequestStatus.APPROVED) {
        throw new BadRequestError('Only APPROVED asset requests can be fulfilled');
      }
    } else if (actorRole) {
      const policy = await this.getAssignmentPolicy(issuedById, actorRole);
      if (!policy.allowDirectAssignment) {
        throw new ForbiddenError(
          'Direct asset assignment without an approved request is disabled in company asset-management settings.',
        );
      }
      if (!policy.hasDirectAssignPermission) {
        throw new ForbiddenError(
          'You do not have permission (assets.direct_assign) to assign assets directly without an approved request.',
        );
      }
    }

    const asset = await this.prisma.asset.findUnique({ where: { id: assetId } });
    if (!asset) throw new NotFoundError('Asset not found');
    if (asset.status !== AssetStatus.AVAILABLE) {
      throw new BadRequestError(`Asset ${asset.assetNumber} is not AVAILABLE`);
    }

    const emp = await this.prisma.user.findUnique({
      where: { id: employeeId },
      include: { profile: true },
    });
    if (!emp) throw new NotFoundError('Employee not found');

    const assignment = await this.prisma.$transaction(async (tx) => {
      const created = await tx.assetAssignment.create({
        data: {
          assetId,
          employeeId,
          issuedById,
          conditionAtIssue: asset.condition,
          accessories: dto.accessories ?? null,
          expectedReturnDate: dto.expectedReturnDate ? new Date(dto.expectedReturnDate) : null,
        },
      });

      await tx.asset.update({
        where: { id: assetId },
        data: { status: AssetStatus.ASSIGNED, currentHolderId: employeeId },
      });

      if (dto.requestId) {
        const req = await tx.assetRequest.update({
          where: { id: dto.requestId },
          data: { status: AssetRequestStatus.FULFILLED, fulfilledAssetId: assetId },
        });
        if (req.onboardingTaskId) {
          await tx.onboardingTask.updateMany({
            where: { id: req.onboardingTaskId },
            data: { status: OnboardingTaskStatus.COMPLETED, completedAt: new Date() },
          });
        }
      }

      return created;
    });

    // Generate handover document + e-sign request
    try {
      const doc = await this.templates.generateDocument({
        templateKey: 'ASSET_HANDOVER',
        legalEntityId: asset.legalEntityId,
        employeeId,
        subjectType: 'AssetAssignment',
        subjectId: assignment.id,
        issuedById,
        data: {
          employeeName: emp.name,
          employeeCode: emp.profile?.employeeCode ?? '',
          assetNumber: asset.assetNumber,
          model: asset.model,
          serialNumber: asset.serialNumber ?? 'N/A',
          condition: asset.condition,
          accessories: dto.accessories ?? 'None',
          issueDate: new Date().toISOString().slice(0, 10),
        },
      });
      const sig = await this.esign.createSignatureRequest({
        documentId: doc.id,
        signatories: [{ userId: employeeId, roleLabel: 'Employee' }],
      });
      await this.prisma.assetAssignment.update({
        where: { id: assignment.id },
        data: { handoverDocId: doc.id, signatureReqId: sig.id },
      });
    } catch (err) {
      this.logger.debug(`Asset handover doc skipped: ${(err as Error).message}`);
    }

    return assignment;
  }

  async returnAsset(
    assignmentId: string,
    inspectorId: string,
    dto: { conditionAtReturn: AssetCondition; returnNotes?: string },
  ) {
    const assignment = await this.prisma.assetAssignment.findUnique({
      where: { id: assignmentId },
      include: { asset: true },
    });
    if (!assignment) throw new NotFoundError('Asset assignment not found');
    if (assignment.returnedAt) throw new BadRequestError('Asset already returned');

    const nextAssetStatus =
      dto.conditionAtReturn === AssetCondition.DAMAGED
        ? AssetStatus.IN_REPAIR
        : AssetStatus.AVAILABLE;

    await this.prisma.$transaction(async (tx) => {
      await tx.assetAssignment.update({
        where: { id: assignmentId },
        data: {
          returnedAt: new Date(),
          conditionAtReturn: dto.conditionAtReturn,
          returnNotes: dto.returnNotes ?? null,
          inspectedById: inspectorId,
        },
      });

      await tx.asset.update({
        where: { id: assignment.assetId },
        data: {
          status: nextAssetStatus,
          condition: dto.conditionAtReturn,
          currentHolderId: null,
        },
      });

      // Auto-clear matching asset clearance items on open exit cases
      await tx.clearanceItem.updateMany({
        where: {
          providerKey: 'ASSETS_MODULE',
          status: { in: [ClearanceItemStatus.PENDING, ClearanceItemStatus.IN_PROGRESS] },
          title: { contains: assignment.asset.assetNumber },
          exitCase: { employeeId: assignment.employeeId },
        },
        data: {
          status: ClearanceItemStatus.CLEARED,
          verifiedById: inspectorId,
          verifiedAt: new Date(),
          comments: `Asset ${assignment.asset.assetNumber} returned (${dto.conditionAtReturn})`,
        },
      });
    });

    return { returned: true };
  }

  async listMyAssets(userId: string) {
    return this.prisma.assetAssignment.findMany({
      where: { employeeId: userId, returnedAt: null },
      include: { asset: { include: { category: true } } },
      orderBy: { assignedAt: 'desc' },
    });
  }

  async listAssignments() {
    const rows = await this.prisma.assetAssignment.findMany({
      include: { asset: { include: { category: true } } },
      orderBy: { assignedAt: 'desc' },
    });
    const empIds = Array.from(new Set(rows.map((r) => r.employeeId)));
    const users = await this.prisma.user.findMany({
      where: { id: { in: empIds } },
      select: { id: true, name: true, email: true },
    });
    const map = new Map(users.map((u) => [u.id, u]));
    return rows.map((r) => ({ ...r, employee: map.get(r.employeeId) ?? null }));
  }

  async logMaintenance(
    assetId: string,
    dto: { issue: string; vendorName?: string; cost?: number; notes?: string },
  ) {
    await this.prisma.asset.update({
      where: { id: assetId },
      data: { status: AssetStatus.IN_REPAIR },
    });
    return this.prisma.assetMaintenance.create({
      data: {
        assetId,
        issue: dto.issue,
        vendorName: dto.vendorName ?? null,
        cost: dto.cost ?? null,
        notes: dto.notes ?? null,
      },
    });
  }

  async disposeAsset(
    assetId: string,
    actorId: string,
    dto: { method: string; proceeds?: number; reason: string },
  ) {
    await this.prisma.asset.update({
      where: { id: assetId },
      data: { status: AssetStatus.DISPOSED, currentHolderId: null },
    });
    return this.prisma.assetDisposal.create({
      data: {
        assetId,
        method: dto.method,
        proceeds: dto.proceeds ?? null,
        reason: dto.reason,
        approvedById: actorId,
      },
    });
  }
}
