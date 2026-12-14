import React from 'react';
import { HOME_CARE_NAV_SECTIONS } from './homeCareNavigation';
import { ModuleNavbar } from '../layout/ModuleNavbar';

interface HomeCareTopNavProps {
  currentTab: string;
  onSelectTab: (tabId: string) => void;
}

export const HomeCareTopNav: React.FC<HomeCareTopNavProps> = ({ currentTab, onSelectTab }) => (
  <ModuleNavbar groups={HOME_CARE_NAV_SECTIONS} current={currentTab} onSelect={onSelectTab} />
);
