import { apiClient } from './api';

export interface FinanceSettingItem {
  id: string;
  code: string;
  countryCode: string;
  baseCurrency: string;
  fiscalYearStartMonth: number;
  statutoryRounding: string;
  isCustomized: boolean;
}

export interface GlAccountItem {
  id: string;
  code: string;
  name: string;
  accountType: 'ASSET' | 'LIABILITY' | 'EQUITY' | 'REVENUE' | 'EXPENSE';
  subType: string;
  currency: string;
  countryPackCode: string;
  isSystemDefault: boolean;
  description?: string | null;
}

export interface StatutoryRuleItem {
  id: string;
  countryCode: string;
  ruleCode: string;
  name: string;
  ruleType: 'EPF_EMPLOYEE' | 'EPF_EMPLOYER' | 'ETF_EMPLOYER' | 'APIT' | 'VAT' | 'SSCL';
  isPayrollMapped: boolean;
  ratePercent: string | number | null;
  calculationBase: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  roundingMode: string;
  isDefault: boolean;
  isCustomized: boolean;
  isLocked: boolean;
  disclaimerNote?: string | null;
  debitAccount?: { id: string; code: string; name: string; accountType: string } | null;
  creditAccount?: { id: string; code: string; name: string; accountType: string } | null;
  taxSlabSet?: {
    id: string;
    name: string;
    effectiveFrom: string;
    effectiveTo: string | null;
    slabs: Array<{
      id: string;
      minAmount: string;
      maxAmount: string | null;
      ratePercent: string;
      constantDeduction: string;
    }>;
  } | null;
}

export async function getStatutoryFinanceConfig(): Promise<{
  setting: FinanceSettingItem | null;
  accounts: GlAccountItem[];
  rules: StatutoryRuleItem[];
}> {
  const res = await apiClient.get<{
    success: boolean;
    setting: FinanceSettingItem | null;
    accounts: GlAccountItem[];
    rules: StatutoryRuleItem[];
  }>('/finance/settings/statutory');
  return {
    setting: res.data.setting,
    accounts: res.data.accounts,
    rules: res.data.rules,
  };
}

export async function updateStatutoryRule(
  id: string,
  payload: {
    ratePercent?: number | null;
    calculationBase?: string;
    effectiveFrom?: string;
    effectiveTo?: string | null;
    roundingMode?: string;
    debitAccountId?: string | null;
    creditAccountId?: string | null;
    reason?: string;
  },
) {
  const res = await apiClient.patch(`/finance/settings/statutory/${id}`, payload);
  return res.data;
}

export async function resetStatutoryRule(id: string) {
  const res = await apiClient.post(`/finance/settings/statutory/${id}/reset`);
  return res.data;
}
