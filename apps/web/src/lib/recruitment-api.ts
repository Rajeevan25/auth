import { apiClient } from './api';

export type PositionStatus = 'DRAFT' | 'ACTIVE' | 'FROZEN' | 'CLOSED';
export type EmploymentType = 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERN';
export type RequisitionHiringType =
  | 'NEW_HEADCOUNT'
  | 'REPLACEMENT'
  | 'INTERNAL_TRANSFER'
  | 'TEMPORARY'
  | 'CONTRACT'
  | 'URGENT';
export type RequisitionPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type RequisitionStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'IN_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED';
export type ApprovalStepRole =
  | 'DEPARTMENT_HEAD'
  | 'FINANCE_MANAGER'
  | 'HR_MANAGER'
  | 'SENIOR_MANAGEMENT';
export type ApprovalStepStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SKIPPED';
export type WorkArrangement = 'OFFICE' | 'HYBRID' | 'REMOTE';
export type VacancyStatus = 'DRAFT' | 'PUBLISHED' | 'PAUSED' | 'CLOSED';
export type PublicationChannel =
  | 'CAREER_PORTAL'
  | 'INTERNAL_BOARD'
  | 'LINKEDIN'
  | 'FACEBOOK'
  | 'JOB_SITE'
  | 'AGENCY'
  | 'REFERRAL';

export interface RecruitmentOverview {
  positions: {
    total: number;
    active: number;
    approvedHeadcount: number;
    filledHeadcount: number;
    reservedHeadcount: number;
    availableHeadcount: number;
  };
  requisitions: {
    draft: number;
    inApproval: number;
    approved: number;
    rejected: number;
    cancelled: number;
  };
  vacancies: {
    draft: number;
    published: number;
    paused: number;
    closed: number;
  };
  myPendingApprovals: Array<{
    stepId: string;
    stepOrder: number;
    stepRole: ApprovalStepRole;
    requisitionId: string;
    requisitionNumber: string;
    positionTitle: string;
    departmentName: string;
    openings: number;
    priority: RequisitionPriority;
    requestedByName: string;
    submittedAt: string | null;
  }>;
}

export interface RecruitmentLookups {
  departments: Array<{
    id: string;
    name: string;
    code: string;
    headId: string | null;
    budgetCurrency: string;
  }>;
  designations: Array<{ id: string; name: string; code: string; level: number }>;
  salaryGrades: Array<{
    id: string;
    code: string;
    name: string;
    minSalary: string;
    maxSalary: string;
    currency: string;
  }>;
  managers: Array<{
    id: string;
    name: string;
    email: string;
    role: string;
    departmentId: string | null;
  }>;
  recruiters: Array<{ id: string; name: string; email: string; role: string }>;
}

export interface PositionItem {
  id: string;
  code: string;
  title: string;
  departmentId: string;
  designationId: string | null;
  jobGrade: string | null;
  reportingManagerId: string | null;
  employmentType: EmploymentType;
  workLocation: string | null;
  approvedHeadcount: number;
  filledHeadcount: number;
  reservedHeadcount: number;
  availableHeadcount: number;
  salaryGradeId: string | null;
  minSalary: string | null;
  maxSalary: string | null;
  currency: string;
  requiredQualifications: string | null;
  requiredSkills: string[];
  minExperienceYears: number;
  maxExperienceYears: number | null;
  status: PositionStatus;
  notes: string | null;
  department?: { id: string; name: string; code: string };
  designation?: { id: string; name: string; code: string; level: number } | null;
  reportingManager?: { id: string; name: string; email: string } | null;
  _count?: { requisitions: number; vacancies: number };
}

export interface RequisitionApprovalStepItem {
  id: string;
  stepOrder: number;
  stepRole: ApprovalStepRole;
  status: ApprovalStepStatus;
  decisionNotes: string | null;
  decidedAt: string | null;
  decidedBy?: { id: string; name: string } | null;
}

export interface HiringRequisitionItem {
  id: string;
  requisitionNumber: string;
  positionId: string;
  departmentId: string;
  requestedById: string;
  openings: number;
  employmentType: EmploymentType;
  hiringType: RequisitionHiringType;
  priority: RequisitionPriority;
  reason: string;
  targetJoiningDate: string | null;
  budgetMin: string | null;
  budgetMax: string | null;
  currency: string;
  status: RequisitionStatus;
  currentStepOrder: number | null;
  submittedAt: string | null;
  approvedAt: string | null;
  cancellationReason: string | null;
  revisionNumber: number;
  createdAt: string;
  position: {
    id: string;
    code: string;
    title: string;
    approvedHeadcount: number;
    filledHeadcount: number;
  };
  department: { id: string; name: string; code: string; headId: string | null };
  requestedBy: { id: string; name: string; email: string };
  approvalSteps: RequisitionApprovalStepItem[];
  _count?: { vacancies: number };
}

