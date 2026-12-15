import { describe, it, expect } from 'vitest';
import { SIDEBAR_SECTIONS, canSeeSidebarItem } from './Sidebar';

function getVisiblePathsForRole(role: string): {
  sections: string[];
  paths: string[];
} {
  const hasAnyPermission = () => role === 'SUPER_ADMIN';
  const sections: string[] = [];
  const paths: string[] = [];

  for (const section of SIDEBAR_SECTIONS) {
    if (section.excludeRoles && section.excludeRoles.includes(role)) continue;
    if (section.strictRoles && section.roles && !section.roles.includes(role)) continue;

    const sectionPaths: string[] = [];
    for (const item of section.items) {
      if (!canSeeSidebarItem(item, role, hasAnyPermission)) continue;
      if (item.children && item.children.length > 0) {
        for (const child of item.children) {
          if (canSeeSidebarItem(child, role, hasAnyPermission)) {
            sectionPaths.push(child.to);
          }
        }
      } else {
        sectionPaths.push(item.to);
      }
    }

    if (sectionPaths.length > 0) {
      sections.push(section.title);
      paths.push(...sectionPaths);
    }
  }

  return { sections, paths };
}

describe('Sidebar visibility rules', () => {
  it('shows unified Super Admin section without My Space or duplicate links for SUPER_ADMIN', () => {
    const { sections, paths } = getVisiblePathsForRole('SUPER_ADMIN');

    expect(sections).toContain('Super Admin');
    expect(sections).not.toContain('My Space');
    expect(sections).not.toContain('Team Lead');
    expect(sections).not.toContain('Manager');

    expect(paths).toContain('/super-admin/dashboard');
    expect(paths).toContain('/super-admin/users-pulse');
    expect(paths).toContain('/super-admin/settings');
    expect(paths).toContain('/super-admin/ops');
    expect(paths).toContain('/super-admin/roles');
    // Unified Audit Logs & collapsible Company Administration
    expect(paths).toContain('/admin/audit');
    expect(paths).not.toContain('/super-admin/audit');
    expect(paths).toContain('/admin/org');
    expect(paths).toContain('/admin/access');
    expect(paths).toContain('/admin/security');
    expect(paths).toContain('/admin/config');
    expect(paths).toContain('/admin/workflows');
    expect(paths).toContain('/admin/data');
    expect(paths).not.toContain('/admin/dashboard');

    // No duplicate Leave Management or redundant Directory/System Roles
    expect(paths.filter((p) => p === '/leave/manage')).toHaveLength(1);
    expect(paths).not.toContain('/directory');
    expect(paths).not.toContain('/organization/system-roles');
    expect(paths).not.toContain('/team-lead/tasks');
    expect(paths).not.toContain('/manager/team');
  });

  it('preserves My Space for EMPLOYEE and hides Super Admin & Administration', () => {
    const { sections, paths } = getVisiblePathsForRole('EMPLOYEE');

    expect(sections).toContain('My Space');
    expect(sections).not.toContain('Super Admin');
    expect(sections).not.toContain('Administration');
    expect(paths).toContain('/workspace');
    expect(paths).not.toContain('/super-admin/dashboard');
  });

  it('shows Admin Overview, Company Administration, and Audit Logs for ADMIN without Super Admin', () => {
    const { sections, paths } = getVisiblePathsForRole('ADMIN');

    expect(sections).toContain('Administration');
    expect(sections).not.toContain('Super Admin');
    expect(paths).toContain('/admin/dashboard');
    expect(paths).toContain('/admin/org');
    expect(paths).toContain('/admin/access');
    expect(paths).toContain('/admin/security');
    expect(paths).toContain('/admin/config');
    expect(paths).toContain('/admin/workflows');
    expect(paths).toContain('/admin/data');
    expect(paths).toContain('/admin/audit');
  });

  it('preserves HR Management for HR_MANAGER and hides Super Admin', () => {
    const { sections, paths } = getVisiblePathsForRole('HR_MANAGER');

    expect(sections).toContain('HR Management');
    expect(sections).not.toContain('Super Admin');
    expect(paths).toContain('/hr/dashboard');
    expect(paths).toContain('/leave/manage');
  });
});
