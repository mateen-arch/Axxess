import React from 'react';
import { useHealthcare } from '../../context/HealthcareContext';
import { InquiriesTableView } from './InquiriesTableView';
import { ReferralsView } from './ReferralsView';

interface IntakeViewProps {
  initialSubTab?: 'inquiries' | 'referrals';
}

export const IntakeView: React.FC<IntakeViewProps> = ({ initialSubTab }) => {
  const { intakeSubTab, setIntakeSubTab } = useHealthcare();

  React.useEffect(() => {
    if (initialSubTab) {
      setIntakeSubTab(initialSubTab);
    }
  }, [initialSubTab, setIntakeSubTab]);

  return (
    <div className="w-full">
      {intakeSubTab === 'referrals' ? <ReferralsView /> : <InquiriesTableView />}
    </div>
  );
};