export interface JobVacancyItem {
  id: string;
  vacancyCode: string;
  slug: string;
  title: string;
  requisitionId: string | null;
  positionId: string;
  departmentId: string;
  openings: number;
  workArrangement: WorkArrangement;
  employmentType: EmploymentType;
  location: string | null;
  minExperienceYears: number;
  maxExperienceYears: number | null;
  salaryMin: string | null;
  salaryMax: string | null;
  currency: string;
  isSalaryConfidential: boolean;
  applicationDeadline: string | null;
  hiringManagerId: string | null;
  recruiterId: string | null;
  status: VacancyStatus;
  publishedAt: string | null;
  closedAt: string | null;
  jdOverview: string | null;
  jdAboutCompany: string | null;
  jdResponsibilities: string | null;
  jdRequiredQualifications: string | null;
  jdTechnicalSkills: string[];
  jdSoftSkills: string[];
  jdExperienceText: string | null;
  jdPreferredQualifications: string | null;
  jdSalaryAndBenefits: string | null;
  jdWorkLocation: string | null;
  jdApplicationInstructions: string | null;
  position: { id: string; code: string; title: string };
  department: { id: string; name: string; code: string };
  requisition?: { id: string; requisitionNumber: string; status: RequisitionStatus } | null;
  hiringManager?: { id: string; name: string; email: string } | null;
  recruiter?: { id: string; name: string; email: string } | null;
  channels: Array<{
    id: string;
    channel: PublicationChannel;
    externalUrl: string | null;
    isActive: boolean;
    publishedAt: string;
  }>;
}

export interface ApprovalStepConfig {
  stepOrder: number;
  stepRole: ApprovalStepRole;
  label: string;
  required: boolean;
}

export const getRecruitmentOverview = () =>
  apiClient.get<{ success: boolean; overview: RecruitmentOverview }>('/recruitment/overview');

export const getRecruitmentLookups = () =>
  apiClient.get<{ success: boolean } & RecruitmentLookups>('/recruitment/lookups');

export const getPositions = (params?: Record<string, string>) =>
  apiClient.get<{ success: boolean; positions: PositionItem[] }>('/recruitment/positions', { params });

export const createPosition = (data: Record<string, unknown>) =>
  apiClient.post<{ success: boolean; position: PositionItem }>('/recruitment/positions', data);

export const updatePosition = (id: string, data: Record<string, unknown>) =>
  apiClient.patch<{ success: boolean; position: PositionItem }>(`/recruitment/positions/${id}`, data);

export const getRequisitions = (params?: Record<string, string>) =>
  apiClient.get<{ success: boolean; requisitions: HiringRequisitionItem[] }>('/recruitment/requisitions', { params });

export const createRequisition = (data: Record<string, unknown>) =>
  apiClient.post<{ success: boolean; requisition: HiringRequisitionItem }>('/recruitment/requisitions', data);

export const submitRequisition = (id: string) =>
  apiClient.post<{ success: boolean; requisition: HiringRequisitionItem }>(`/recruitment/requisitions/${id}/submit`);

export const decideRequisitionStep = (
  requisitionId: string,
  stepId: string,
  data: { decision: 'APPROVED' | 'REJECTED'; notes?: string },
) =>
  apiClient.post<{ success: boolean; requisition: HiringRequisitionItem }>(
    `/recruitment/requisitions/${requisitionId}/steps/${stepId}/decide`,
    data,
  );

export const cancelRequisition = (id: string, reason: string) =>
  apiClient.post<{ success: boolean; requisition: HiringRequisitionItem }>(
    `/recruitment/requisitions/${id}/cancel`,
    { reason },
  );

export const getVacancies = (params?: Record<string, string>) =>
  apiClient.get<{ success: boolean; vacancies: JobVacancyItem[] }>('/recruitment/vacancies', { params });

export const createVacancy = (data: Record<string, unknown>) =>
  apiClient.post<{ success: boolean; vacancy: JobVacancyItem }>('/recruitment/vacancies', data);

