import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ConflictError, NotFoundError } from '../utils/errors';

@Injectable()
export class LegalEntitiesService {
  constructor(private readonly prisma: PrismaService) {}

  async listEntities(includeInactive = false) {
    return this.prisma.legalEntity.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: [{ isDefault: 'desc' }, { legalName: 'asc' }],
    });
  }

  async getDefaultEntity() {
    const def = await this.prisma.legalEntity.findFirst({
      where: { isDefault: true, isActive: true },
    });
    if (def) return def;
    const first = await this.prisma.legalEntity.findFirst({
      where: { isActive: true },
      orderBy: { createdAt: 'asc' },
    });
    if (first) return first;

    const company = await this.prisma.companyProfile.findFirst();
    return this.prisma.legalEntity.create({
      data: {
        code: 'DEFAULT',
        legalName: company?.legalName ?? 'Default Legal Entity',
        tradingName: company?.displayName ?? null,
        registrationNo: company?.registrationNo ?? null,
        taxId: company?.taxId ?? null,
        country: company?.country ?? 'Sri Lanka',
        baseCurrency: company?.currency ?? 'LKR',
        address: company?.address ?? null,
        fiscalYearStartMonth: company?.fiscalYearStartMonth ?? 1,
        isDefault: true,
        isActive: true,
      },
    });
  }

  async createEntity(dto: {
    code: string;
    legalName: string;
    tradingName?: string;
    registrationNo?: string;
    taxId?: string;
    epfEmployerNo?: string;
    etfEmployerNo?: string;
    country?: string;
    baseCurrency?: string;
    timezone?: string;
    address?: string;
    fiscalYearStartMonth?: number;
    isDefault?: boolean;
  }) {
    const existing = await this.prisma.legalEntity.findUnique({ where: { code: dto.code } });
    if (existing) throw new ConflictError(`Legal entity "${dto.code}" already exists`);

    return this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.legalEntity.updateMany({ data: { isDefault: false } });
      }
      return tx.legalEntity.create({
        data: {
          code: dto.code,
          legalName: dto.legalName,
          tradingName: dto.tradingName ?? null,
          registrationNo: dto.registrationNo ?? null,
          taxId: dto.taxId ?? null,
          epfEmployerNo: dto.epfEmployerNo ?? null,
          etfEmployerNo: dto.etfEmployerNo ?? null,
          country: dto.country ?? 'Sri Lanka',
          baseCurrency: dto.baseCurrency ?? 'LKR',
          timezone: dto.timezone ?? 'Asia/Colombo',
          address: dto.address ?? null,
          fiscalYearStartMonth: dto.fiscalYearStartMonth ?? 1,
          isDefault: dto.isDefault ?? false,
        },
      });
    });
  }

  async updateEntity(
    id: string,
    dto: Partial<{
      legalName: string;
      tradingName: string | null;
      registrationNo: string | null;
      taxId: string | null;
      epfEmployerNo: string | null;
      etfEmployerNo: string | null;
      country: string;
      baseCurrency: string;
      timezone: string;
      address: string | null;
      fiscalYearStartMonth: number;
      isActive: boolean;
      isDefault: boolean;
    }>,
  ) {
    const existing = await this.prisma.legalEntity.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError('Legal entity not found');

    return this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.legalEntity.updateMany({ data: { isDefault: false } });
      }
      return tx.legalEntity.update({ where: { id }, data: dto });
    });
  }

  async listCategories(legalEntityId?: string) {
    return this.prisma.employeeCategory.findMany({
      where: {
        isActive: true,
        ...(legalEntityId ? { OR: [{ legalEntityId }, { legalEntityId: null }] } : {}),
      },
      orderBy: { name: 'asc' },
    });
  }

  async createCategory(dto: {
    code: string;
    name: string;
    legalEntityId?: string;
    description?: string;
  }) {
    const existing = await this.prisma.employeeCategory.findUnique({ where: { code: dto.code } });
    if (existing) throw new ConflictError(`Employee category "${dto.code}" already exists`);
    return this.prisma.employeeCategory.create({
      data: {
        code: dto.code,
        name: dto.name,
        legalEntityId: dto.legalEntityId ?? null,
        description: dto.description ?? null,
      },
    });
  }
}
