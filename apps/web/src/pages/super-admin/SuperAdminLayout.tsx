import React from 'react';
import { AppPageShell } from '../../components/layout/AppPageShell';

export const SuperAdminLayout: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  return <AppPageShell>{children}</AppPageShell>;
};
