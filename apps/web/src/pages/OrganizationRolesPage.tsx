import React from 'react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { RolesPermissionsWorkspace } from '../components/admin/RolesPermissionsWorkspace';

export const OrganizationRolesPage: React.FC<{ mode: 'admin' | 'super-admin' }> = ({
  mode,
}) => {
  return (
    <AppPageShell>
      <RolesPermissionsWorkspace mode={mode} />
    </AppPageShell>
  );
};