export const updateVacancy = (id: string, data: Record<string, unknown>) =>
  apiClient.patch<{ success: boolean; vacancy: JobVacancyItem }>(`/recruitment/vacancies/${id}`, data);

export const publishVacancy = (
  id: string,
  channels: Array<{ channel: PublicationChannel; externalUrl?: string | null }>,
) =>
  apiClient.post<{ success: boolean; vacancy: JobVacancyItem }>(`/recruitment/vacancies/${id}/publish`, {
    channels,
  });

export const closeVacancy = (id: string) =>
  apiClient.post<{ success: boolean; vacancy: JobVacancyItem }>(`/recruitment/vacancies/${id}/close`);

export const getApprovalConfig = () =>
  apiClient.get<{ success: boolean; steps: ApprovalStepConfig[] }>('/recruitment/approval-config');

export const updateApprovalConfig = (steps: ApprovalStepConfig[]) =>
  apiClient.put<{ success: boolean; steps: ApprovalStepConfig[] }>('/recruitment/approval-config', {
    steps,
  });


// ─── Phase 2: Candidates, Applications, Pipeline & Communications ─────────────

export type CandidateSource =
  | 'CAREER_PORTAL'
  | 'INTERNAL_BOARD'
  | 'LINKEDIN'
  | 'FACEBOOK'
  | 'JOB_SITE'
  | 'AGENCY'
  | 'REFERRAL'
  | 'DIRECT';

export type ApplicationStatus =
  | 'NEW'
  | 'SCREENING'
  | 'SHORTLISTED'
  | 'ASSESSMENT_PENDING'
  | 'ASSESSMENT_COMPLETED'
  | 'INTERVIEW_SCHEDULED'
  | 'INTERVIEW_IN_PROGRESS'
  | 'INTERVIEW_PASSED'
  | 'INTERVIEW_FAILED'
  | 'FINAL_REVIEW'
  | 'SELECTED'
  | 'OFFER_PREPARATION'
  | 'OFFER_SENT'
  | 'OFFER_ACCEPTED'
  | 'OFFER_DECLINED'
  | 'HIRED'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'ON_HOLD';

export interface CandidateDocumentItem {
  id: string;
  type: string;
  fileName: string;
  sizeBytes?: number;
  uploadedAt?: string;
}

export interface CandidateItem {
  id: string;
  candidateCode: string;
  fullName: string;
  email: string;
  phone: string | null;
  location: string | null;
  currentTitle: string | null;
  currentCompany: string | null;
  totalExperienceYears: string | null;
  expectedSalary: string | null;
  expectedCurrency: string;
  skills: string[];
  source: CandidateSource;
  tags: string[];
  overallStatus: string;
  createdAt: string;
  assignedRecruiter?: { id: string; name: string } | null;
  documents: CandidateDocumentItem[];
  _count?: { applications: number };
}

export interface PipelineStageItem {
  id: string;
  templateId: string;
  name: string;
  stageOrder: number;
  mappedStatus: ApplicationStatus;
  color: string;
  isTerminal: boolean;
}

export interface PipelineTemplateItem {
  id: string;
  name: string;
  description: string | null;
  isDefault: boolean;
  stages: PipelineStageItem[];
}

export interface ApplicationItem {
  id: string;
  applicationCode: string;
  candidateId: string;
  vacancyId: string;
  source: CandidateSource;
  status: ApplicationStatus;
  score: string | null;
  recruiterNotes: string | null;
  rejectionReason: string | null;
  appliedAt: string;
  candidate: {
    id: string;
    candidateCode: string;
    fullName: string;
    email: string;
    phone: string | null;
    currentTitle: string | null;
    totalExperienceYears: string | null;
    skills: string[];
    documents: CandidateDocumentItem[];
  };
  vacancy: {
    id: string;
    vacancyCode: string;
    title: string;
    department: { id: string; name: string };
    pipelineTemplateId: string | null;
  };
  currentStage: PipelineStageItem | null;
  assignedRecruiter?: { id: string; name: string } | null;
}

export interface CommunicationTemplateItem {
  id: string;
  code: string;
  name: string;
  channel: string;
  subject: string;
  bodyTemplate: string;
}

export interface CommunicationLogItem {
  id: string;
  channel: string;
  recipient: string;
  subject: string;
  body: string;
  status: string;
  sentAt: string;
  candidate?: { id: string; fullName: string; email: string } | null;
  application?: { id: string; applicationCode: string; vacancy: { title: string } } | null;
}

