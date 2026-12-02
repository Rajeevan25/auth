import type {
  DepartmentObjectiveStatus,
  DepartmentRequestStatus,
  ProjectStatus,
  WorkPriority,
} from '../../types';

export function formatMoney(amount: number | null | undefined, currency = 'LKR'): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return '—';
  }
  return `${currency} ${amount.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function formatShortDate(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString();
}

export function toInputDate(value?: string | null): string {
  if (!value) return '';
  return value.slice(0, 10);
}

export const OBJECTIVE_STATUS_STYLE: Record<DepartmentObjectiveStatus, string> = {
  NOT_STARTED: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  ON_TRACK: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  AT_RISK: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  COMPLETED: 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
  CANCELLED: 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300',
};

export const PROJECT_STATUS_STYLE: Record<ProjectStatus, string> = {
  DRAFT: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  PLANNING: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  PENDING_APPROVAL: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  ACTIVE: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  IN_PROGRESS: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300',
  ON_HOLD: 'bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300',
  TESTING_REVIEW: 'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300',
  COMPLETED: 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
  ARCHIVED: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-400',
  CANCELLED: 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300',
  REJECTED: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
};

export const PRIORITY_STYLE: Record<WorkPriority, string> = {
  LOW: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
  MEDIUM: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  HIGH: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  CRITICAL: 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300',
};

export const REQUEST_STATUS_STYLE: Record<DepartmentRequestStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  APPROVED: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  REJECTED: 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300',
  CANCELLED: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
};

export const RAG_STYLE: Record<'GREEN' | 'AMBER' | 'RED', string> = {
  GREEN: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  AMBER: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  RED: 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300',
};

export function humanizeEnum(value: string): string {
  return value
    .split('_')
    .map((p) => p.charAt(0) + p.slice(1).toLowerCase())
    .join(' ');
}
