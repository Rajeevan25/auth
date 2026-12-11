export interface WorkPermissionDef {
  key: string;
  module: 'DEPARTMENT' | 'PROJECT' | 'TEAM' | 'TASK';
  description: string;
}

export const WORK_PERMISSION_CATALOGUE: WorkPermissionDef[] = [
  { key: 'department.view', module: 'DEPARTMENT', description: 'View authorized department workspace' },
  { key: 'department.manage', module: 'DEPARTMENT', description: 'Manage department settings and structure' },
  { key: 'department.members.view', module: 'DEPARTMENT', description: 'View department member directory' },
  { key: 'department.members.manage', module: 'DEPARTMENT', description: 'Manage department members' },
  { key: 'department.leadership.manage', module: 'DEPARTMENT', description: 'Assign department head and deputies' },

  { key: 'project.view', module: 'PROJECT', description: 'View assigned projects' },
  { key: 'project.create', module: 'PROJECT', description: 'Create projects' },
  { key: 'project.update', module: 'PROJECT', description: 'Update project details and milestones' },
  { key: 'project.approve', module: 'PROJECT', description: 'Approve or reject project proposals' },
  { key: 'project.archive', module: 'PROJECT', description: 'Archive completed projects' },
  { key: 'project.assign_manager', module: 'PROJECT', description: 'Assign project manager' },
  { key: 'project.close', module: 'PROJECT', description: 'Confirm project closure' },
  { key: 'project.member.assign', module: 'PROJECT', description: 'Manage project members' },
  { key: 'project.team.create', module: 'PROJECT', description: 'Create teams within a project' },
  { key: 'project.team.manage', module: 'PROJECT', description: 'Manage project teams' },
  { key: 'project.risk.manage', module: 'PROJECT', description: 'Manage project risks and issues' },
  { key: 'project.change.request', module: 'PROJECT', description: 'Submit project change requests' },
  { key: 'project.change.approve', module: 'PROJECT', description: 'Approve project change requests' },

  { key: 'team.view', module: 'TEAM', description: 'View project team details and boards' },
  { key: 'team.manage', module: 'TEAM', description: 'Manage team settings and leadership' },
  { key: 'team.assign_tasks', module: 'TEAM', description: 'Assign tasks to team members' },
  { key: 'team.reassign_tasks', module: 'TEAM', description: 'Reassign tasks within team' },
  { key: 'team.review_tasks', module: 'TEAM', description: 'Review submitted team tasks' },
  { key: 'team.approve_tasks', module: 'TEAM', description: 'Approve or request changes on team tasks' },
  { key: 'team.members.manage', module: 'TEAM', description: 'Add or remove team members' },
  { key: 'team.act_as_leader', module: 'TEAM', description: 'Cover for team leader when delegated' },

  { key: 'task.view', module: 'TASK', description: 'View authorized tasks' },
  { key: 'task.create', module: 'TASK', description: 'Create tasks' },
  { key: 'task.assign', module: 'TASK', description: 'Assign tasks' },
  { key: 'task.update', module: 'TASK', description: 'Update task details' },
  { key: 'task.create_subtask', module: 'TASK', description: 'Create subtasks under assigned tasks' },
  { key: 'task.update_subtask', module: 'TASK', description: 'Update subtasks' },
  { key: 'task.submit_review', module: 'TASK', description: 'Submit tasks for review' },
  { key: 'task.approve', module: 'TASK', description: 'Approve reviewed tasks' },
  { key: 'task.request_changes', module: 'TASK', description: 'Request changes on reviewed tasks' },
  { key: 'task.reopen', module: 'TASK', description: 'Reopen approved tasks' },
  { key: 'task.delete', module: 'TASK', description: 'Cancel or delete tasks' },
  { key: 'task.override', module: 'TASK', description: 'Perform reason-required workflow override' },
  { key: 'task.reassign_reviewer', module: 'TASK', description: 'Change task reviewer' },
];

export const SUB_LEADER_DELEGATABLE_PERMS = [
  'team.assign_tasks',
  'team.reassign_tasks',
  'team.review_tasks',
  'team.approve_tasks',
  'team.members.manage',
  'team.act_as_leader',
  'task.approve',
  'task.request_changes',
] as const;

export const DEPT_DEPUTY_DELEGATABLE_PERMS = [
  'department.view',
  'department.manage',
  'department.members.view',
  'department.members.manage',
  'project.create',
  'project.approve',
  'project.assign_manager',
  'task.override',
] as const;