export const getPipelines = () =>
  apiClient.get<{ success: boolean; pipelines: PipelineTemplateItem[] }>('/recruitment/pipelines');

export const getCandidates = (params?: Record<string, string>) =>
  apiClient.get<{ success: boolean; candidates: CandidateItem[] }>('/recruitment/candidates', { params });

export const createCandidate = (data: Record<string, unknown>) =>
  apiClient.post<{ success: boolean; candidate: CandidateItem }>('/recruitment/candidates', data);

export const getApplications = (params?: Record<string, string>) =>
  apiClient.get<{ success: boolean; applications: ApplicationItem[] }>('/recruitment/applications', { params });

export const createApplication = (data: Record<string, unknown>) =>
  apiClient.post<{ success: boolean; application: ApplicationItem }>('/recruitment/applications', data);

export const moveApplicationStage = (
  id: string,
  data: { toStageId?: string; toStatus?: ApplicationStatus; note?: string; rejectionReason?: string },
) =>
  apiClient.post<{ success: boolean; application: ApplicationItem }>(
    `/recruitment/applications/${id}/move-stage`,
    data,
  );

export const getCommunicationTemplates = () =>
  apiClient.get<{ success: boolean; templates: CommunicationTemplateItem[] }>(
    '/recruitment/communications/templates',
  );

export const createCommunicationTemplate = (data: Record<string, unknown>) =>
  apiClient.post<{ success: boolean; template: CommunicationTemplateItem }>(
    '/recruitment/communications/templates',
    data,
  );

export const getCommunicationLogs = () =>
  apiClient.get<{ success: boolean; logs: CommunicationLogItem[] }>(
    '/recruitment/communications/logs',
  );

export const sendCommunication = (data: Record<string, unknown>) =>
  apiClient.post<{ success: boolean; log: CommunicationLogItem }>(
    '/recruitment/communications/send',
    data,
  );

// ─── Public Career Portal & Candidate Portal APIs ─────────────────────────────

export const getPublicVacancies = (params?: Record<string, string>) =>
  apiClient.get<{ success: boolean; vacancies: JobVacancyItem[] }>(
    '/public/careers/vacancies',
    { params },
  );

export const getPublicVacancyBySlug = (slug: string) =>
  apiClient.get<{ success: boolean; vacancy: JobVacancyItem }>(
    `/public/careers/vacancies/${slug}`,
  );

export const applyToPublicVacancy = (slug: string, data: Record<string, unknown>) =>
  apiClient.post<{
    success: boolean;
    applicationCode: string;
    vacancyTitle: string;
    portalToken: string;
  }>(`/public/careers/vacancies/${slug}/apply`, data);

export const requestCandidateMagicLink = (email: string) =>
  apiClient.post<{ success: boolean; sent: boolean }>(
    '/candidate/auth/request-link',
    { email },
  );

export const getCandidatePortalState = (token: string) =>
  apiClient.get<{
    success: boolean;
    candidate: {
      id: string;
      candidateCode: string;
      fullName: string;
      email: string;
      phone: string | null;
      location: string | null;
      currentTitle: string | null;
      currentCompany: string | null;
      skills: string[];
    };
    applications: Array<{
      id: string;
      applicationCode: string;
      status: ApplicationStatus;
      appliedAt: string;
      vacancy: {
        id: string;
        vacancyCode: string;
        slug: string;
        title: string;
        location: string | null;
        workArrangement: WorkArrangement;
        department: { name: string };
      };
      currentStage: { name: string; color: string } | null;
    }>;
    documents: CandidateDocumentItem[];
  }>('/candidate/portal', {
    headers: { 'x-candidate-token': token },
  });

export const withdrawCandidatePortalApplication = (
  token: string,
  applicationId: string,
  reason?: string,
) =>
  apiClient.post(
    `/candidate/portal/applications/${applicationId}/withdraw`,
    { reason },
    { headers: { 'x-candidate-token': token } },
  );


// ─── Phase 3: Interviews, Interviewers, Platforms, Questions & Evaluations ────

export type InterviewFormat =
  | 'ONLINE'
  | 'IN_PERSON'
  | 'PHONE'
  | 'TECHNICAL_ASSESSMENT'
  | 'GROUP'
  | 'PANEL'
  | 'PRACTICAL_TEST'
  | 'ASSESSMENT_CENTRE';

