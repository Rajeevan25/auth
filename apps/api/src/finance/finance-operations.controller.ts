import { Controller, Get, Param, ParseUUIDPipe, Post, Req, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthenticatedRequest, AuthGuard } from '../auth/auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { FinanceOperationsService } from './finance-operations.service';
import { FinanceOverviewService } from './finance-overview.service';

const FINANCE_ROLES = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.FINANCE_MANAGER,
  UserRole.FINANCE_EXECUTIVE,
];

@Controller('finance')
@UseGuards(AuthGuard, RolesGuard)
@Roles(...FINANCE_ROLES)
export class FinanceOperationsController {
  constructor(
    private readonly opsService: FinanceOperationsService,
    private readonly overviewService: FinanceOverviewService,
  ) {}

  @Get('overview')
  async getOverview() {
    const data = await this.overviewService.getOverview();
    return { success: true, data };
  }

  @Get('ops/vendors')
  async listVendors() {
    const vendors = await this.opsService.listVendors();
    return { success: true, vendors };
  }

  @Get('ops/purchase-orders')
  async listPurchaseOrders() {
    const purchaseOrders = await this.opsService.listPurchaseOrders();
    return { success: true, purchaseOrders };
  }

  @Post('ops/purchase-orders/:id/approve')
  async approvePo(@Param('id', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest) {
    const purchaseOrder = await this.opsService.approvePurchaseOrder(id, req.user!.userId);
    return { success: true, purchaseOrder };
  }

  @Get('ops/vendor-invoices')
  async listVendorInvoices() {
    const vendorInvoices = await this.opsService.listVendorInvoices();
    return { success: true, vendorInvoices };
  }

  @Post('ops/vendor-invoices/:id/verify-match')
  async verifyMatch(@Param('id', ParseUUIDPipe) id: string) {
    const vendorInvoice = await this.opsService.verifyThreeWayMatch(id);
    return { success: true, vendorInvoice };
  }

  @Post('ops/vendor-invoices/:id/pay')
  async payVendorInvoice(@Param('id', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest) {
    const vendorInvoice = await this.opsService.payVendorInvoice(id, req.user!.userId);
    return { success: true, vendorInvoice };
  }

  @Get('ops/company-expenses')
  async listCompanyExpenses() {
    const companyExpenses = await this.opsService.listCompanyExpenses();
    return { success: true, companyExpenses };
  }

  @Get('ops/recurring')
  async listRecurringExpenses() {
    const recurringExpenses = await this.opsService.listRecurringExpenses();
    return { success: true, recurringExpenses };
  }

  @Get('ops/cards-cash')
  async listCardsAndCash() {
    const data = await this.opsService.listCardsAndCash();
    return { success: true, ...data };
  }

  @Get('ops/bank-receivables')
  async listBankAndReceivables() {
    const data = await this.opsService.listBankAndReceivables();
    return { success: true, ...data };
  }

  @Post('ops/payroll/:runId/post-gl')
  async postPayrollToGl(
    @Param('runId', ParseUUIDPipe) runId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const journal = await this.opsService.postPayrollRunToGl(runId, req.user!.userId);
    return { success: true, journal };
  }
}
