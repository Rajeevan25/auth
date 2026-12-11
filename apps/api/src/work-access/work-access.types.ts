import { TaskStatus, UserRole } from '@prisma/client';

export type WorkActorRole =
  | 'ADMIN'
  | 'DEPT_HEAD'
  | 'DEPT_DEPUTY'
  | 'PROJECT_MANAGER'
  | 'PROJECT_SPONSOR'
  | 'TEAM_HEAD'
  | 'TEAM_SUB_LEADER'
  | 'TEAM_MEMBER'
  | 'ASSIGNEE'
  | 'COLLABORATOR'
  | 'WATCHER'
  | 'REVIEWER'
  | 'REPORTER';

export interface WorkUserContext {
  userId: string;
  role: UserRole;
}

export interface TaskWorkflowRuleConfig {
  fromStatus: TaskStatus;
  toStatus: TaskStatus;
  allowedActors: WorkActorRole[];
  requiresComment: boolean;
  requiresReviewer: boolean;
  isActive?: boolean;
}