export type InterviewPlatformType =
  | 'MS_TEAMS'
  | 'ZOOM'
  | 'GOOGLE_MEET'
  | 'WEBEX'
  | 'CUSTOM_URL'
  | 'PHYSICAL_LOCATION'
  | 'TELEPHONE';

export type InterviewRecommendation =
  | 'STRONG_HIRE'
  | 'HIRE'
  | 'HOLD'
  | 'NO_HIRE'
  | 'STRONG_NO_HIRE';

export interface InterviewerProfileItem {
  id: string;
  userId: string | null;
  externalName: string | null;
  externalEmail: string | null;
  departmentName: string | null;
  designationTitle: string | null;
  expertise: string[];
  skillCategories: string[];
  weeklyCapacity: number;
  isExternal: boolean;
  user?: { id: string; name: string; email: string; role: string } | null;
  _count?: { assignments: number };
}

export interface InterviewPlatformConfigItem {
  id: string;
  platformType: InterviewPlatformType;
  displayName: string;
  connectedAccount: string | null;
  isConnected: boolean;
  defaultDurationMinutes: number;
  autoCreateMeetings: boolean;
  instructionsTemplate: string | null;
}

export interface EvaluationTemplateItem {
  id: string;
  name: string;
  interviewType: string;
  passingScore: string;
  criteria: Array<{
    id: string;
    area: string;
    weightPercent: number;
    description: string | null;
  }>;
}

export interface InterviewItem {
  id: string;
  interviewCode: string;
  applicationId: string;
  scheduledStartUtc: string;
  scheduledEndUtc: string;
  candidateTimeZone: string;
  format: InterviewFormat;
  platformType: InterviewPlatformType;
  meetingLink: string | null;
  location: string | null;
  status: 'SCHEDULED' | 'RESCHEDULED' | 'COMPLETED' | 'CANCELLED';
  instructions: string | null;
  application: {
    id: string;
    applicationCode: string;
    candidate: { id: string; fullName: string; email: string };
    vacancy: { id: string; vacancyCode: string; title: string };
  };
  round?: { id: string; roundNumber: number; name: string } | null;
  assignments: Array<{
    id: string;
    role: string;
    interviewer: {
      id: string;
      userId: string | null;
      externalName: string | null;
      isExternal: boolean;
      user?: { id: string; name: string; email: string } | null;
    };
    evaluation?: {
      id: string;
      weightedScore?: string;
      recommendation?: InterviewRecommendation;
      strengths?: string | null;
      improvements?: string | null;
      submittedAt: string;
      redacted?: boolean;
    } | null;
  }>;
}

export interface QuestionBankItem {
  id: string;
  questionCode: string;
  question: string;
  category: string;
  skill: string;
  difficulty: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT';
  expectedAnswer: string | null;
  evaluationCriteria: string | null;
  suggestedMinutes: number;
}

export const getInterviewers = () =>
  apiClient.get<{ success: boolean; interviewers: InterviewerProfileItem[] }>(
    '/recruitment/interviewers',
  );

export const createInterviewer = (data: Record<string, unknown>) =>
  apiClient.post<{ success: boolean; interviewer: InterviewerProfileItem }>(
    '/recruitment/interviewers',
    data,
  );

export const getInterviewPlatforms = () =>
  apiClient.get<{ success: boolean; platforms: InterviewPlatformConfigItem[] }>(
    '/recruitment/platforms',
  );

export const upsertInterviewPlatform = (data: Record<string, unknown>) =>
  apiClient.put<{ success: boolean; platform: InterviewPlatformConfigItem }>(
    '/recruitment/platforms',
    data,
  );

export const getEvaluationTemplates = () =>
  apiClient.get<{ success: boolean; templates: EvaluationTemplateItem[] }>(
    '/recruitment/evaluation-templates',
  );

export const getInterviews = (params?: Record<string, string>) =>
  apiClient.get<{ success: boolean; interviews: InterviewItem[] }>(
    '/recruitment/interviews',
    { params },
  );

export const scheduleInterview = (data: Record<string, unknown>) =>
  apiClient.post<{ success: boolean; interview: InterviewItem }>(
    '/recruitment/interviews',
    data,
  );

export const cancelInterview = (id: string, reason: string) =>
  apiClient.post<{ success: boolean; interview: InterviewItem }>(
    `/recruitment/interviews/${id}/cancel`,
    { reason },
  );

