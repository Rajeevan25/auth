import React from 'react';
import { AppPageShell } from '../../components/layout/AppPageShell';

export const AdminConsoleLayout: React.FC<{
  children: React.ReactNode;
  embedded?: boolean;
}> = ({ children, embedded = false }) => {
  if (embedded) {
    return <>{children}</>;
  }
  return <AppPageShell>{children}</AppPageShell>;
};
