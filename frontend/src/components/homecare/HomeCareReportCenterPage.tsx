import React, { useState, useMemo } from 'react';
import {
  BarChart3,
  HelpCircle,
  Download,
  ArrowLeft,
  Play,
  ArrowUpDown,
  X,
  Printer,
} from 'lucide-react';
import { useHealthcare } from '../../context/HealthcareContext';
import { useAgencyBranches } from '../../hooks/useAgencyBranches';
import { api } from '../../services/api';
import {
  HOME_CARE_REPORTS,
  HOME_CARE_REPORT_CATEGORIES,
  ReportDefinition,
} from './homeCareReportsCatalog';

export const HomeCareReportCenterPage: React.FC = () => {
  const branches = useAgencyBranches();
  const { patients, clinicians, visits, referrals } = useHealthcare();

  const [activeReport, setActiveReport] = useState<ReportDefinition | null>(null);
  const [showHelp, setShowHelp] = useState(false);

  // Filter states
  const [branch, setBranch] = useState('All Branches');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [clientTypeFilter, setClientTypeFilter] = useState('All');
  const [selectedClientId, setSelectedClientId] = useState('');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [birthMonth, setBirthMonth] = useState('');
  const [selectedColumns, setSelectedColumns] = useState<string[]>([]);
  const [generatedRows, setGeneratedRows] = useState<Record<string, any>[] | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [sortCol, setSortCol] = useState('');
  const [sortAsc, setSortAsc] = useState(true);

  const openReport = (rep: ReportDefinition) => {
    setActiveReport(rep);
    setSelectedColumns(rep.columns);
    setBranch('All Branches');
    setStartDate('');
    setEndDate('');
    setStatusFilter('All');
    setClientTypeFilter('All');
    setSelectedClientId('');
    setSelectedEmployeeId('');
    setBirthMonth('');
    setGeneratedRows(null);
    setShowHelp(false);
    setSortCol('');
    setSortAsc(true);
  };

  const buildRowsForReport = (
    rep: ReportDefinition,
    livePatients: any[],
    liveClinicians: any[],
    liveVisits: any[],
    liveReferrals: any[],
    livePhysicians: any[],
    liveAuthorizations: any[]
  ): Record<string, any>[] => {
    const cat = rep.category;
    const selClient = livePatients.find((p: any) => String(p.id) === String(selectedClientId));
    const selEmp = liveClinicians.find((c: any) => String(c.id) === String(selectedEmployeeId));
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const fmtDate = (raw: any) => {
      if (!raw) return '—';
      const s = String(raw).slice(0, 10);
      return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : String(raw);
    };

    const daysBetween = (a: any, b: any): string => {
      const da = a ? new Date(a) : null;
      const db = b ? new Date(b) : null;
      if (!da || !db || isNaN(da.getTime()) || isNaN(db.getTime())) return '—';
      return String(Math.round((db.getTime() - da.getTime()) / (1000 * 60 * 60 * 24)));
    };

    const clientName = (p: any) =>
      `${p.lastName || ''}, ${p.firstName || ''}`.replace(/^,\s*|,\s*$/g, '').trim() || p.name || '—';

    const formatAddress = (p: any) => {
      if (typeof p.address === 'string') return p.address || '—';
      if (p.address && typeof p.address === 'object') {
        const joined = [p.address.street || p.address.line1, p.address.city, p.address.state, p.address.zipCode || p.address.zip]
          .filter(Boolean)
          .join(', ');
        return joined || '—';
      }
      const joined = [p.addressLine1, p.city, p.state, p.zipCode || p.postalCode].filter(Boolean).join(', ');
      return joined || '—';
    };

    const getPostal = (p: any) =>
      String(p.address?.zipCode || p.address?.zip || p.zipCode || p.postalCode || '').trim();
    const getCity = (p: any) => String(p.address?.city || p.city || '').trim();
    const getState = (p: any) => String(p.address?.state || p.state || '').trim();

    const matchMonth = (dateRaw: any) => {
      if (!birthMonth) return true;
      if (!dateRaw) return false;
      const dt = new Date(dateRaw);
      if (isNaN(dt.getTime())) return false;
      return dt.toLocaleString('en-US', { month: 'long' }) === birthMonth;
    };

    const matchDateRange = (dateRaw: any) => {
      if (!startDate && !endDate) return true;
      const d = String(dateRaw || '').slice(0, 10);
      if (!d || d === '—') return false;
      if (startDate && d < startDate) return false;
      if (endDate && d > endDate) return false;
      return true;
    };

    const filterPatient = (p: any) => {
      if (branch !== 'All Branches' && (p.branch || 'Standard Home Care') !== branch) return false;
      if (clientTypeFilter === 'Medical' && p.clientType !== 'medical') return false;
      if (clientTypeFilter === 'Non-Medical' && p.clientType === 'medical') return false;
      if (selectedClientId && String(p.id) !== String(selectedClientId)) return false;
      if (selectedEmployeeId && selEmp) {
        const empName = String(selEmp.name || '').toLowerCase();
        const matchesEmp =
          String(p.caseManager || '').toLowerCase().includes(empName) ||
          String(p.assignedClinician || p.assignedNurseName || '').toLowerCase().includes(empName);
        if (!matchesEmp) return false;
      }
      return true;
    };

    const homeCareIds = new Set(
      livePatients.flatMap((p: any) => [String(p.id), String(p.mrn || '')]).filter(Boolean)
    );
    const homeCareVisits = liveVisits.filter((v: any) => {
      const isHomeCare =
        String(v.serviceLine || '').toLowerCase() === 'home_care' ||
        homeCareIds.has(String(v.patientId || ''));
      if (!isHomeCare) return false;
      if (
        selClient &&
        String(v.patientId) !== String(selClient.id) &&
        !String(v.patientName || '').toLowerCase().includes(`${selClient.lastName || ''}`.toLowerCase())
      ) {
        return false;
      }
      if (
        selEmp &&
        !String(v.clinicianName || v.employeeName || '').toLowerCase().includes(String(selEmp.name || '').toLowerCase())
      ) {
        return false;
      }
      const pat = livePatients.find((p: any) => String(p.id) === String(v.patientId));
      if (branch !== 'All Branches' && (pat?.branch || 'Standard Home Care') !== branch) return false;
      return true;
    });

    const getVisitHours = (v: any) => {
      if (v.durationHours != null && Number(v.durationHours) > 0) return Number(v.durationHours);
      if (v.durationMinutes != null && Number(v.durationMinutes) > 0) return Number(v.durationMinutes) / 60;
      return 1;
    };

    // 1. CLIENT REPORTS
    if (cat === 'Client Reports') {
      if (rep.id === 'referral-tracking') {
        return liveReferrals
          .filter((r: any) => {
            if (branch !== 'All Branches' && (r.branch || 'Standard Home Care') !== branch) return false;
            if (statusFilter !== 'All' && String(r.status || 'Pending').toLowerCase() !== statusFilter.toLowerCase()) return false;
            if (!matchDateRange(r.referralDate || r.createdAt)) return false;
            return true;
          })
          .map((r: any) => ({
            'Referral Date': fmtDate(r.referralDate || r.createdAt),
            Client: clientName(r),
            'Referral Type': r.referralType || '—',
            'Referral Source': r.referralSource || '—',
            'Admission Source': r.admissionSource || '—',
            Marketer: r.marketer || '—',
            Status: r.status || 'Pending',
            'Admit/Non-Admit Date': fmtDate(r.admitDate || r.nonAdmitDate),
            'Non-Admit Reason': r.nonAdmitReason || '—',
            'Days to Decision': daysBetween(r.referralDate || r.createdAt, r.admitDate || r.nonAdmitDate),
          }));
      }

      if (rep.id === 'physician-license-expiration') {
        return livePhysicians
          .filter((ph: any) => {
            if (statusFilter !== 'All' && String(ph.status || 'Active').toLowerCase() !== statusFilter.toLowerCase()) return false;
            if (!matchDateRange(ph.licenseExpiration || ph.expirationDate)) return false;
            return true;
          })
          .map((ph: any) => {
            const phName = ph.name || `${ph.firstName || ''} ${ph.lastName || ''}`.trim() || '—';
            const exp = ph.licenseExpiration || ph.expirationDate || '';
            const activeCount = livePatients.filter((p: any) =>
              String(p.primaryPhysician || p.attendingPhysician || '').toLowerCase().includes(phName.toLowerCase())
            ).length;
            return {
              Physician: phName,
              NPI: ph.npi || '—',
              'License Number': ph.licenseNumber || ph.license || '—',
              State: ph.state || ph.licenseState || '—',
              'Issue Date': fmtDate(ph.licenseIssueDate || ph.issueDate),
              'Expiration Date': fmtDate(exp),
              'Days Until Expiration': exp ? daysBetween(today, exp) : '—',
              'Active Clients': activeCount,
            };
          });
      }

      if (rep.id === 'client-by-physician') {
        return livePatients
          .filter((p: any) => filterPatient(p) && (statusFilter === 'All' || String(p.status || 'Active').toLowerCase() === statusFilter.toLowerCase()))
          .map((p: any) => {
            const phName = String(p.primaryPhysician || p.attendingPhysician || '').trim();
            const ph = livePhysicians.find((doc: any) => {
              const dName = doc.name || `${doc.firstName || ''} ${doc.lastName || ''}`.trim();
              return phName && dName.toLowerCase() === phName.toLowerCase();
            });
            return {
              Physician: phName || 'Unassigned Physician',
              NPI: ph?.npi || '—',
              'Physician Phone': ph?.phone || ph?.workPhone || '—',
              Client: clientName(p),
              MRN: p.mrn || '—',
              'Start of Care': fmtDate(p.startOfCare || p.startOfCareDate || p.admissionDate),
              Status: p.status || 'Active',
            };
          })
          .sort((a, b) => String(a.Physician).localeCompare(String(b.Physician)));
      }

      if (rep.id === 'postal-code') {
        return livePatients
          .filter((p: any) => filterPatient(p) && (statusFilter === 'All' || String(p.status || 'Active').toLowerCase() === statusFilter.toLowerCase()))
          .map((p: any) => ({
            'Postal Code': getPostal(p) || '—',
            City: getCity(p) || '—',
            State: getState(p) || '—',
            Client: clientName(p),
            MRN: p.mrn || '—',
            Address: formatAddress(p),
            Phone: p.phone || '—',
          }))
          .sort((a, b) => String(a['Postal Code']).localeCompare(String(b['Postal Code'])));
      }

      if (rep.id === 'durable-medical-equipment') {
        const rows: Record<string, any>[] = [];
        livePatients.filter(filterPatient).forEach((p: any) => {
          const dmeItems = Array.isArray(p.dmeList)
            ? p.dmeList
            : Array.isArray(p.admissionDetails?.dmeList)
              ? p.admissionDetails.dmeList
              : [];
          dmeItems.forEach((dme: any) => {
            rows.push({
              Client: clientName(p),
              MRN: p.mrn || '—',
              'Equipment Name': dme.name || dme.equipmentName || '—',
              'Provider Name': dme.provider || dme.providerName || '—',
              'Model No.': dme.model || dme.modelNumber || '—',
              'Serial No.': dme.serial || dme.serialNumber || '—',
              'Date Added': fmtDate(dme.dateAdded || p.createdAt),
              'Non-Standard Items': p.admissionDetails?.dmeNonStandard || '—',
            });
          });
        });
        return rows;
      }

      if (rep.id === 'oxygen-safety-risk') {
        return livePatients
          .filter((p: any) => {
            if (!filterPatient(p)) return false;
            if (statusFilter !== 'All' && String(p.status || 'Active').toLowerCase() !== statusFilter.toLowerCase()) return false;
            const hasOxygen = Boolean(p.oxygenRequired || p.admissionDetails?.oxygenRequired || p.oxygenUse);
            return hasOxygen;
          })
          .map((p: any) => ({
            Client: clientName(p),
            MRN: p.mrn || '—',
            Address: formatAddress(p),
            'Oxygen Use': 'Yes',
            'Smoking in Home': p.admissionDetails?.smokingInHome || '—',
            'Other Safety Risks': p.admissionDetails?.safetyRisks || '—',
            'Assessment Date': fmtDate(p.updatedAt || p.startOfCare),
            Clinician: p.caseManager || p.assignedNurseName || '—',
          }));
      }

      if (rep.id === 'fall-risk') {
        return livePatients
          .filter((p: any) => {
            if (!filterPatient(p)) return false;
            if (statusFilter !== 'All' && String(p.status || 'Active').toLowerCase() !== statusFilter.toLowerCase()) return false;
            return Boolean(p.fallRiskScore != null || p.fallRisk || p.admissionDetails?.fallRisk);
          })
          .map((p: any) => ({
            Client: clientName(p),
            MRN: p.mrn || '—',
            'Assessment Type': 'Fall Risk Assessment',
            'Assessment Date': fmtDate(p.fallRiskDate || p.updatedAt || p.startOfCare),
            'Fall Risk Score': p.fallRiskScore ?? '—',
            'Risk Level': p.fallRiskLevel || (p.fallRisk ? 'High' : '—'),
            Clinician: p.caseManager || p.assignedNurseName || '—',
          }));
      }

      if (rep.id === 'client-mar') {
        const rows: Record<string, any>[] = [];
        livePatients.filter(filterPatient).forEach((p: any) => {
          const meds = Array.isArray(p.medications) ? p.medications : [];
          meds.forEach((m: any) => {
            rows.push({
              'Medication and Dosage': m.name || m.medicationAndDosage || '—',
              Route: m.route || '—',
              Frequency: m.frequency || '—',
              'Scheduled Times': m.time || m.scheduledTimes || '—',
            });
          });
        });
        return rows;
      }

      if (rep.id === 'supply-utilization') {
        return [];
      }

      return livePatients
        .filter((p: any) => {
          if (!filterPatient(p)) return false;
          if (rep.id === 'client-discharge') {
            if (String(p.status || '').toLowerCase() !== 'discharged') return false;
            if (!matchDateRange(p.dischargeDate)) return false;
          } else if (statusFilter !== 'All' && String(p.status || 'Active').toLowerCase() !== statusFilter.toLowerCase()) {
            return false;
          }
          if (rep.id === 'client-birthday-listing' || birthMonth) {
            if (!matchMonth(p.dob || p.dateOfBirth)) return false;
          }
          if (rep.id === 'client-admission' || rep.id === 'census-by-date-range') {
            if (!matchDateRange(p.startOfCare || p.startOfCareDate || p.admissionDate)) return false;
          } else if (rep.id === 'care-period-ending') {
            const end = p.episodeEnd || p.carePeriodEndDate;
            if (!end) return false;
            if (endDate && String(end).slice(0, 10) > endDate) return false;
          }
          return true;
        })
        .map((p: any) => {
          const dob = p.dob || p.dateOfBirth || '';
          const age = dob && !isNaN(new Date(dob).getTime())
            ? String(Math.max(0, Math.floor((today.getTime() - new Date(dob).getTime()) / (365.25 * 24 * 60 * 60 * 1000))))
            : '—';
          const soc = p.startOfCare || p.startOfCareDate || p.admissionDate || '';
          const disch = p.dischargeDate || '';
          const cpEnd = p.episodeEnd || p.carePeriodEndDate || '';
          return {
            Branch: p.branch || 'Standard Home Care',
            Client: clientName(p),
            MRN: p.mrn || '—',
            Status: p.status || 'Active',
            'Start of Care': fmtDate(soc),
            'Admission Date': fmtDate(p.admissionDate || soc),
            'Discharge Date': fmtDate(disch),
            'Length of Stay': soc && disch ? daysBetween(soc, disch) : '—',
            'Days on Service': soc ? daysBetween(soc, disch || today) : '—',
            'Discharge Reason': p.dischargeReason || '—',
            'Care Period Start': fmtDate(p.episodeStart || p.carePeriodStartDate || soc),
            'Care Period End': fmtDate(cpEnd),
            'Days Remaining': cpEnd ? daysBetween(today, cpEnd) : '—',
            'Referral Date': fmtDate(p.referralDate || p.admissionDetails?.referralDate),
            'Admission Source': p.admissionSource || p.admissionDetails?.admissionSource || '—',
            'Admission Type': p.admissionType || p.admissionDetails?.admissionType || '—',
            'Referral Source': p.referralSource || p.admissionDetails?.referralSourceName || '—',
            Marketer: p.marketer || p.admissionDetails?.marketer || '—',
            'Birth Date': fmtDate(dob),
            DOB: fmtDate(dob),
            Age: age,
            Sex: p.gender || p.sex || '—',
            Payer: p.primaryInsurance || p.insuranceName || 'Private (Self) Pay',
            Address: formatAddress(p),
            Phone: p.phone || '—',
            Physician: p.primaryPhysician || p.attendingPhysician || '—',
            'Case Manager': p.caseManager || '—',
            Tags: Array.isArray(p.tags) ? p.tags.join(', ') : p.tags || '—',
            'Triage Level': p.triageLevel || p.admissionDetails?.triageLevel || '—',
            'Evacuation Zone': p.evacuationZone || p.admissionDetails?.evacZone || '—',
            'Evacuation Address': p.admissionDetails?.evacAddress || '—',
            'Needs Assistance': p.admissionDetails?.needsEmergencyAssistance ? 'Yes' : 'No',
            'Medical Needs/Equipment': p.admissionDetails?.medicalNeedsEquipment ? 'Yes' : 'No',
            'Emergency Contact Name': p.emergencyContact?.name || p.admissionDetails?.emergencyContactName || '—',
            'Emergency Contact Phone': p.emergencyContact?.phone || p.admissionDetails?.emergencyContactPhone || '—',
            'Emergency Preparedness Comments': p.admissionDetails?.epComments || '—',
          };
        });
    }

    // 2. EMPLOYEE REPORTS
    if (cat === 'Employee Reports') {
      const filteredCli = liveClinicians.filter((c: any) => {
        if (selectedEmployeeId && String(c.id) !== String(selectedEmployeeId)) return false;
        if (branch !== 'All Branches' && c.branch && c.branch !== branch) return false;
        if (statusFilter !== 'All' && String(c.status || 'Active').toLowerCase() !== statusFilter.toLowerCase()) return false;
        if ((rep.id === 'employee-birthday-listing' || birthMonth) && !matchMonth(c.dob || c.birthDate)) return false;
        return true;
      });

      if (rep.id === 'payroll-summary') {
        return filteredCli.map((c: any) => {
          const empVisits = homeCareVisits.filter(
            (v: any) =>
              matchDateRange(v.scheduledDate) &&
              String(v.clinicianName || v.employeeName || '').toLowerCase() === String(c.name || '').toLowerCase()
          );
          const totalHrs = empVisits.reduce((acc, v) => acc + getVisitHours(v), 0);
          const regHrs = Math.min(40, totalHrs);
          const otHrs = Math.max(0, totalHrs - 40);
          const rate = Number(c.payRate || 0);
          return {
            Employee: c.name || '—',
            Visits: empVisits.length,
            'Regular Hours': regHrs.toFixed(1),
            'Overtime Hours': otHrs.toFixed(1),
            Mileage: empVisits.reduce((acc, v) => acc + Number(v.mileage || 0), 0).toFixed(1),
            'Pay Rate': rate > 0 ? `$${rate.toFixed(2)}` : '—',
            Expenses: '$0.00',
            'Gross Pay': rate > 0 ? `$${(regHrs * rate + otHrs * rate * 1.5).toFixed(2)}` : '—',
          };
        });
      }

      if (rep.id === 'employee-compliance') {
        const rows: Record<string, any>[] = [];
        filteredCli.forEach((c: any) => {
          const items = Array.isArray(c.complianceItems) ? c.complianceItems : [];
          items.forEach((item: any) => {
            rows.push({
              Employee: c.name || '—',
              Title: c.title || c.role || 'Clinician',
              'Compliance Item': item.name || item.type || '—',
              'Completed Date': fmtDate(item.completedDate),
              'Expiration Date': fmtDate(item.expirationDate),
              'Days Until Expiration': item.expirationDate ? daysBetween(today, item.expirationDate) : '—',
              'Compliance Status': item.status || 'Active',
            });
          });
        });
        return rows;
      }

      return filteredCli.map((c: any) => ({
        Employee: c.name || '—',
        'Employee ID': String(c.id || '').slice(0, 8) || '—',
        Title: c.title || c.role || 'Clinician',
        Credentials: c.credentials || '—',
        'Employment Type': c.employmentType || 'Full-Time',
        'Hire Date': fmtDate(c.hireDate || c.createdAt),
        'Birth Date': fmtDate(c.dob || c.birthDate),
        Phone: c.phone || '—',
        Email: c.email || '—',
        Address: formatAddress(c),
        Status: c.status || 'Active',
      }));
    }

    // 3. ANNUAL UTILIZATION REPORT (CALIFORNIA)
    if (cat === 'Annual Utilization Report (California)') {
      const discharged = livePatients.filter(
        (p: any) =>
          filterPatient(p) &&
          String(p.status || '').toLowerCase() === 'discharged' &&
          matchDateRange(p.dischargeDate)
      );
      if (discharged.length === 0) return [];
      const counts = new Map<string, number>();
      discharged.forEach((p: any) => {
        const reason = String(p.dischargeReason || 'Unspecified').trim();
        counts.set(reason, (counts.get(reason) || 0) + 1);
      });
      return Array.from(counts.entries()).map(([reason, count]) => ({
        'Discharge Reason': reason,
        'Number of Discharges': count,
        'Percentage of Total': `${((count / discharged.length) * 100).toFixed(1)}%`,
      }));
    }

    // 4. SCHEDULE REPORTS & EVV REPORTS
    if (cat === 'Schedule Reports' || cat === 'Electronic Visit Verification Reports') {
      if (rep.id === 'authorizations-due' || rep.id === 'authorizations-utilization') {
        return liveAuthorizations
          .filter((a: any) => {
            if (selectedClientId && String(a.patientId || '') !== String(selectedClientId)) return false;
            if (!matchDateRange(a.endDate || a.startDate)) return false;
            return true;
          })
          .map((a: any) => {
            const pat = livePatients.find((p: any) => String(p.id) === String(a.patientId));
            const authUnits = Number(a.authorizedUnits || 0);
            const usedUnits = Number(a.usedUnits || 0);
            const remUnits = Math.max(0, authUnits - usedUnits);
            return {
              Client: pat ? clientName(pat) : a.patientName || '—',
              MRN: pat?.mrn || '—',
              Payer: a.payer || pat?.primaryInsurance || '—',
              'Authorization #': a.authNumber || a.name || '—',
              Service: a.discipline || a.service || '—',
              'Authorization Period': `${fmtDate(a.startDate)} – ${fmtDate(a.endDate)}`,
              'Start Date': fmtDate(a.startDate),
              'End Date': fmtDate(a.endDate),
              'Authorized Units': authUnits,
              'Scheduled Units': usedUnits,
              'Used Units': usedUnits,
              'Remaining Units': remUnits,
              '% Utilized': authUnits > 0 ? `${Math.round((usedUnits / authUnits) * 100)}%` : '0%',
              'Days Until Expiration': a.endDate ? daysBetween(today, a.endDate) : '—',
            };
          });
      }

      if (rep.id === 'clients-no-future-tasks') {
        const todayIso = today.toISOString().slice(0, 10);
        return livePatients
          .filter((p: any) => {
            if (!filterPatient(p)) return false;
            if (String(p.status || 'Active').toLowerCase() !== 'active') return false;
            const hasFuture = homeCareVisits.some(
              (v: any) =>
                String(v.patientId) === String(p.id) &&
                String(v.scheduledDate || '').slice(0, 10) >= todayIso
            );
            return !hasFuture;
          })
          .map((p: any) => {
            const past = homeCareVisits
              .filter((v: any) => String(v.patientId) === String(p.id))
              .sort((a: any, b: any) => String(b.scheduledDate || '').localeCompare(String(a.scheduledDate || '')));
            return {
              Client: clientName(p),
              MRN: p.mrn || '—',
              Status: p.status || 'Active',
              'Last Visit Date': past[0] ? fmtDate(past[0].scheduledDate) : '—',
              'Last Task': past[0]?.visitType || '—',
              Payer: p.primaryInsurance || p.insuranceName || 'Private (Self) Pay',
              'Case Manager': p.caseManager || '—',
              Phone: p.phone || '—',
            };
          });
      }

      if (rep.id === 'schedule-summary-report') {
        const groups = new Map<string, { sched: number; comp: number; miss: number; unass: number; unauth: number }>();
        homeCareVisits
          .filter((v: any) => matchDateRange(v.scheduledDate))
          .forEach((v: any) => {
            const key = v.patientName || 'Unknown Client';
            const g = groups.get(key) || { sched: 0, comp: 0, miss: 0, unass: 0, unauth: 0 };
            const hrs = getVisitHours(v);
            const st = String(v.status || 'scheduled').toLowerCase();
            if (st === 'completed') g.comp += hrs;
            else if (st === 'missed') g.miss += hrs;
            else g.sched += hrs;
            if (!v.clinicianName || String(v.clinicianName).toLowerCase() === 'unassigned') g.unass += hrs;
            if (v.authorized === false) g.unauth += hrs;
            groups.set(key, g);
          });
        return Array.from(groups.entries()).map(([label, g]) => ({
          'Client/Employee': label,
          'Scheduled Hours': g.sched.toFixed(1),
          'Completed Hours': g.comp.toFixed(1),
          'Missed Hours': g.miss.toFixed(1),
          'Unassigned Hours': g.unass.toFixed(1),
          'Unauthorized Hours': g.unauth.toFixed(1),
          'Total Hours': (g.sched + g.comp + g.miss).toFixed(1),
        }));
      }

      if (rep.id === 'cost-report') {
        const groups = new Map<string, { visits: number; hours: number }>();
        homeCareVisits
          .filter((v: any) => matchDateRange(v.scheduledDate))
          .forEach((v: any) => {
            const key = v.visitType || 'Home Care Visit';
            const g = groups.get(key) || { visits: 0, hours: 0 };
            g.visits += 1;
            g.hours += getVisitHours(v);
            groups.set(key, g);
          });
        return Array.from(groups.entries()).map(([disc, g]) => ({
          'Discipline/Service': disc,
          Visits: g.visits,
          Hours: g.hours.toFixed(1),
          Units: Math.round(g.hours * 4),
          'Payroll Cost': '—',
          Revenue: '—',
          Margin: '—',
        }));
      }

      return homeCareVisits
        .filter((v: any) => {
          if (!matchDateRange(v.scheduledDate)) return false;
          if (rep.id === 'missed-visits-report' && String(v.status || '').toLowerCase() !== 'missed') return false;
          if (rep.id === 'unassigned-tasks-report') {
            const assigned = String(v.clinicianName || v.employeeName || '').trim().toLowerCase();
            if (assigned && assigned !== 'unassigned') return false;
          }
          if (rep.id === 'tasks-by-status-report' && statusFilter !== 'All') {
            if (String(v.status || '').toLowerCase() !== statusFilter.toLowerCase()) return false;
          }
          if (rep.id === 'schedule-deviation-report') {
            if (!v.timeIn && !v.timeOut) return false;
          }
          return true;
        })
        .map((v: any) => {
          const pat = livePatients.find((p: any) => String(p.id) === String(v.patientId));
          return {
            'Visit ID': String(v.id || '').slice(0, 8) || '—',
            Client: v.patientName || (pat ? clientName(pat) : '—'),
            MRN: v.mrn || pat?.mrn || '—',
            'Medicaid ID': pat?.medicaidNumber || '—',
            Employee: v.clinicianName || v.employeeName || 'Unassigned',
            Task: v.visitType || 'Home Care Visit',
            'Visit Date': fmtDate(v.scheduledDate),
            'Scheduled Date': fmtDate(v.scheduledDate),
            'Scheduled Time': v.timeSlot || '—',
            'Scheduled In': v.timeSlot || '—',
            'Scheduled Out': '—',
            'Actual In': v.timeIn || '—',
            'Actual Out': v.timeOut || '—',
            'Actual Time In/Out': v.timeIn || v.timeOut ? `${v.timeIn || '—'} / ${v.timeOut || '—'}` : '—',
            'Clock-In Time': v.timeIn || v.visitTimeIn || '—',
            'Clock-In Location': v.clockInLocation || '—',
            'Clock-Out Time': v.timeOut || v.visitTimeOut || '—',
            'Clock-Out Location': v.clockOutLocation || '—',
            'Verification Method': v.evvMethod || '—',
            'Service Code': v.serviceCode || '—',
            Units: Math.max(1, Math.round(getVisitHours(v) * 4)),
            'Deviation (minutes)': '—',
            'Deviation Reason': v.deviationReason || '—',
            'Missed Reason': v.missedReason || '—',
            'MD Notified': v.mdNotified ? 'Yes' : 'No',
            Comments: v.notes || v.comments || '—',
            Status: v.status || 'Scheduled',
            'EVV Status': v.evvVerified || v.evvStatus === 'verified' ? 'Verified' : 'Pending',
            'Export Status': v.exported ? 'Exported' : 'Pending',
            'Exported Date': fmtDate(v.exportedAt),
            'Adjusted By': '—',
            'Adjustment Reason': '—',
            'Error Message': '—',
            'Care Period': pat?.episodeStart ? `${fmtDate(pat.episodeStart)} – ${fmtDate(pat.episodeEnd)}` : '—',
            Payer: v.paymentSource || pat?.primaryInsurance || 'Private (Self) Pay',
            Address: pat ? formatAddress(pat) : '—',
          };
        });
    }

    // 5. BILLING/FINANCIAL REPORTS (do NOT substitute clinical orders for billing/claims)
    if (cat === 'Billing/Financial Reports') {
      if (rep.id === 'unbilled-visits-managed-claims' || rep.id === 'unbilled-ar-accrual') {
        return homeCareVisits
          .filter((v: any) => {
            if (!matchDateRange(v.scheduledDate)) return false;
            return String(v.status || '').toLowerCase() === 'completed' && !v.billed;
          })
          .map((v: any) => {
            const pat = livePatients.find((p: any) => String(p.id) === String(v.patientId));
            return {
              Client: v.patientName || (pat ? clientName(pat) : '—'),
              MRN: v.mrn || pat?.mrn || '—',
              Payer: v.paymentSource || pat?.primaryInsurance || 'Private (Self) Pay',
              'Visit Date': fmtDate(v.scheduledDate),
              'Service Period': fmtDate(v.scheduledDate),
              Task: v.visitType || 'Home Care Visit',
              Employee: v.clinicianName || v.employeeName || 'Unassigned',
              'Visit Status': v.status || 'Completed',
              Units: Math.max(1, Math.round(getVisitHours(v) * 4)),
              'Visits/Units': 1,
              'Estimated Revenue': '—',
              'Days Unbilled': daysBetween(v.scheduledDate, today),
              'Unbilled Reason': 'Completed visit not yet included on a claim',
            };
          });
      }
      return [];
    }

    // 6. SURVEY REPORTS (only real persisted records if present on client profiles)
    if (cat === 'Survey Reports') {
      if (rep.id === 'covid-19-vaccinations') {
        const rows: Record<string, any>[] = [];
        livePatients.filter(filterPatient).forEach((p: any) => {
          const imms = Array.isArray(p.immunizations) ? p.immunizations : [];
          imms
            .filter((im: any) => String(im.name || im.vaccine || '').toLowerCase().includes('covid'))
            .forEach((im: any) => {
              rows.push({
                Name: clientName(p),
                'Person Type': 'Client',
                Vaccine: im.name || im.vaccine || 'COVID-19',
                Dose: im.dose || '—',
                'Date Administered': fmtDate(im.dateAdministered || im.date),
                'Administered By': im.administeredBy || '—',
                'Lot #': im.lotNumber || '—',
                'Vaccination Status': im.status || 'Administered',
              });
            });
        });
        return rows;
      }
      return [];
    }

    return [];
  };

  const handleGenerate = async () => {
    if (!activeReport) return;
    setIsGenerating(true);
    try {
      const [patRes, cliRes, visRes, refRes, physRes, authRes] = await Promise.allSettled([
        api.getPatients('home_care'),
        api.getClinicians(),
        api.getScheduleVisits(),
        api.getReferrals(),
        api.getPhysicians(),
        api.getAgencyCatalogRecords('authorization'),
      ]);
      const livePatients =
        patRes.status === 'fulfilled' && Array.isArray(patRes.value)
          ? patRes.value
          : (patients || []).filter((p: any) => !p.serviceLine || String(p.serviceLine).toLowerCase() === 'home_care');
      const liveClinicians =
        cliRes.status === 'fulfilled' && Array.isArray(cliRes.value) ? cliRes.value : clinicians || [];
      const liveVisits =
        visRes.status === 'fulfilled' && Array.isArray(visRes.value) ? visRes.value : visits || [];
      const liveReferrals =
        refRes.status === 'fulfilled' && Array.isArray(refRes.value) ? refRes.value : referrals || [];
      const livePhysicians =
        physRes.status === 'fulfilled' && Array.isArray(physRes.value)
          ? physRes.value
          : physRes.status === 'fulfilled' && Array.isArray((physRes.value as any)?.physicians)
            ? (physRes.value as any).physicians
            : [];
      const liveAuthorizations =
        authRes.status === 'fulfilled' && Array.isArray(authRes.value)
          ? authRes.value.map((rec: any) => ({ ...rec.data, id: rec.id, name: rec.name, patientId: rec.patientId || rec.data?.patientId }))
          : [];

      setGeneratedRows(
        buildRowsForReport(
          activeReport,
          livePatients,
          liveClinicians,
          liveVisits,
          liveReferrals,
          livePhysicians,
          liveAuthorizations
        )
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const sortedRows = useMemo(() => {
    if (!generatedRows) return null;
    if (!sortCol) return generatedRows;
    return [...generatedRows].sort((a, b) => {
      const va = String(a[sortCol] ?? '').toLowerCase();
      const vb = String(b[sortCol] ?? '').toLowerCase();
      return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
    });
  }, [generatedRows, sortCol, sortAsc]);

  const handleExport = () => {
    if (!activeReport || !sortedRows) return;
    const csv = [
      selectedColumns,
      ...sortedRows.map((r) => selectedColumns.map((c) => r[c] ?? '')),
    ]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeReport.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // PART A – REPORT CENTER HUB
  if (!activeReport) {
    return (
      <div className="space-y-5 pb-12">
        {/* Header matching Alert Center */}
        <div className="flex flex-col gap-4 rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-charcoal-700 dark:bg-charcoal-850">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
              <BarChart3 size={20} />
            </div>
            <div>
              <h1 className="text-lg font-black text-slate-950 dark:text-white">Report Center</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Select any report below to configure filters, columns, and export live agency data.
              </p>
            </div>
          </div>
        </div>

        {/* Category Cards (masonry columns so short cards pack tightly with no gaps) */}
        <div className="columns-1 md:columns-2 xl:columns-3 gap-5 space-y-5">
          {HOME_CARE_REPORT_CATEGORIES.map((category) => {
            const catReports = HOME_CARE_REPORTS.filter((r) => r.category === category);
            const mainReports = catReports.filter((r) => !r.subHeading);
            const monthEndReports = catReports.filter((r) => r.subHeading === 'Month-End Close');

            return (
              <div
                key={category}
                className="break-inside-avoid rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-3"
              >
                <h2 className="text-sm font-black uppercase tracking-wider text-rose-600 border-b border-slate-200 dark:border-slate-800 pb-2">
                  {category}
                </h2>
                <ul className="space-y-1.5">
                  {mainReports.map((rep) => (
                    <li key={rep.id}>
                      <button
                        type="button"
                        onClick={() => openReport(rep)}
                        title={`${rep.purpose}\nFilters: ${rep.filters.join(', ')}\nIncludes: ${rep.columns.join(', ')}`}
                        className="text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-rose-600 hover:underline transition-colors"
                      >
                        {rep.name}
                      </button>
                    </li>
                  ))}
                </ul>

                {monthEndReports.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Month-End Close
                    </h3>
                    <ul className="space-y-1.5">
                      {monthEndReports.map((rep) => (
                        <li key={rep.id}>
                          <button
                            type="button"
                            onClick={() => openReport(rep)}
                            title={`${rep.purpose}\nFilters: ${rep.filters.join(', ')}\nIncludes: ${rep.columns.join(', ')}`}
                            className="text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-rose-600 hover:underline transition-colors"
                          >
                            {rep.name}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // PART B – SHARED REPORT PAGE LAYOUT
  const visibleChips = selectedColumns.slice(0, 4);
  const overflowCount = Math.max(0, selectedColumns.length - 4);

  return (
    <div className="space-y-5 pb-12">
      {/* Header matching Alert Center */}
      <div className="flex flex-col gap-4 rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-charcoal-700 dark:bg-charcoal-850">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
            <BarChart3 size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-black text-slate-950 dark:text-white">
                {activeReport.name} Report | Report Center
              </h1>
              <button
                type="button"
                onClick={() => setShowHelp((p) => !p)}
                title="Report Description"
                className="text-slate-400 hover:text-rose-600"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            </div>
            {showHelp && (
              <p className="text-xs text-rose-600 mt-1">{activeReport.purpose}</p>
            )}
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {activeReport.category}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveReport(null)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-50"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Reports Home
          </button>
          <button
            type="button"
            onClick={handleGenerate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
          >
            <Play className="w-3.5 h-3.5" /> Generate
          </button>
          <button
            type="button"
            disabled={!sortedRows}
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-50 disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600" /> Export
          </button>
        </div>
      </div>

      {/* Filter Panel */}
      <div className="rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          {activeReport.filters.includes('Branch') && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Branch</label>
              <select value={branch} onChange={(e) => setBranch(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="All Branches">All Branches</option>
                {branches.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>
          )}

          {activeReport.filters.includes('Date Range') && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Start Date</label>
                <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">End Date</label>
                <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
            </>
          )}

          {activeReport.filters.includes('Status') && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Status</label>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="All">All</option>
                <option value="Active">Active</option>
                <option value="Pending">Pending</option>
                <option value="Discharged">Discharged</option>
              </select>
            </div>
          )}

          {activeReport.filters.includes('Client Type') && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Client Type</label>
              <select value={clientTypeFilter} onChange={(e) => setClientTypeFilter(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="All">All</option>
                <option value="Non-Medical">Non-Medical</option>
                <option value="Medical">Medical</option>
              </select>
            </div>
          )}

          {activeReport.filters.includes('Client') && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Client</label>
              <select value={selectedClientId} onChange={(e) => setSelectedClientId(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="">All Clients</option>
                {(patients || []).map((p: any) => (
                  <option key={p.id} value={p.id}>{p.lastName}, {p.firstName}</option>
                ))}
              </select>
            </div>
          )}

          {activeReport.filters.includes('Employee') && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Employee</label>
              <select value={selectedEmployeeId} onChange={(e) => setSelectedEmployeeId(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="">All Employees</option>
                {(clinicians || []).map((c: any) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          )}

          {activeReport.filters.includes('Birth Month') && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Birth Month</label>
              <select value={birthMonth} onChange={(e) => setBirthMonth(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                <option value="">All Months</option>
                {['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Columns to Display */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Columns to Display <span className="text-rose-600">*</span>
            </label>
            <select
              value=""
              onChange={(e) => {
                if (e.target.value && !selectedColumns.includes(e.target.value)) {
                  setSelectedColumns((p) => [...p, e.target.value]);
                }
              }}
              className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">+ Add Column...</option>
              {activeReport.columns.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {visibleChips.map((col) => (
              <span key={col} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-800 text-xs font-medium border border-rose-200">
                {col}
                <button type="button" onClick={() => setSelectedColumns((p) => p.filter((x) => x !== col))}>
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
            {overflowCount > 0 && (
              <span className="text-xs font-semibold text-slate-500 px-2">
                and {overflowCount} more
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Results Area */}
      {activeReport.specialLayout === 'mar' ? (
        <div className="rounded-2xl border border-pearl-200/90 bg-white p-5 shadow-xs dark:border-charcoal-700 dark:bg-charcoal-850 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Medication Administration Record (MAR)</h2>
            <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold">
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
          </div>
          <p className="text-xs text-slate-500">Select a client and click Generate to view the printable monthly MAR grid.</p>
        </div>
      ) : (
        <div className="rounded-2xl border border-pearl-200/90 bg-white shadow-xs overflow-hidden dark:border-charcoal-700 dark:bg-charcoal-850">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300 font-semibold">
                  {selectedColumns.map((col) => (
                    <th
                      key={col}
                      onClick={() => {
                        if (sortCol === col) setSortAsc((p) => !p);
                        else {
                          setSortCol(col);
                          setSortAsc(true);
                        }
                      }}
                      className="py-3 px-4 cursor-pointer select-none hover:text-rose-600"
                    >
                      <span className="inline-flex items-center gap-1">
                        {col} <ArrowUpDown className="w-3 h-3 opacity-50" />
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {!sortedRows ? (
                  <tr>
                    <td colSpan={Math.max(1, selectedColumns.length)} className="py-12 text-center text-slate-400">
                      Click <strong>Generate</strong> to run this report.
                    </td>
                  </tr>
                ) : sortedRows.length === 0 ? (
                  <tr>
                    <td colSpan={Math.max(1, selectedColumns.length)} className="py-12 text-center text-slate-400 font-medium">
                      No {activeReport.name} to Display
                    </td>
                  </tr>
                ) : (
                  sortedRows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      {selectedColumns.map((col) => (
                        <td key={col} className="py-3 px-4">{row[col] ?? '—'}</td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