export const submitInterviewEvaluation = (
  interviewId: string,
  data: Record<string, unknown>,
) =>
  apiClient.post(`/recruitment/interviews/${interviewId}/evaluations`, data);

export const getQuestions = (params?: Record<string, string>) =>
  apiClient.get<{ success: boolean; questions: QuestionBankItem[] }>(
    '/recruitment/questions',
    { params },
  );

export const createQuestion = (data: Record<string, unknown>) =>
  apiClient.post<{ success: boolean; question: QuestionBankItem }>(
    '/recruitment/questions',
    data,
  );


// ─── Phase 4: Selection, Offers, Pre-boarding & Day-1 Handover ────────────────

export type SelectionDecisionType =
  | 'SELECTED'
  | 'REJECTED'
  | 'HOLD'
  | 'ADDITIONAL_INTERVIEW'
  | 'ALTERNATIVE_POSITION';

export type OfferStatus =
  | 'DRAFT'
  | 'HR_REVIEW'
  | 'SALARY_APPROVAL'
  | 'MGMT_APPROVAL'
  | 'SENT'
  | 'ACCEPTED'
  | 'DECLINED'
  | 'EXPIRED'
  | 'WITHDRAWN';

export type PreEmploymentCheckType =
  | 'BACKGROUND'
  | 'REFERENCE'
  | 'EDUCATION'
  | 'ID_RIGHT_TO_WORK'
  | 'MEDICAL';

export type PreEmploymentCheckStatus =
  | 'PENDING'
  | 'IN_PROGRESS'
  | 'CLEARED'
  | 'FAILED'
  | 'WAIVED';

export interface SelectionDecisionItem {
  id: string;
  applicationId: string;
  decision: SelectionDecisionType;
  justification: string;
  decidedAt: string;
  decidedBy: { id: string; name: string; email: string };
  application: {
    id: string;
    applicationCode: string;
    candidate: { id: string; fullName: string; email: string };
    vacancy: { id: string; vacancyCode: string; title: string };
  };
}

export interface OfferItem {
  id: string;
  offerNumber: string;
  applicationId: string;
  proposedJoiningDate: string;
  basicSalary: string;
  grossSalary: string;
  currency: string;
  probationMonths: number;
  leaveQuota: number;
  status: OfferStatus;
  letterHtml: string | null;
  revisionNumber: number;
  sentAt: string | null;
  acceptedAt: string | null;
  declinedAt: string | null;
  application: {
    id: string;
    applicationCode: string;
    candidate: { id: string; fullName: string; email: string };
    vacancy: { id: string; vacancyCode: string; title: string };
  };
}

export interface HandoverItem {
  id: string;
  applicationId: string;
  offerId: string;
  status: 'PREBOARDING' | 'READY_TO_JOIN' | 'JOINED' | 'NO_SHOW';
  confirmedJoiningDate: string | null;
  workEmail: string | null;
  createdUserId: string | null;
  completedAt: string | null;
  offer: OfferItem;
  application: {
    id: string;
    applicationCode: string;
    candidate: {
      id: string;
      candidateCode: string;
      fullName: string;
      email: string;
      phone: string | null;
    };
    vacancy: { id: string; vacancyCode: string; title: string };
    preEmploymentChecks: Array<{
      id: string;
      checkType: PreEmploymentCheckType;
      status: PreEmploymentCheckStatus;
      notes: string | null;
    }>;
  };
}

export const getSelectionDecisions = () =>
  apiClient.get<{ success: boolean; decisions: SelectionDecisionItem[] }>(
    '/recruitment/selection',
  );

export const recordSelectionDecision = (data: Record<string, unknown>) =>
  apiClient.post<{ success: boolean; decision: SelectionDecisionItem }>(
    '/recruitment/selection',
    data,
  );

export const getOffers = () =>
  apiClient.get<{ success: boolean; offers: OfferItem[] }>('/recruitment/offers');

export const createOffer = (data: Record<string, unknown>) =>
  apiClient.post<{ success: boolean; offer: OfferItem }>('/recruitment/offers', data);

export const advanceOfferStatus = (
  id: string,
  targetStatus: 'HR_REVIEW' | 'SALARY_APPROVAL' | 'MGMT_APPROVAL' | 'WITHDRAWN',
  notes?: string,
) =>
  apiClient.post(`/recruitment/offers/${id}/advance`, { targetStatus, notes });

