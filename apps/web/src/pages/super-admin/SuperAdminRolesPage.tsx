import React from 'react';
import { SuperAdminLayout } from './SuperAdminLayout';
import { RolesPermissionsWorkspace } from '../../components/admin/RolesPermissionsWorkspace';

export const SuperAdminRolesPage: React.FC = () => {
  return (
    <SuperAdminLayout>
      <RolesPermissionsWorkspace mode="super-admin" />
    </SuperAdminLayout>
  );
};
