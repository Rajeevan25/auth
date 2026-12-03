import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Briefcase,
  Calendar,
  Clock,
  DollarSign,
  Info,
  TrendingUp,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { getHrOverview } from '../lib/hr-overview-api';

const CHART_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#06b6d4', '#8b5cf6'];

const formatLkr = (val: number) =>
  new Intl.NumberFormat('en-LK', {
    style: 'currency',
    currency: 'LKR',
    maximumFractionDigits: 0,
  }).format(val);

export const HrOverviewPage: React.FC = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [departmentId, setDepartmentId] = useState<string>('');
  const [branch, setBranch] = useState<string>('');
  const [months, setMonths] = useState<number>(6);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['hr-overview', departmentId, branch, months],
    queryFn: () =>
      getHrOverview({
        departmentId: departmentId || undefined,
        branch: branch || undefined,
        months,
      }),
  });

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <DashboardNavbar onToggleSidebar={() => setIsSidebarOpen((p) => !p)} />

      <div className="flex flex-1">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto space-y-6">
          {/* Header & Filters */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                HR Management Overview
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Executive workforce, attendance, recruitment, leave, performance &amp; aggregated payroll intelligence.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
              >
                <option value="">All Departments</option>
                {data?.filterOptions.departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>

              <select
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
              >
                <option value="">All Branches</option>
                {data?.filterOptions.branches.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>

              <select
                value={months}
                onChange={(e) => setMonths(Number(e.target.value))}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
              >
                <option value={3}>Last 3 Months</option>
                <option value={6}>Last 6 Months</option>
                <option value={12}>Last 12 Months</option>
              </select>
            </div>
          </div>

          {error && (
            <ErrorBanner
              message="Failed to load HR overview metrics. Please try again."
              onDismiss={() => refetch()}
            />
          )}

          {isLoading || !data ? (
            <div className="py-20 flex justify-center">
              <LoadingSpinner size="lg" />
            </div>
          ) : (
            <>
              {/* Top Executive KPI Strip */}
              <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-3">
                <KpiCard
                  label="Total Workforce"
                  value={data.workforce.totalEmployees}
                  sub={`${data.workforce.activeEmployees} active`}
                  icon={Users}
                  accent="indigo"
                />
                <KpiCard
                  label="New Joiners (30d)"
                  value={data.workforce.newJoiners}
                  sub={`${data.workforce.probationEmployees} on probation`}
                  icon={UserCheck}
                  accent="emerald"
                />
                <KpiCard
                  label="Turnover Rate"
                  value={`${data.workforce.turnoverRate}%`}
                  sub={`${data.workforce.resignedEmployees + data.workforce.terminatedEmployees} exits`}
                  icon={UserMinus}
                  accent="rose"
                />
                <KpiCard
                  label="Open Vacancies"
                  value={data.recruitment.openVacancies}
                  sub={`${data.recruitment.interviewsScheduled} interviews`}
                  icon={Briefcase}
                  accent="amber"
                />
                <KpiCard
                  label="Absent Today"
                  value={data.attendance.absentToday}
                  sub={`${data.attendance.presentToday} present`}
                  icon={Clock}
                  accent="orange"
                />
                <KpiCard
                  label="Pending Leave"
                  value={data.leave.pendingLeaveRequests}
                  sub={`${data.leave.currentlyOnLeave} on leave today`}
                  icon={Calendar}
                  accent="cyan"
                />
                <KpiCard
                  label="Goals Achieved"
                  value={`${data.performance.goalsAchievedPercent}%`}
                  sub={`${data.performance.reviewsPending} reviews pending`}
                  icon={Award}
                  accent="purple"
                />
                <KpiCard
                  label="Gross Payroll"
                  value={formatLkr(data.payroll.totalGrossPayroll)}
                  sub={data.payroll.calculationStatus}
                  icon={DollarSign}
                  accent="teal"
                />
              </div>

              {/* Actionable Attention & Staffing Shortages */}
              {(data.attentionItems.length > 0 || data.staffingShortages.length > 0) && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2 mb-3">
                      <AlertTriangle className="w-4 h-4 text-amber-500" />
                      HR Activities Requiring Attention
                    </h2>
                    <div className="space-y-2.5">
                      {data.attentionItems.map((item) => (
                        <Link
                          key={item.id}
                          to={item.route}
                          className="flex items-center justify-between p-3 rounded-lg border border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                        >
                          <div className="flex items-start gap-3">
                            <span
                              className={`mt-1 w-2 h-2 rounded-full ${
                                item.severity === 'high'
                                  ? 'bg-rose-500'
                                  : item.severity === 'medium'
                                    ? 'bg-amber-500'
                                    : 'bg-indigo-500'
                              }`}
                            />
                            <div>
                              <p className="text-sm font-medium text-slate-900 dark:text-white">
                                {item.title}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                {item.detail}
                              </p>
                            </div>
                          </div>
                          <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                        </Link>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
                      Department Staffing Shortages
                    </h2>
                    {data.staffingShortages.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        No open published vacancies across departments.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {data.staffingShortages.map((s) => (
                          <div
                            key={s.department}
                            className="flex items-center justify-between text-sm py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0"
                          >
                            <span className="text-slate-700 dark:text-slate-300">{s.department}</span>
                            <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                              {s.openPositions} open
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 6 Detailed Summary Sections */}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                <SectionCard title="A. Workforce Overview" to="/users">
                  <MetricRow label="Total / Active" value={`${data.workforce.totalEmployees} / ${data.workforce.activeEmployees}`} />
                  <MetricRow label="Full-Time / Part-Time" value={`${data.workforce.fullTimeEmployees} / ${data.workforce.partTimeEmployees}`} />
                  <MetricRow label="Contract Staff" value={data.workforce.contractEmployees} />
                  <MetricRow label="On Probation (Expiring 30d)" value={`${data.workforce.probationEmployees} (${data.workforce.expiringProbations})`} />
                  <MetricRow label="Resigned / Terminated" value={`${data.workforce.resignedEmployees} / ${data.workforce.terminatedEmployees}`} />
                </SectionCard>

                <SectionCard title="B. Attendance Overview" to="/hr/attendance">
                  <MetricRow label="Present / Absent Today" value={`${data.attendance.presentToday} / ${data.attendance.absentToday}`} />
                  <MetricRow label="Late / Early Departures" value={`${data.attendance.lateArrivals} / ${data.attendance.earlyDepartures}`} />
                  <MetricRow label="On Approved Leave" value={data.attendance.onApprovedLeave} />
                  <MetricRow label="Working Remotely" value={data.attendance.workingRemotely} />
                  <MetricRow label="Overtime Hours / Exceptions" value={`${data.attendance.overtimeHours}h / ${data.attendance.attendanceExceptions}`} />
                </SectionCard>

                <SectionCard title="C. Recruitment Overview" to="/recruitment">
                  <MetricRow label="Open Vacancies / Requisitions" value={`${data.recruitment.openVacancies} / ${data.recruitment.pendingRequisitions}`} />
                  <MetricRow label="Applications Received" value={data.recruitment.applicationsReceived} />
                  <MetricRow label="Shortlisted / Interviews" value={`${data.recruitment.candidatesShortlisted} / ${data.recruitment.interviewsScheduled}`} />
                  <MetricRow label="Offers Pending / Accepted" value={`${data.recruitment.offersPending} / ${data.recruitment.offersAccepted}`} />
                  <MetricRow label="Avg. Time to Hire" value={`${data.recruitment.avgTimeToHireDays} days`} />
                </SectionCard>

                <SectionCard title="D. Leave Overview" to="/leave/manage">
                  <MetricRow label="Pending Approvals" value={data.leave.pendingLeaveRequests} />
                  <MetricRow label="Approved Leave Today" value={data.leave.approvedLeaveToday} />
                  <MetricRow label="Currently On Leave" value={data.leave.currentlyOnLeave} />
                  <MetricRow
                    label="Top Leave Dept"
                    value={
                      data.leave.departmentLeaveTrends[0]
                        ? `${data.leave.departmentLeaveTrends[0].department} (${data.leave.departmentLeaveTrends[0].days}d)`
                        : '—'
                    }
                  />
                </SectionCard>

                <SectionCard title="E. Performance Overview" to="/performance">
                  <MetricRow label="Active Review Cycles" value={data.performance.activeReviewCycles} />
                  <MetricRow label="Completed / Pending Reviews" value={`${data.performance.reviewsCompleted} / ${data.performance.reviewsPending}`} />
                  <MetricRow label="Goals Achieved" value={`${data.performance.goalsAchievedPercent}%`} />
                  <MetricRow label="Development Support (PIPs)" value={data.performance.employeesRequiringDevelopmentSupport} />
                  <MetricRow label="Competency Gaps" value={data.performance.trainingAndCompetencyGaps} />
                </SectionCard>

                <SectionCard title="F. Payroll Overview (Aggregated)" to="/hr/payroll">
                  <MetricRow label="Current Period" value={data.payroll.currentPeriod} />
                  <MetricRow label="Run Status" value={data.payroll.calculationStatus} />
                  <MetricRow label="Total Gross Payroll" value={formatLkr(data.payroll.totalGrossPayroll)} />
                  <MetricRow label="Total Net Payroll" value={formatLkr(data.payroll.totalNetPayroll)} />
                  <MetricRow label="Employer Contrib. / Payment" value={`${formatLkr(data.payroll.employerContributions)} (${data.payroll.paymentStatus})`} />
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 pt-1 flex items-center gap-1">
                    <Info className="w-3 h-3 shrink-0" />
                    Aggregated totals only; individual bank &amp; salary records are restricted.
                  </p>
                </SectionCard>
              </div>

              {/* 8 Recharts Visualizations */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <ChartCard title="1. Employee Headcount Trend" subtitle="Monthly workforce growth & new hires">
                  <ResponsiveContainer width="100%" height={240}>
                    <AreaChart data={data.charts.headcountTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                      <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Legend />
                      <Area type="monotone" dataKey="headcount" name="Headcount" stroke="#6366f1" fill="#6366f1" fillOpacity={0.2} />
                      <Area type="monotone" dataKey="newHires" name="New Hires" stroke="#10b981" fill="#10b981" fillOpacity={0.2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </ChartCard>

                <ChartCard title="2. Department Distribution" subtitle="Employees per department">
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={data.charts.departmentDistribution}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="count" name="Employees" fill="#6366f1" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>

                <ChartCard title="3. Recruitment Funnel" subtitle="Application-to-hire conversion">
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={data.charts.recruitmentFunnel} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                      <XAxis type="number" tick={{ fontSize: 12 }} />
                      <YAxis dataKey="stage" type="category" width={90} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="count" name="Candidates" fill="#06b6d4" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>

                <ChartCard title="4. Employee Turnover" subtitle="Monthly employee exits">
                  <ResponsiveContainer width="100%" height={240}>
                    <LineChart data={data.charts.turnoverTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                      <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Line type="monotone" dataKey="exits" name="Exits" stroke="#ec4899" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </ChartCard>

                <ChartCard title="5. Attendance Trend (14 Days)" subtitle="Daily present, late & absent counts">
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={data.charts.attendanceTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="present" name="Present" fill="#10b981" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="late" name="Late" fill="#f59e0b" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="absent" name="Absent" fill="#ef4444" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>

                <ChartCard title="6. Leave Utilization" subtitle="Used vs. entitled days by leave type">
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={data.charts.leaveUtilization}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                      <XAxis dataKey="leaveType" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="usedDays" name="Used Days" fill="#8b5cf6" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="entitledDays" name="Entitled Days" fill="#cbd5e1" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>

                <ChartCard title="7. Performance Distribution" subtitle="Review completion & calibration status">
                  <ResponsiveContainer width="100%" height={240}>
                    <PieChart>
                      <Pie
                        data={data.charts.performanceDistribution}
                        dataKey="count"
                        nameKey="bucket"
                        cx="50%"
                        cy="50%"
                        outerRadius={80}
                        label
                      >
                        {data.charts.performanceDistribution.map((entry, idx) => (
                          <Cell key={entry.bucket} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </ChartCard>

                <ChartCard title="8. Payroll Cost Trend" subtitle="Monthly gross, net & employer contributions (LKR)">
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={data.charts.payrollCostTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                      <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="gross" name="Gross" fill="#6366f1" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="net" name="Net" fill="#10b981" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="employerContrib" name="Employer Contrib." fill="#f59e0b" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
};

const KpiCard: React.FC<{
  label: string;
  value: string | number;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}> = ({ label, value, sub, icon: Icon }) => (
  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
    <div className="flex items-center justify-between mb-1.5">
      <span className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">{label}</span>
      <Icon className="w-4 h-4 text-indigo-500 shrink-0" />
    </div>
    <div className="text-lg font-bold text-slate-900 dark:text-white truncate">{value}</div>
    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">{sub}</div>
  </div>
);

const SectionCard: React.FC<{ title: string; to: string; children: React.ReactNode }> = ({
  title,
  to,
  children,
}) => (
  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
    <div>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
        <Link
          to={to}
          className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
        >
          Open <ArrowRight className="w-3 h-3" />
        </Link>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  </div>
);

const MetricRow: React.FC<{ label: string; value: string | number }> = ({ label, value }) => (
  <div className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800/70 last:border-0">
    <span className="text-slate-500 dark:text-slate-400">{label}</span>
    <span className="font-semibold text-slate-800 dark:text-slate-200">{value}</span>
  </div>
);

const ChartCard: React.FC<{ title: string; subtitle: string; children: React.ReactNode }> = ({
  title,
  subtitle,
  children,
}) => (
  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
    <div className="mb-3">
      <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
        <TrendingUp className="w-4 h-4 text-indigo-500" />
        {title}
      </h3>
      <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
    </div>
    {children}
  </div>
);