export const sendOffer = (id: string) =>
  apiClient.post(`/recruitment/offers/${id}/send`);

export const getHandovers = () =>
  apiClient.get<{ success: boolean; handovers: HandoverItem[] }>(
    '/recruitment/handovers',
  );

export const updatePreEmploymentCheck = (
  applicationId: string,
  data: {
    checkType: PreEmploymentCheckType;
    status: PreEmploymentCheckStatus;
    notes?: string;
  },
) =>
  apiClient.post(`/recruitment/handovers/applications/${applicationId}/checks`, data);

export const confirmJoinedHandover = (
  handoverId: string,
  data: { workEmail: string; confirmedJoiningDate?: string; notes?: string },
) =>
  apiClient.post(`/recruitment/handovers/${handoverId}/confirm-joined`, data);

export const getCandidatePortalOffers = (token: string) =>
  apiClient.get<{ success: boolean; offers: OfferItem[] }>(
    '/candidate/portal/offers',
    { headers: { 'x-candidate-token': token } },
  );

export const respondCandidateOffer = (
  token: string,
  offerId: string,
  data: { response: 'ACCEPTED' | 'DECLINED'; declineReason?: string },
) =>
  apiClient.post(`/candidate/portal/offers/${offerId}/respond`, data, {
    headers: { 'x-candidate-token': token },
  });


// ─── Phase 5: Analytics, Expenses & Retention ─────────────────────────────────

export type RecruitmentExpenseCategory =
  | 'JOB_BOARD'
  | 'AGENCY_FEE'
  | 'ASSESSMENT'
  | 'BACKGROUND_CHECK'
  | 'REFERRAL_BONUS'
  | 'ADVERTISING'
  | 'TRAVEL'
  | 'OTHER';

export interface RecruitmentAnalyticsResponse {
  kpis: {
    openVacancies: number;
    approvedHeadcount: number;
    filledHeadcount: number;
    applicationsReceived: number;
    shortlistedCount: number;
    interviewsScheduled: number;
    interviewsCompleted: number;
    offersIssued: number;
    offersAccepted: number;
    offerAcceptanceRate: number;
    hiredCount: number;
    hiringRate: number;
    avgTimeToHireDays: number;
    avgTimeToFillDays: number;
    totalRecruitmentCost: number;
    costPerHire: number;
  };
  funnel: Array<{ status: string; count: number }>;
  sourceEffectiveness: Array<{
    source: string;
    applications: number;
    shortlisted: number;
    hired: number;
    hireConversionPct: number;
  }>;
  departmentReport: Array<{
    departmentId: string;
    departmentName: string;
    approvedHeadcount: number;
    filledHeadcount: number;
    openVacancies: number;
    hiresRecorded: number;
  }>;
  interviewerWorkload: Array<{
    interviewerId: string;
    name: string;
    weeklyCapacity: number;
    assignedInterviews: number;
    completedEvaluations: number;
  }>;
}

export interface RecruitmentExpenseItem {
  id: string;
  expenseCode: string;
  category: RecruitmentExpenseCategory;
  description: string;
  amount: string;
  currency: string;
  incurredAt: string;
  recordedBy: { id: string; name: string };
}

export interface RetentionConfigItem {
  name: string;
  rejectedRetentionDays: number;
  withdrawnRetentionDays: number;
  autoAnonymizeEnabled: boolean;
}

export const getRecruitmentAnalytics = () =>
  apiClient.get<{ success: boolean; analytics: RecruitmentAnalyticsResponse }>(
    '/recruitment/analytics',
  );

export const getRecruitmentExpenses = () =>
  apiClient.get<{ success: boolean; expenses: RecruitmentExpenseItem[] }>(
    '/recruitment/expenses',
  );

export const createRecruitmentExpense = (data: Record<string, unknown>) =>
  apiClient.post<{ success: boolean; expense: RecruitmentExpenseItem }>(
    '/recruitment/expenses',
    data,
  );

export const getRetentionConfig = () =>
  apiClient.get<{ success: boolean; config: RetentionConfigItem }>(
    '/recruitment/retention-config',
  );

export const updateRetentionConfig = (data: RetentionConfigItem) =>
  apiClient.put<{ success: boolean; config: RetentionConfigItem }>(
    '/recruitment/retention-config',
    data,
  );

export const runRetentionAnonymization = () =>
  apiClient.post<{ success: boolean; anonymizedCount: number }>(
    '/recruitment/retention/run',
  );
