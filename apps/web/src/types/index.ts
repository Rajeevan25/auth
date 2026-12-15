// ─── Role ─────────────────────────────────────────────────────────────────────
export type UserRole =
  | 'SUPER_ADMIN'
  | 'ADMIN'
  | 'HR_MANAGER'
  | 'HR_EXECUTIVE'
  | 'RECRUITER'
  | 'FINANCE_MANAGER'
  | 'FINANCE_EXECUTIVE'
  | 'MANAGER'
  | 'TEAM_LEAD'
  | 'EMPLOYEE';

// ─── Org entities ─────────────────────────────────────────────────────────────
export interface OrgMemberProfile {
  avatarUrl?: string | null;
  employeeCode?: string | null;
  employmentType?: 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERN' | null;
  workLocation?: string | null;
  joiningDate?: string | null;
  phone?: string | null;
  personalEmail?: string | null;
  city?: string | null;
  country?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  emergencyContactRelation?: string | null;
}

export interface OrgMember {
  id: string;
  name: string;
  email: string;
  role?: UserRole;
  isActive?: boolean;
  managerId?: string | null;
  department?: { id: string; code: string; name: string } | null;
  designation?: { id: string; code: string; name: string } | null;
  manager?: { id: string; name: string; email: string } | null;
  profile?: OrgMemberProfile | null;
}

export interface DepartmentSubSummary {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
  head?: { id: string; name: string; email: string } | null;
  _count?: { users: number; ownedProjects?: number };
}

export interface Department {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  headId?: string | null;
  parentDepartmentId?: string | null;
  budget?: number | null;
  budgetCurrency?: string;
  branchLocation?: string | null;
  costCenter?: string | null;
  objectivesSummary?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  head?: { id: string; name: string; email: string; role?: UserRole } | null;
  parentDepartment?: { id: string; name: string; code: string } | null;
  subDepartments?: DepartmentSubSummary[];
  _count?: {
    users: number;
    ownedProjects?: number;
    subDepartments?: number;
    objectives?: number;
  };
  users?: OrgMember[];
}

export type DepartmentObjectiveStatus =
  | 'NOT_STARTED'
  | 'ON_TRACK'
  | 'AT_RISK'
  | 'COMPLETED'
  | 'CANCELLED';

export interface DepartmentObjective {
  id: string;
  departmentId: string;
  title: string;
  description?: string | null;
  status: DepartmentObjectiveStatus;
  progressPercent: number;
  targetDate?: string | null;
  ownerId?: string | null;
  owner?: { id: string; name: string; email: string } | null;
  createdAt: string;
  updatedAt: string;
}

export type DepartmentRequestType =
  | 'PROJECT_APPROVAL'
  | 'BUDGET_CHANGE'
  | 'RESOURCE_ALLOCATION'
  | 'CROSS_DEPT_SUPPORT'
  | 'GENERAL';

export type DepartmentRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface DepartmentRequest {
  id: string;
  departmentId: string;
  projectId?: string | null;
  requestedById: string;
  type: DepartmentRequestType;
  title: string;
  description?: string | null;
  requestedAmount?: number | null;
  status: DepartmentRequestStatus;
  reviewerId?: string | null;
  reviewComment?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  project?: { id: string; code: string; name: string; status: string } | null;
  requestedBy?: { id: string; name: string; email: string } | null;
  reviewer?: { id: string; name: string; email: string } | null;
}

export interface DepartmentTreeNode {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  parentDepartmentId?: string | null;
  headId?: string | null;
  budget?: number | null;
  budgetCurrency: string;
  branchLocation?: string | null;
  costCenter?: string | null;
  isActive: boolean;
  createdAt: string;
  head?: { id: string; name: string; email: string; role?: UserRole } | null;
  _count: {
    users: number;
    ownedProjects: number;
    subDepartments: number;
    objectives: number;
  };
  children: DepartmentTreeNode[];
}

export type WorkPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type ProjectStatus =
  | 'DRAFT'
  | 'PLANNING'
  | 'PENDING_APPROVAL'
  | 'ACTIVE'
  | 'IN_PROGRESS'
  | 'ON_HOLD'
  | 'TESTING_REVIEW'
  | 'COMPLETED'
  | 'ARCHIVED'
  | 'CANCELLED'
  | 'REJECTED';

export interface DepartmentProjectItem {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  priority: WorkPriority;
  status: ProjectStatus;
  startDate?: string | null;
  targetDate?: string | null;
  actualCompletionDate?: string | null;
  budget?: number | null;
  spentBudget: number;
  budgetUtilizationPercent?: number | null;
  owningDepartment?: { id: string; name: string; code: string } | null;
  projectManager?: { id: string; name: string; email: string } | null;
  sponsor?: { id: string; name: string; email: string } | null;
  participatingDepartments: Array<{
    departmentId: string;
    role: string;
    department: { id: string; name: string; code: string };
  }>;
  teamCount: number;
  totalTasks: number;
  completedTasks: number;
  overdueTasks: number;
  taskCompletionPercent: number;
  totalMilestones: number;
  completedMilestones: number;
  relationship: 'OWNING' | 'PARTICIPATING';
}

