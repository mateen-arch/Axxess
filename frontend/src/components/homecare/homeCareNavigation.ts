export interface HomeCareNavNode {
  id: string;
  label: string;
  badge?: string;
  children?: HomeCareNavNode[];
}

export const HOME_CARE_NAV_SECTIONS: HomeCareNavNode[] = [
  {
    id: 'home',
    label: 'Home',
    children: [
      { id: 'alert-center', label: 'Alert Center' },
      {
        id: 'home-my-account',
        label: 'My Account',
        children: [
          { id: 'edit-profile', label: 'Edit Profile' },
          { id: 'reset-signature', label: 'Reset Signature' },
        ],
      },
      { id: 'qa-center', label: 'Quality Assurance (QA) Center' },
      { id: 'my-schedule', label: 'My Schedule' },
      { id: 'dashboard', label: 'My Dashboard' },
      { id: 'my-messages', label: 'My Messages' },
    ],
  },
  {
    id: 'create',
    label: 'Create',
    children: [
      {
        id: 'create-client',
        label: 'Client',
        children: [
          { id: 'create-non-medical-client', label: 'Non-medical client' },
          { id: 'create-medical-client', label: 'Medical client' },
        ],
      },
      {
        id: 'create-referral',
        label: 'Referral',
        children: [
          { id: 'create-non-medical-referral', label: 'Non-medical referral' },
          { id: 'create-medical-referral', label: 'Medical referral' },
        ],
      },
      { id: 'create-inquiry', label: 'Inquiry' },
      { id: 'create-care-period', label: 'Care Period' },
      { id: 'create-message', label: 'Message' },
      { id: 'create-communication-note', label: 'Communication Note' },
      { id: 'create-order', label: 'Order' },
      { id: 'create-physician', label: 'Physician' },
      { id: 'create-incident-log', label: 'Incident Log' },
      { id: 'create-client-infection-log', label: 'Client Infection Log' },
      { id: 'create-f2f-encounter', label: 'Physician Face to Face Encounter' },
      { id: 'create-face-to-face-encounter', label: 'Face-to-Face Encounter' },
      { id: 'create-treatment', label: 'Treatment' },
    ],
  },
  {
    id: 'view',
    label: 'View',
    children: [
      {
        id: 'orders-management',
        label: 'Orders Management',
        children: [
          { id: 'orders-pending-co-signature', label: 'Orders Pending Co-Signature' },
          { id: 'orders-to-be-sent', label: 'Orders To Be Sent' },
          { id: 'orders-pending-physician-signature', label: 'Orders Pending Physician Signature' },
          { id: 'orders-history', label: 'Orders History' },
        ],
      },
      {
        id: 'oasis-management',
        label: 'OASIS Management',
        children: [
          { id: 'oasis-ready-for-export', label: 'OASIS Ready for Export' },
          { id: 'exported-oasis', label: 'Exported OASIS' },
          { id: 'not-exported-oasis', label: 'Not Exported OASIS' },
        ],
      },
      {
        id: 'view-lists',
        label: 'Lists',
        children: [
          { id: 'list-clients', label: 'Clients' },
          { id: 'list-referrals', label: 'Referrals' },
          { id: 'list-inquiry', label: 'Inquiry' },
          { id: 'list-templates', label: 'Templates' },
          { id: 'list-physicians', label: 'Physicians' },
          { id: 'list-incident-logs', label: 'Incident Logs' },
          { id: 'list-client-infection-logs', label: 'Client Infection Logs' },
          { id: 'list-communication-notes', label: 'Communication Notes' },
          { id: 'list-missed-visits', label: 'Missed Visits' },
          { id: 'list-treatments', label: 'Treatments' },
        ],
      },
      { id: 'print-queue', label: 'Print Queue' },
    ],
  },
  {
    id: 'clients',
    label: 'Clients',
    children: [
      { id: 'client-center', label: 'Client Center' },
      { id: 'clients-referrals', label: 'Referrals' },
      { id: 'clients-inquiry', label: 'Inquiry' },
      { id: 'pending-admissions', label: 'Pending Admissions' },
      { id: 'non-admissions', label: 'Non-Admissions' },
      { id: 'hospitalization-logs', label: 'Hospitalization Logs' },
      { id: 'deleted-clients', label: 'Deleted Clients' },
    ],
  },
  {
    id: 'schedule',
    label: 'Schedule',
    children: [
      { id: 'schedule-center', label: 'Schedule Center' },
      { id: 'schedule-my-schedule', label: 'My Schedule' },
      { id: 'unassigned-shifts', label: 'Unassigned Shifts' },
      { id: 'organization-schedule', label: 'Organization Schedule' },
      { id: 'copy-week', label: 'Copy Week' },
      { id: 'schedule-pending-co-signature', label: 'Pending Co-Signature' },
    ],
  },
  {
    id: 'admin',
    label: 'Admin',
    children: [
      {
        id: 'admin-new',
        label: 'New',
        children: [
          {
            id: 'admin-new-referral',
            label: 'Referral',
            children: [
              { id: 'admin-new-non-medical-referral', label: 'Non-Medical Referral' },
              { id: 'admin-new-medical-referral', label: 'Medical Referral' },
            ],
          },
          {
            id: 'admin-new-client',
            label: 'Client',
            children: [
              { id: 'admin-new-non-medical-client', label: 'Non-Medical Client' },
              { id: 'admin-new-medical-client', label: 'Medical Client' },
            ],
          },
          { id: 'admin-new-inquiry', label: 'Inquiry' },
          { id: 'admin-new-care-period', label: 'Care Period' },
          { id: 'admin-new-communication-note', label: 'Communication Note' },
          { id: 'admin-new-order', label: 'Order' },
          { id: 'admin-new-physician', label: 'Physician' },
          { id: 'admin-new-template', label: 'Template' },
          { id: 'admin-new-face-to-face', label: 'Physician Face to Face Encounter' },
          { id: 'admin-new-treatment', label: 'Treatment' },
          { id: 'admin-new-service-plan-list', label: 'Service Plan List' },
        ],
      },
      {
        id: 'admin-lists',
        label: 'Lists',
        children: [
          { id: 'admin-list-clients', label: 'Clients' },
          { id: 'admin-list-referrals', label: 'Referrals' },
          { id: 'admin-list-inquiry', label: 'Inquiry' },
          { id: 'admin-list-templates', label: 'Templates' },
          { id: 'admin-list-physicians', label: 'Physicians' },
          { id: 'admin-list-missed-visits', label: 'Missed Visits' },
          { id: 'admin-list-treatments', label: 'Treatments' },
          { id: 'admin-list-service-plan-list', label: 'Service Plan List' },
        ],
      },
    ],
  },
  {
    id: 'reports',
    label: 'Reports',
    children: [
      { id: 'report-center', label: 'Report Center' },
      { id: 'completed-reports', label: 'Completed Reports' },
      { id: 'evv-exception-center', label: 'EVV Exception Center' },
      { id: 'evv-legacy-visit-maintenance', label: 'EVV Legacy Visit Maintenance Center' },
    ],
  },
  {
    id: 'my-account-root',
    label: 'My Account',
    children: [
      { id: 'switch-agency', label: 'Switch Agency' },
      { id: 'switch-to-home-health', label: 'Home Health' },
      { id: 'logout', label: 'Logout' },
    ],
  },
];

function collectTitles(nodes: HomeCareNavNode[], map: Record<string, string>) {
  for (const node of nodes) {
    if (!node.children || node.children.length === 0) {
      map[node.id] = node.label;
    } else {
      collectTitles(node.children, map);
    }
  }
}

export const HOME_CARE_PAGE_TITLES: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  collectTitles(HOME_CARE_NAV_SECTIONS, map);
  map['edit-client'] = 'Edit Client';
  return map;
})();
