import React from 'react';
import { ModuleNavbar } from '../layout/ModuleNavbar';
import { HOME_HEALTH_NAV_SECTIONS } from './homeHealthNavigation';

interface HomeHealthSidebarProps {
  currentTab?: string;
  onTabChange?: (tab: string) => void;
}

export const HomeHealthSidebar: React.FC<HomeHealthSidebarProps> = ({ currentTab = 'dashboard', onTabChange }) => (
  <ModuleNavbar groups={HOME_HEALTH_NAV_SECTIONS} current={currentTab} onSelect={tab => onTabChange?.(tab)} />
);