export interface DepartmentBudgetSummary {
  departmentBudget: number | null;
  budgetCurrency: string;
  allocatedToOwnedProjects: number;
  spentAcrossOwnedProjects: number;
  remainingDepartmentBudget: number | null;
  unallocatedBudget: number | null;
}

export interface DepartmentProjectsResponse {
  budgetSummary: DepartmentBudgetSummary;
  ownedProjects: DepartmentProjectItem[];
  participatingProjects: DepartmentProjectItem[];
  projects: DepartmentProjectItem[];
}

export interface DepartmentEmployeeWorkload {
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  designation?: { id: string; name: string; code: string } | null;
  totalAllocationPercent: number;
  isOverAllocated: boolean;
  weeklyCapacityHours: number;
  assignedEstimatedHours: number;
  openTaskCount: number;
  inProgressCount: number;
  overdueTaskCount: number;
  projectAllocations: Array<{
    projectId: string;
    projectCode: string;
    projectName: string;
    teamId: string;
    teamName: string;
    roleInTeam: string;
    allocationPercent: number;
  }>;
}

export interface DepartmentWorkloadResponse {
  summary: {
    totalEmployees: number;
    overAllocatedEmployees: number;
    totalWeeklyCapacityHours: number;
    totalOpenTaskHours: number;
    totalOpenTasks: number;
    totalOverdueTasks: number;
    averageAllocationPercent: number;
  };
  employees: DepartmentEmployeeWorkload[];
}

export interface DepartmentTeamPerformanceItem {
  teamId: string;
  teamCode: string;
  teamName: string;
  status: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  head?: { id: string; name: string; email: string } | null;
  memberCount: number;
  weeklyCapacityHours: number;
  totalTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  blockedTasks: number;
  reworkTasks: number;
  overdueTasks: number;
  completionRate: number;
  onTimeCompletionRate: number | null;
  estimatedHours: number;
  actualHours: number;
  hoursVariance: number;
  latestRagStatus: 'GREEN' | 'AMBER' | 'RED' | null;
}

export interface DepartmentPerformanceResponse {
  summary: {
    overallCompletionRate: number;
    overallOnTimeRate: number | null;
    totalTeams: number;
    activeProjectsCount: number;
    completedProjectsCount: number;
    pendingApprovalCount: number;
    objectivesCount: number;
    objectivesAverageProgress: number;
  };
  teams: DepartmentTeamPerformanceItem[];
}

export interface PendingProjectApprovalItem {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  priority: WorkPriority;
  budget?: number | null;
  startDate?: string | null;
  targetDate?: string | null;
  createdAt: string;
  projectManager?: { id: string; name: string; email: string } | null;
  sponsor?: { id: string; name: string; email: string } | null;
}

export interface DepartmentReportResponse {
  generatedAt: string;
  department: Department;
  budgetSummary: DepartmentBudgetSummary;
  projectStatusBreakdown: Record<string, number>;
  ownedProjectsCount: number;
  participatingProjectsCount: number;
  objectives: DepartmentObjective[];
  workloadSummary: DepartmentWorkloadResponse['summary'];
  performanceSummary: DepartmentPerformanceResponse['summary'];
  teams: DepartmentTeamPerformanceItem[];
  ownedProjects: DepartmentProjectItem[];
  pendingRequestsCount: number;
  pendingProjectApprovalsCount: number;
}

// ─── Projects Module (Phase 3) ────────────────────────────────────────────────
export type MilestoneStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'DELAYED' | 'CANCELLED';

