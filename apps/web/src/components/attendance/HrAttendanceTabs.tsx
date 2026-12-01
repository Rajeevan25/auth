import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Search,
  UserX,
  Users,
} from 'lucide-react';
import {
  getHrAttendanceOverview,
  getHrDailyAttendance,
  getHrMonthlyMatrix,
  getHrShiftsAndUsers,
} from '../../lib/attendance-api';

function formatMins(mins: number): string {
  const m = Math.max(0, Math.round(mins));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return `${h}h ${rem.toString().padStart(2, '0')}m`;
}

function formatTime(iso?: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

const STATUS_BADGE: Record<string, string> = {
  PRESENT: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  LATE: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  ON_LEAVE: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800',
  ABSENT: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
  HOLIDAY: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800',
  WEEKEND: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
};

const MATRIX_CELL: Record<string, string> = {
  P: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
  L: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
  A: 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300',
  LV: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300',
  H: 'bg-purple-100 text-purple-800 dark:bg-purple-950/70 dark:text-purple-300',
  W: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
  '—': 'bg-slate-50 text-slate-400 dark:bg-slate-900 dark:text-slate-600',
};

export const HrOverviewTab: React.FC = () => {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));

  const { data, isLoading } = useQuery({
    queryKey: ['hr-attendance-overview', date],
    queryFn: () => getHrAttendanceOverview(date).then((r) => r.data),
  });

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
        Loading attendance overview...
      </div>
    );
  }
  if (!data) return null;

  const { kpis, absentEmployees, lateAndEarly } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {data.holidayName
            ? `Holiday: ${data.holidayName}`
            : data.isWorkday
              ? 'Scheduled Workday'
              : 'Weekend'}
        </p>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
        />
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" /> Eligible Staff
          </p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {kpis.totalEligible}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Present
          </p>
          <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {kpis.presentCount}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500" /> Late Arrivals
          </p>
          <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
            {kpis.lateCount}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500 flex items-center gap-1.5">
            <UserX className="w-3.5 h-3.5 text-rose-500" /> Absent
          </p>
          <p className="text-2xl font-bold text-rose-600 dark:text-rose-400 mt-1">
            {kpis.absentCount}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500">On Leave</p>
          <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">
            {kpis.onLeaveCount}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" /> Avg Worked
          </p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {formatMins(kpis.avgWorkingMinutes)}
          </p>
        </div>
      </div>

      {/* Actionable Exception Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Absent Employees ({absentEmployees.length})
            </h3>
            <span className="text-xs text-rose-600 dark:text-rose-400 font-medium">
              No clock-in &amp; no approved leave
            </span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
            {absentEmployees.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-500">
                No unexcused absences for this date.
              </p>
            ) : (
              absentEmployees.map((row) => (
                <div key={row.user.id} className="px-5 py-3 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium text-slate-900 dark:text-white">{row.user.name}</p>
                    <p className="text-xs text-slate-500">
                      {row.user.department?.name ?? row.user.role}
                    </p>
                  </div>
                  <span className="text-xs px-2.5 py-0.5 rounded-full border bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800">
                    ABSENT
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Late Arrivals &amp; Early Departures ({lateAndEarly.length})
            </h3>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
            {lateAndEarly.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-500">
                No late arrivals or early departures recorded.
              </p>
            ) : (
              lateAndEarly.map((row) => (
                <div key={row.user.id} className="px-5 py-3 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium text-slate-900 dark:text-white">{row.user.name}</p>
                    <p className="text-xs text-slate-500">
                      In: {formatTime(row.record?.clockInAt)} · Out: {formatTime(row.record?.clockOutAt)}
                    </p>
                  </div>
                  <div className="text-right text-xs space-y-0.5">
                    {(row.record?.lateMinutes ?? 0) > 0 && (
                      <div className="text-amber-600 dark:text-amber-400 font-semibold">
                        +{formatMins(row.record!.lateMinutes)} Late
                      </div>
                    )}
                    {(row.record?.earlyDepartureMinutes ?? 0) > 0 && (
                      <div className="text-rose-600 dark:text-rose-400 font-semibold">
                        -{formatMins(row.record!.earlyDepartureMinutes)} Early
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const HrDailyLogTab: React.FC = () => {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [departmentId, setDepartmentId] = useState('');
  const [status, setStatus] = useState('ALL');
  const [search, setSearch] = useState('');

  const shiftsMeta = useQuery({
    queryKey: ['hr-attendance-shifts'],
    queryFn: () => getHrShiftsAndUsers().then((r) => r.data),
  });

  const dailyQuery = useQuery({
    queryKey: ['hr-attendance-daily', date, departmentId, status, search],
    queryFn: () =>
      getHrDailyAttendance({
        date,
        departmentId: departmentId || undefined,
        status,
        search: search.trim() || undefined,
      }).then((r) => r.data),
  });

  const rows = dailyQuery.data?.rows ?? [];
  const departments = shiftsMeta.data?.departments ?? [];

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search employee name or email..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
          />
        </div>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
        />
        <select
          value={departmentId}
          onChange={(e) => setDepartmentId(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white"
        >
          <option value="ALL">All Statuses</option>
          <option value="PRESENT">Present</option>
          <option value="LATE">Late</option>
          <option value="ABSENT">Absent</option>
          <option value="ON_LEAVE">On Leave</option>
        </select>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Clock In</th>
                <th className="px-4 py-3">Clock Out</th>
                <th className="px-4 py-3">Breaks</th>
                <th className="px-4 py-3">Working Time</th>
                <th className="px-4 py-3">Late / Early</th>
                <th className="px-4 py-3">Overtime</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {dailyQuery.isLoading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                    Loading daily attendance...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                    No matching employees found.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.user.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900 dark:text-white">{row.user.name}</div>
                      <div className="text-xs text-slate-500">{row.user.email}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {row.user.department?.name ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {formatTime(row.record?.clockInAt)}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {formatTime(row.record?.clockOutAt)}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {row.record ? formatMins(row.record.totalBreakMinutes) : '—'}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                      {row.record ? formatMins(row.record.totalWorkingMinutes) : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {(row.record?.lateMinutes ?? 0) > 0 && (
                        <span className="text-amber-600 dark:text-amber-400 mr-2">
                          +{formatMins(row.record!.lateMinutes)} L
                        </span>
                      )}
                      {(row.record?.earlyDepartureMinutes ?? 0) > 0 && (
                        <span className="text-rose-600 dark:text-rose-400">
                          -{formatMins(row.record!.earlyDepartureMinutes)} E
                        </span>
                      )}
                      {!row.record?.lateMinutes && !row.record?.earlyDepartureMinutes && '—'}
                    </td>
                    <td className="px-4 py-3 text-emerald-600 dark:text-emerald-400">
                      {(row.record?.overtimeMinutes ?? 0) > 0
                        ? `+${formatMins(row.record!.overtimeMinutes)}`
                        : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-xs font-medium px-2.5 py-0.5 rounded-full border ${
                          STATUS_BADGE[row.derivedStatus] ?? ''
                        }`}
                      >
                        {row.derivedStatus}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const HrMonthlyMatrixTab: React.FC = () => {
  const now = new Date();
  const [month, setMonth] = useState(
    `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`,
  );
  const [departmentId, setDepartmentId] = useState('');

  const shiftsMeta = useQuery({
    queryKey: ['hr-attendance-shifts'],
    queryFn: () => getHrShiftsAndUsers().then((r) => r.data),
  });

  const matrixQuery = useQuery({
    queryKey: ['hr-attendance-monthly', month, departmentId],
    queryFn: () =>
      getHrMonthlyMatrix({ month, departmentId: departmentId || undefined }).then((r) => r.data),
  });

  const departments = shiftsMeta.data?.departments ?? [];
  const employees = matrixQuery.data?.employees ?? [];
  const daysInMonth = matrixQuery.data?.daysInMonth ?? 30;

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <select
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {['P: Present', 'L: Late', 'A: Absent', 'LV: Leave', 'H: Holiday', 'W: Weekend'].map(
            (legend) => (
              <span
                key={legend}
                className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              >
                {legend}
              </span>
            ),
          )}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400">
            <tr>
              <th className="px-3 py-2.5 sticky left-0 bg-slate-50 dark:bg-slate-800 min-w-[160px]">
                Employee
              </th>
              {Array.from({ length: daysInMonth }, (_, i) => (
                <th key={i} className="px-1.5 py-2.5 text-center min-w-[28px]">
                  {i + 1}
                </th>
              ))}
              <th className="px-2.5 py-2.5 text-right">P</th>
              <th className="px-2.5 py-2.5 text-right">L</th>
              <th className="px-2.5 py-2.5 text-right">A</th>
              <th className="px-2.5 py-2.5 text-right">Hours</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {matrixQuery.isLoading ? (
              <tr>
                <td colSpan={daysInMonth + 5} className="p-8 text-center text-slate-500">
                  Loading monthly muster roll...
                </td>
              </tr>
            ) : (
              employees.map((emp) => (
                <tr key={emp.user.id}>
                  <td className="px-3 py-2 font-medium text-slate-900 dark:text-white sticky left-0 bg-white dark:bg-slate-900">
                    {emp.user.name}
                  </td>
                  {emp.days.map((d) => (
                    <td key={d.date} className="px-0.5 py-1.5 text-center">
                      <span
                        className={`inline-block w-6 py-0.5 rounded text-[10px] font-semibold ${
                          MATRIX_CELL[d.code] ?? ''
                        }`}
                      >
                        {d.code}
                      </span>
                    </td>
                  ))}
                  <td className="px-2.5 py-2 text-right font-semibold text-emerald-600">
                    {emp.summary.presentDays}
                  </td>
                  <td className="px-2.5 py-2 text-right font-semibold text-amber-600">
                    {emp.summary.lateDays}
                  </td>
                  <td className="px-2.5 py-2 text-right font-semibold text-rose-600">
                    {emp.summary.absentDays}
                  </td>
                  <td className="px-2.5 py-2 text-right font-semibold text-slate-900 dark:text-white">
                    {formatMins(emp.summary.totalWorkingMinutes)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