export interface ProjectListItem {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  clientName?: string | null;
  owningDepartmentId?: string | null;
  owningDepartment?: { id: string; name: string; code: string; budgetCurrency?: string } | null;
  projectManagerId?: string | null;
  projectManager?: { id: string; name: string; email: string; role?: UserRole } | null;
  sponsorId?: string | null;
  sponsor?: { id: string; name: string; email: string; role?: UserRole } | null;
  participatingDepartments: Array<{
    id: string;
    departmentId: string;
    role: string;
    department: { id: string; name: string; code: string };
  }>;
  priority: WorkPriority;
  status: ProjectStatus;
  isBillableDefault: boolean;
  isActive: boolean;
  startDate?: string | null;
  targetDate?: string | null;
  actualCompletionDate?: string | null;
  budget?: number | null;
  spentBudget: number;
  totalTasks: number;
  completedTasks: number;
  taskCompletionPercent: number;
  _count: {
    teams: number;
    milestones: number;
    documents: number;
    tasks: number;
  };
  isAssigned?: boolean;
  isSummaryOnly?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectMilestoneItem {
  id: string;
  projectId: string;
  title: string;
  description?: string | null;
  dueDate?: string | null;
  completedAt?: string | null;
  status: MilestoneStatus;
  ownerId?: string | null;
  owner?: { id: string; name: string; email: string } | null;
  orderIndex: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectDocumentItem {
  id: string;
  projectId: string;
  title: string;
  fileName: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  category?: string | null;
  uploadedById: string;
  uploadedBy?: { id: string; name: string; email: string } | null;
  createdAt: string;
}

export interface ProjectAuditLogItem {
  id: string;
  projectId: string;
  actorId: string;
  action: string;
  fromStatus?: ProjectStatus | null;
  toStatus?: ProjectStatus | null;
  reason?: string | null;
  metadataJson?: Record<string, unknown> | null;
  actor?: { id: string; name: string; email: string } | null;
  createdAt: string;
}

export interface ProjectTeamSummaryItem {
  id: string;
  projectId: string;
  name: string;
  code: string;
  description?: string | null;
  headId?: string | null;
  head?: { id: string; name: string; email: string } | null;
  status: string;
  objectives?: string | null;
  weeklyCapacityHours: number;
  _count?: { members: number; tasks: number };
}

export interface ProjectDetail {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  clientName?: string | null;
  owningDepartmentId?: string | null;
  owningDepartment?: {
    id: string;
    name: string;
    code: string;
    budgetCurrency?: string;
    headId?: string | null;
  } | null;
  projectManagerId?: string | null;
  projectManager?: { id: string; name: string; email: string; role?: UserRole } | null;
  sponsorId?: string | null;
  sponsor?: { id: string; name: string; email: string; role?: UserRole } | null;
  approvedBy?: { id: string; name: string; email: string } | null;
  approvedAt?: string | null;
  cancellationReason?: string | null;
  cancelledAt?: string | null;
  rejectionReason?: string | null;
  rejectedAt?: string | null;
  priority: WorkPriority;
  status: ProjectStatus;
  isBillableDefault: boolean;
  isActive: boolean;
  startDate?: string | null;
  targetDate?: string | null;
  actualCompletionDate?: string | null;
  budget?: number | null;
  spentBudget: number;
  participatingDepartments: Array<{
    id: string;
    departmentId: string;
    role: string;
    department: { id: string; name: string; code: string };
    createdAt: string;
  }>;
  teams: ProjectTeamSummaryItem[];
  milestones: ProjectMilestoneItem[];
  documents: ProjectDocumentItem[];
  auditLogs: ProjectAuditLogItem[];
  taskSummary: {
    totalTasks: number;
    completedTasks: number;
    inProgressTasks: number;
    blockedTasks: number;
    completionPercent: number;
    estimatedHours: number;
    actualHours: number;
  };
  permissions: {
    actorRoles: string[];
    canManage: boolean;
    canApprove: boolean;
    canViewFinancials?: boolean;
    allowedTransitions: ProjectStatus[];
  };
  createdAt: string;
  updatedAt: string;
}

// ─── Teams Module (Phase 4) ───────────────────────────────────────────────────
export type TeamStatus = 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'DISBANDED';
export type RagStatus = 'GREEN' | 'AMBER' | 'RED';

export interface TeamListItem {
  id: string;
  projectId: string;
  name: string;
  code: string;
  description?: string | null;
  headId?: string | null;
  head?: { id: string; name: string; email: string; role?: UserRole } | null;
  status: TeamStatus;
  objectives?: string | null;
  weeklyCapacityHours: number;
  project: {
    id: string;
    code: string;
    name: string;
    status: ProjectStatus;
    owningDepartment?: { id: string; name: string; code: string } | null;
  };
  memberCount: number;
  totalTasks: number;
  completedTasks: number;
  completionRate: number;
  isMember?: boolean;
  isSummaryOnly?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TeamMemberItem {
  id: string;
  teamId: string;
  userId: string;
  roleInTeam: string;
  allocationPercent: number;
  weeklyCapacityHours?: number | null;
  isActive: boolean;
  joinedAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    designation?: { id: string; name: string; code: string } | null;
    department?: { id: string; name: string; code: string } | null;
  };
}

export interface TeamDetail {
  id: string;
  projectId: string;
  name: string;
  code: string;
  description?: string | null;
  headId?: string | null;
  head?: { id: string; name: string; email: string; role?: UserRole } | null;
  status: TeamStatus;
  objectives?: string | null;
  weeklyCapacityHours: number;
  project: {
    id: string;
    code: string;
    name: string;
    status: ProjectStatus;
    owningDepartmentId?: string | null;
    projectManagerId?: string | null;
    sponsorId?: string | null;
    owningDepartment?: { id: string; name: string; code: string } | null;
    projectManager?: { id: string; name: string; email: string; role?: UserRole } | null;
  };
  members: TeamMemberItem[];
  permissions: {
    canManageProject: boolean;
    canManageMembers: boolean;
    canAssignHead: boolean;
    isTeamHead: boolean;
  };
  createdAt: string;
  updatedAt: string;
}

export interface TeamWorkloadResponse {
  summary: {
    teamCapacityHours: number;
    allocatedMemberHours: number;
    openEstimatedHours: number;
    totalOpenTasks: number;
    unassignedOpenTasks: number;
    overdueTasks: number;
    overAllocatedMembers: number;
  };
  members: Array<{
    userId: string;
    name: string;
    email: string;
    designation?: { id: string; name: string; code: string } | null;
    roleInTeam: string;
    allocationPercent: number;
    totalOrgAllocationPercent: number;
    isOverAllocated: boolean;
    weeklyCapacityHours: number;
    assignedEstimatedHours: number;
    utilizationPercent: number;
    openTaskCount: number;
    inProgressCount: number;
    blockedCount: number;
    overdueCount: number;
  }>;
}

export interface TeamPerformanceResponse {
  totalTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  inReviewTasks: number;
  blockedTasks: number;
  reworkTasks: number;
  overdueTasks: number;
  completionRate: number;
  onTimeCompletionRate: number | null;
  estimatedHours: number;
  actualHours: number;
  hoursVariance: number;
  latestRagStatus: RagStatus | null;
}

export interface TeamTimesheetsResponse {
  weekStart: string;
  weekEnd: string;
  project: { id: string; code: string; name: string };
  totalProjectHours: number;
  members: Array<{
    userId: string;
    name: string;
    email: string;
    roleInTeam: string;
    timesheetStatus: string;
    totalWeeklyHours: number;
    projectHours: number;
    projectBillableHours: number;
    entryCount: number;
  }>;
}

export interface TeamProgressReportItem {
  id: string;
  teamId: string;
  projectId: string;
  submittedById: string;
  periodStart: string;
  periodEnd: string;
  ragStatus: RagStatus;
  summary: string;
  accomplishments?: string | null;
  blockers?: string | null;
  nextSteps?: string | null;
  snapshotMetricsJson?: Record<string, unknown> | null;
  acknowledgedById?: string | null;
  acknowledgedAt?: string | null;
  submittedBy?: { id: string; name: string; email: string } | null;
  acknowledgedBy?: { id: string; name: string; email: string } | null;
  createdAt: string;
}

export interface TeamActivityLogItem {
  id: string;
  teamId: string;
  actorId: string;
  action: string;
  detailsJson?: Record<string, unknown> | null;
  actor?: { id: string; name: string; email: string } | null;
  createdAt: string;
}

// ─── Tasks Module (Phase 5) ───────────────────────────────────────────────────
export type TaskStatus =
  | 'BACKLOG'
  | 'READY'
  | 'IN_PROGRESS'
  | 'BLOCKED'
  | 'IN_REVIEW'
  | 'CHANGES_REQUESTED'
  | 'APPROVED'
  | 'ON_HOLD'
  | 'CANCELLED';

export type TaskDependencyType = 'BLOCKS' | 'RELATES_TO' | 'DUPLICATES';
export type RecurrenceFrequency = 'DAILY' | 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY';

export interface WorkLabelItem {
  id: string;
  projectId?: string | null;
  name: string;
  color: string;
}

export interface TaskListItem {
  id: string;
  projectId: string;
  teamId?: string | null;
  parentTaskId?: string | null;
  taskCode?: string | null;
  name: string;
  description?: string | null;
  assigneeId?: string | null;
  reporterId?: string | null;
  reviewerId?: string | null;
  priority: WorkPriority;
  status: TaskStatus;
  startDate?: string | null;
  dueDate?: string | null;
  completedAt?: string | null;
  estimatedHours?: number | null;
  actualHours: number;
  progressPercent: number;
  boardRank?: string;
  version?: number;
  isBillable: boolean;
  isOverdue: boolean;
  project: { id: string; code: string; name: string };
  team?: { id: string; code: string; name: string } | null;
  assignee?: { id: string; name: string; email: string } | null;
  reviewer?: { id: string; name: string; email: string } | null;
  reporter?: { id: string; name: string; email: string } | null;
  parentTask?: { id: string; taskCode?: string | null; name: string } | null;
  labels: WorkLabelItem[];
  _count: {
    subtasks: number;
    comments: number;
    attachments: number;
    dependencies: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface TaskDetail {
  id: string;
  projectId: string;
  teamId?: string | null;
  parentTaskId?: string | null;
  taskCode?: string | null;
  name: string;
  description?: string | null;
  assigneeId?: string | null;
  reporterId?: string | null;
  reviewerId?: string | null;
  priority: WorkPriority;
  status: TaskStatus;
  startDate?: string | null;
  dueDate?: string | null;
  completedAt?: string | null;
  estimatedHours?: number | null;
  actualHours: number;
  progressPercent: number;
  blockedReason?: string | null;
  cancellationReason?: string | null;
  isBillable: boolean;
  project: { id: string; code: string; name: string };
  team?: { id: string; code: string; name: string; headId?: string | null } | null;
  parentTask?: { id: string; taskCode?: string | null; name: string; status: TaskStatus } | null;
  subtasks: Array<{
    id: string;
    taskCode?: string | null;
    name: string;
    status: TaskStatus;
    priority: WorkPriority;
    dueDate?: string | null;
    progressPercent: number;
    assignee?: { id: string; name: string; email: string } | null;
    reviewer?: { id: string; name: string; email: string } | null;
  }>;
  assignee?: { id: string; name: string; email: string } | null;
  reporter?: { id: string; name: string; email: string } | null;
  reviewer?: { id: string; name: string; email: string } | null;
  collaborators: Array<{ id: string; name: string; email: string }>;
  watchers: Array<{ id: string; name: string; email: string }>;
  labels: WorkLabelItem[];
  dependencies: Array<{
    id: string;
    dependsOnTaskId: string;
    type: TaskDependencyType;
    dependsOnTask: {
      id: string;
      taskCode?: string | null;
      name: string;
      status: TaskStatus;
      priority: WorkPriority;
    };
  }>;
  dependents: Array<{
    id: string;
    taskId: string;
    type: TaskDependencyType;
    task: {
      id: string;
      taskCode?: string | null;
      name: string;
      status: TaskStatus;
      priority: WorkPriority;
    };
  }>;
  templateRecurrenceRule?: {
    id: string;
    frequency: RecurrenceFrequency;
    interval: number;
    daysOfWeek: number[];
    dayOfMonth?: number | null;
    endDate?: string | null;
    maxOccurrences?: number | null;
    occurrencesCreated: number;
    isActive: boolean;
  } | null;
  comments: Array<{
    id: string;
    authorId: string;
    body: string;
    isReviewNote: boolean;
    author?: { id: string; name: string; email: string } | null;
    createdAt: string;
  }>;
  attachments: Array<{
    id: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    uploadedById: string;
    uploadedBy?: { id: string; name: string; email: string } | null;
    createdAt: string;
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    fromValueJson?: Record<string, unknown> | null;
    toValueJson?: Record<string, unknown> | null;
    comment?: string | null;
    actor?: { id: string; name: string; email: string } | null;
    createdAt: string;
  }>;
  permissions: {
    actorRoles: string[];
    canAssign: boolean;
    canEdit: boolean;
    canReview: boolean;
    allowedTransitions: TaskStatus[];
  };
  createdAt: string;
  updatedAt: string;
}

// ─── Personal Workspace (Phase 6) ─────────────────────────────────────────────
export interface WorkspaceDashboardResponse {
  metrics: {
    totalAssignedTasks: number;
    inProgressTasks: number;
    completedTasks: number;
    overdueTasks: number;
    dueTodayTasks: number;
    totalAllocationPercent: number;
    isOverAllocated: boolean;
  };
  upcomingDeadlines: Array<{
    id: string;
    taskCode?: string | null;
    name: string;
    priority: WorkPriority;
    status: TaskStatus;
    dueDate?: string | null;
    project: { id: string; code: string; name: string };
    team?: { id: string; code: string; name: string } | null;
  }>;
  projectAllocation: {
    totalAllocationPercent: number;
    isOverAllocated: boolean;
    allocations: Array<{
      projectId: string;
      projectCode: string;
      projectName: string;
      teamId: string;
      teamCode: string;
      teamName: string;
      roleInTeam: string;
      allocationPercent: number;
    }>;
  };
  teams: Array<{
    id: string;
    code: string;
    name: string;
    status: TeamStatus;
    isHead: boolean;
    roleInTeam: string;
    allocationPercent: number | null;
    memberCount: number;
    head?: { id: string; name: string; email: string } | null;
    project: { id: string; code: string; name: string; status: ProjectStatus };
  }>;
}

export interface WorkspaceSubtaskItem {
  id: string;
  taskCode?: string | null;
  name: string;
  priority: WorkPriority;
  status: TaskStatus;
  dueDate?: string | null;
  estimatedHours?: number | null;
  actualHours: number;
  progressPercent: number;
  isOverdue: boolean;
  project: { id: string; code: string; name: string };
  team?: { id: string; code: string; name: string } | null;
  parentTask?: { id: string; taskCode?: string | null; name: string; status: TaskStatus } | null;
}

export interface WorkspaceProjectItem {
  id: string;
  code: string;
  name: string;
  status: ProjectStatus;
  priority: WorkPriority;
  targetDate?: string | null;
  owningDepartment?: { id: string; code: string; name: string } | null;
  projectManager?: { id: string; name: string; email: string } | null;
  myRole: string;
  myAssignedTasks: number;
  myCompletedTasks: number;
  teamCount: number;
  milestoneCount: number;
}

export interface WorkspaceTeamItem {
  id: string;
  code: string;
  name: string;
  status: TeamStatus;
  project: { id: string; code: string; name: string; status: ProjectStatus };
  head?: { id: string; name: string; email: string } | null;
  isHead: boolean;
  myRoleInTeam: string;
  myAllocationPercent: number | null;
  memberCount: number;
  activeTaskCount: number;
  weeklyCapacityHours: number;
}

export type DesignationCategory =
  | 'EXECUTIVE'
  | 'MANAGEMENT'
  | 'HR'
  | 'FINANCE'
  | 'OPERATIONS'
  | 'TECHNICAL'
  | 'SALES'
  | 'SUPPORT'
  | 'GENERAL';

export type DesignationTrack =
  | 'INDIVIDUAL_CONTRIBUTOR'
  | 'MANAGEMENT'
  | 'EXECUTIVE';

export interface DesignationIndustryPack {
  id: string;
  name: string;
  description: string;
  designationCodes: string[];
  designationIds: string[];
  totalCount: number;
  activeCount: number;
  inactiveCount: number;
}

export interface Designation {
  id: string;
  name: string;
  code: string;
  level: number;
  leaveQuota: number;
  description?: string | null;
  category?: DesignationCategory;
  track?: DesignationTrack;
  departmentId?: string | null;
  department?: { id: string; name: string; code: string } | null;
  isPreset?: boolean;
  wfhEligible?: boolean;
  defaultRoleCode?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: {
    users: number;
    leavePolicies?: number;
    salaryGrades?: number;
  };
  users?: OrgMember[];
}

// ─── User / Profile ───────────────────────────────────────────────────────────
export interface UserProfile {
  id?: string;
  userId?: string;
  employeeCode?: string | null;
  phone?: string | null;
  personalEmail?: string | null;
  avatarUrl?: string | null;
  dateOfBirth?: string | null;
  gender?: 'MALE' | 'FEMALE' | 'OTHER' | 'PREFER_NOT_TO_SAY' | null;
  maritalStatus?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  postalCode?: string | null;
  joiningDate?: string | null;
  employmentType?: 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERN' | null;
  workLocation?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  emergencyContactRelation?: string | null;
}

export interface UserDirectReport {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  designation?: { id: string; name: string; code: string } | null;
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  defaultRoute?: string | null;
  designation?: {
    id: string;
    code: string;
    name: string;
    level?: number;
    leaveQuota: number;
    category?: DesignationCategory;
    track?: DesignationTrack;
    wfhEligible?: boolean;
  } | null;
  department?: { id: string; code: string; name: string } | null;
  workLocation?: string | null;
  shift?: { name: string; startTime: string; endTime: string } | null;
  manager?: { id: string; name: string; email: string; role?: UserRole } | null;
  directReports?: UserDirectReport[];
  isActive: boolean;
  mustChangePassword?: boolean;
  failedAttempts?: number;
  lockedUntil?: string | null;
  createdAt: string;
  updatedAt?: string;
  profile?: UserProfile | null;
  _count?: { directReports: number };
  managerId?: string | null;
  departmentId?: string | null;
  designationId?: string | null;
}

// ─── API Response shapes ───────────────────────────────────────────────────────
export interface PaginatedResponse<T> {
  data?: T[];
  users?: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface RoleMeta {
  code: UserRole;
  label: string;
  level: number;
  description: string;
  userCount?: number;
}

// ─── Performance Management Module (Phase 1) ───────────────────────────────────
export type PerformanceLevel =
  | 'COMPANY'
  | 'DEPARTMENT'
  | 'PROJECT'
  | 'TEAM'
  | 'EMPLOYEE';

export type PerformanceCycleType =
  | 'MONTHLY'
  | 'QUARTERLY'
  | 'HALF_YEARLY'
  | 'ANNUALLY'
  | 'PROBATION'
  | 'PROJECT_BASED'
  | 'AD_HOC';

export type PerformanceCycleStatus =
  | 'DRAFT'
  | 'ACTIVE'
  | 'CALIBRATION'
  | 'CLOSED';

export type GoalStatus =
  | 'NOT_STARTED'
  | 'ON_TRACK'
  | 'AT_RISK'
  | 'OFF_TRACK'
  | 'COMPLETED'
  | 'CANCELLED';

export type KpiMeasurementType =
  | 'NUMBER'
  | 'PERCENTAGE'
  | 'CURRENCY'
  | 'DURATION'
  | 'RATING'
  | 'BOOLEAN'
  | 'MILESTONE';

export type KpiDirection =
  | 'HIGHER_IS_BETTER'
  | 'LOWER_IS_BETTER'
  | 'TARGET_EXACT';

export type KpiFrequency =
  | 'WEEKLY'
  | 'MONTHLY'
  | 'QUARTERLY'
  | 'HALF_YEARLY'
  | 'ANNUALLY';

export type KpiStatus = 'ON_TRACK' | 'AT_RISK' | 'OFF_TRACK' | 'COMPLETED';

export type KpiDataSource =
  | 'MANUAL'
  | 'TASK_MANAGEMENT'
  | 'PROJECT_MILESTONES'
  | 'PROJECT_BUDGET'
  | 'TIMESHEET'
  | 'ATTENDANCE'
  | 'LEAVE'
  | 'PAYROLL'
  | 'FEEDBACK_360';

export interface PerformanceCycleItem {
  id: string;
  name: string;
  description?: string | null;
  cycleType: PerformanceCycleType;
  status: PerformanceCycleStatus;
  startDate: string;
  endDate: string;
  selfReviewDeadline?: string | null;
  managerReviewDeadline?: string | null;
  calibrationDeadline?: string | null;
  projectId?: string | null;
  project?: { id: string; name: string; code: string } | null;
  createdBy?: { id: string; name: string } | null;
  _count?: { goals: number };
  createdAt: string;
}

export interface KpiEntryItem {
  id: string;
  kpiId: string;
  value: string | number;
  note?: string | null;
  recordedAt: string;
  isAutoSynced: boolean;
}

export interface KpiDefinitionItem {
  id: string;
  goalId: string;
  name: string;
  description?: string | null;
  measurementType: KpiMeasurementType;
  direction: KpiDirection;
  unit?: string | null;
  targetValue: string | number;
  actualValue: string | number;
  weight: string | number;
  frequency: KpiFrequency;
  dataSource: KpiDataSource;
  periodLabel?: string | null;
  status: KpiStatus;
  ownerId?: string | null;
  owner?: { id: string; name: string; email?: string } | null;
  goal?: {
    id: string;
    title: string;
    level: PerformanceLevel;
    cycleId?: string | null;
    department?: { id: string; name: string } | null;
    project?: { id: string; name: string } | null;
    team?: { id: string; name: string } | null;
    employee?: { id: string; name: string } | null;
  };
  entries?: KpiEntryItem[];
  createdAt: string;
}

export interface PerformanceGoalItem {
  id: string;
  title: string;
  description?: string | null;
  level: PerformanceLevel;
  status: GoalStatus;
  weight: string | number;
  progressPercent: string | number;
  targetDate?: string | null;
  cycleId?: string | null;
  parentGoalId?: string | null;
  ownerId: string;
  employeeId?: string | null;
  teamId?: string | null;
  projectId?: string | null;
  departmentId?: string | null;
  cycle?: { id: string; name: string; cycleType: PerformanceCycleType } | null;
  parentGoal?: { id: string; title: string; level: PerformanceLevel } | null;
  owner?: { id: string; name: string; email?: string } | null;
  employee?: { id: string; name: string } | null;
  team?: { id: string; name: string; code: string } | null;
  project?: { id: string; name: string; code: string } | null;
  department?: { id: string; name: string; code: string } | null;
  kpis?: KpiDefinitionItem[];
  _count?: { childGoals: number };
  updatedAt: string;
}

export interface KpiRoleTemplateItem {
  id: string;
  designationId?: string | null;
  roleName?: string | null;
  name: string;
  description?: string | null;
  measurementType: KpiMeasurementType;
  direction: KpiDirection;
  unit?: string | null;
  defaultTarget: string | number;
  defaultWeight: string | number;
  frequency: KpiFrequency;
  dataSource: KpiDataSource;
  designation?: { id: string; name: string; code: string; level?: number } | null;
}

export interface PerformanceOverviewResponse {
  rolePerspective: {
    role: UserRole;
    isOrgAdmin: boolean;
    isDepartmentHead: boolean;
    isProjectManager: boolean;
    isTeamHead: boolean;
  };
  activeCycles: PerformanceCycleItem[];
  allCycles: PerformanceCycleItem[];
  personalSummary: {
    goalAchievement: number;
    activeGoalsCount: number;
    totalKpisCount: number;
    onTrackKpisCount: number;
  };
  levelSummaries: Array<{
    level: PerformanceLevel;
    totalGoals: number;
    avgProgress: number;
    totalKpis: number;
    onTrackKpis: number;
    atRiskKpis: number;
    offTrackKpis: number;
  }>;
  recentGoals: PerformanceGoalItem[];
}

// ─── Performance Management Module (Phase 2: 8-Dimension Reviews, 360, Recognition) ─
export type AssessmentDimension =
  | 'GOALS_KPI'
  | 'QUALITY'
  | 'PRODUCTIVITY'
  | 'COMPETENCIES'
  | 'COLLABORATION'
  | 'OWNERSHIP'
  | 'DEVELOPMENT'
  | 'VALUES_CONDUCT';

export type ReviewStatus =
  | 'NOT_STARTED'
  | 'SELF_SUBMITTED'
  | 'MANAGER_REVIEWED'
  | 'CALIBRATED'
  | 'ACKNOWLEDGED';

export type FeedbackRelationship =
  | 'PEER'
  | 'MANAGER'
  | 'DIRECT_REPORT'
  | 'CROSS_TEAM'
  | 'STAKEHOLDER';

export type FeedbackRequestStatus = 'PENDING' | 'SUBMITTED' | 'DECLINED';

export interface DimensionScoreItem {
  id: string;
  reviewId: string;
  dimension: AssessmentDimension;
  weight: string | number;
  selfScore?: string | number | null;
  selfComment?: string | null;
  managerScore?: string | number | null;
  managerComment?: string | null;
  finalScore?: string | number | null;
}

export interface PerformanceReviewItem {
  id: string;
  cycleId: string;
  revieweeId: string;
  reviewerId: string;
  status: ReviewStatus;
  selfOverallScore?: string | number | null;
  managerOverallScore?: string | number | null;
  calibratedScore?: string | number | null;
  selfSummary?: string | null;
  managerSummary?: string | null;
  submittedAt?: string | null;
  reviewedAt?: string | null;
  acknowledgedAt?: string | null;
  cycle?: {
    id: string;
    name: string;
    cycleType: PerformanceCycleType;
    status: PerformanceCycleStatus;
  };
  reviewee?: {
    id: string;
    name: string;
    email: string;
    designation?: { name: string } | null;
    department?: { name: string } | null;
  };
  reviewer?: { id: string; name: string; email: string };
  dimensionScores: DimensionScoreItem[];
  updatedAt: string;
}

export interface FeedbackResponseItem {
  id: string;
  requestId: string;
  overallRating: string | number;
  strengths: string;
  improvements?: string | null;
  comments?: string | null;
  createdAt: string;
}

export interface FeedbackRequestItem {
  id: string;
  cycleId?: string | null;
  subjectUserId: string;
  reviewerId: string;
  requestedById: string;
  relationship: FeedbackRelationship;
  status: FeedbackRequestStatus;
  isAnonymous: boolean;
  prompt?: string | null;
  submittedAt?: string | null;
  cycle?: { id: string; name: string } | null;
  subjectUser?: { id: string; name: string; email: string };
  reviewer?: { id: string; name: string; email: string };
  requestedBy?: { id: string; name: string };
  response?: FeedbackResponseItem | null;
  createdAt: string;
}

export interface PerformanceRecognitionItem {
  id: string;
  recipientId: string;
  givenById: string;
  badge: string;
  category: string;
  message: string;
  goalId?: string | null;
  isPublic: boolean;
  recipient?: {
    id: string;
    name: string;
    designation?: { name: string } | null;
  };
  givenBy?: { id: string; name: string };
  goal?: { id: string; title: string } | null;
  createdAt: string;
}

// ─── Performance Management Module (Phase 3: Role Dashboards & Drill-Down) ───
export type DashboardPerspective =
  | 'EMPLOYEE'
  | 'TEAM_HEAD'
  | 'PROJECT_MANAGER'
  | 'DEPARTMENT_HEAD'
  | 'COMPANY_EXEC';

export interface RoleDashboardResponse {
  perspective: DashboardPerspective;
  metrics: Record<string, number | null>;
  goals: PerformanceGoalItem[];
  departmentComparisons?: Array<{
    id: string;
    name: string;
    code: string;
    headcount: number;
    goalsCount: number;
    avgProgress: number;
  }>;
  lastReview?: {
    id: string;
    status: ReviewStatus;
    managerOverallScore?: string | number | null;
    selfOverallScore?: string | number | null;
    cycle?: { name: string };
  } | null;
}

export interface GoalAlignmentDetail extends PerformanceGoalItem {
  childGoals?: PerformanceGoalItem[];
}

// ─── Performance Management Module (Phase 4: Competencies, Dev, PIP, Analytics) ─
export type CompetencyCategory =
  | 'TECHNICAL'
  | 'LEADERSHIP'
  | 'BEHAVIORAL'
  | 'DOMAIN';

export type DevelopmentActionStatus =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'COMPLETED';

export type PipStatus =
  | 'ACTIVE'
  | 'EXTENDED'
  | 'COMPLETED_SUCCESS'
  | 'FAILED'
  | 'CANCELLED';

export interface CompetencyItem {
  id: string;
  name: string;
  description?: string | null;
  category: CompetencyCategory;
  myScore?: {
    id: string;
    currentLevel: number;
    notes?: string | null;
    updatedAt: string;
  } | null;
}

export interface DevelopmentActionItem {
  id: string;
  planId: string;
  title: string;
  actionType: string;
  dueDate?: string | null;
  status: DevelopmentActionStatus;
}

export interface DevelopmentPlanItem {
  id: string;
  userId: string;
  title: string;
  careerGoal?: string | null;
  status: string;
  user?: { id: string; name: string; email: string };
  actions: DevelopmentActionItem[];
}

export interface PipItem {
  id: string;
  employeeId: string;
  managerId: string;
  title: string;
  reason: string;
  goalsSummary?: string | null;
  startDate: string;
  endDate: string;
  status: PipStatus;
  outcomeNotes?: string | null;
  employee?: { id: string; name: string; email: string };
  manager?: { id: string; name: string; email: string };
  checkIns: Array<{
    id: string;
    notes: string;
    progressStatus: string;
    recordedAt: string;
    recordedBy?: { id: string; name: string };
  }>;
}

export interface PerformanceAnalyticsResponse {
  totalGoals: number;
  totalKpis: number;
  totalReviews: number;
  kpiStatusBreakdown: {
    ON_TRACK: number;
    AT_RISK: number;
    OFF_TRACK: number;
    COMPLETED: number;
  };
  ratingDistribution: Record<string, number>;
}
