import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../services/api';
import {
  initialOrganization,
  initialCensus,
  initialIntakeMetrics,
  initialScheduledVisitsSummary,
  initialMessages,
  initialPatients,
  initialVisits,
  initialAnnouncements,
  initialInquiries,
  initialReferrals,
  initialClinicians,
  initialEmployeeVisits,
  initialUnassignedVisits,
  initialPatientChartTasks
} from '../data/mockData';
import {
  initialCallLogs,
  initialPlannerTasks
} from '../data/connectPlannerMockData';
import {
  ChatConversation,
  ChatMessage,
  CallLogItem,
  PlannerTaskItem,
  PlannerTaskStage
} from '../types/connectAndPlanner';
import { Patient, PatientChartTask, ScheduledVisit, MessageItem, AnnouncementItem, ServiceLine, Inquiry, Referral, EmployeeClinician, EmployeeVisit, UnassignedPatientVisit, HuvSfvRecord, HomeHealthEpisode, HomeHealthCommunicationNote, HomeHealthOrder, FaceToFaceEncounter, Facility, Pharmacy, InsurancePayer, IncidentLog } from '../types';

export interface ModuleAuthUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  title: string;
  department: string;
  moduleAccess: string[];
  isSuperAdmin: boolean;
}

interface HealthcareContextType {
  authUser: ModuleAuthUser | null;
  isAuthChecking: boolean;
  setAuthSession: (user: ModuleAuthUser, token: string) => void;
  logoutAuth: () => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  organization: {
    id: string;
    name: string;
    code: string;
    environment: string;
    releaseVersion: string;
  };
  census: {
    total: number;
    homeHealth: number;
    homeCare: number;
    hospice: number;
    percentageHealth: number;
    percentageCare: number;
  };
  unassignedVisits7Days: {
    total: number;
    homeHealth: number;
    homeCare: number;
  };
  intakeMetrics: Array<{
    service: string;
    inquiry: number;
    referral: number;
    admitted: number;
    conversionRate: string;
  }>;
  scheduledSummary: {
    total: number;
    completed: number;
    inProgress: number;
    notYetStarted: number;
    unassigned: number;
    missed: number;
    homeHealthTotal: number;
    homeHealthCompleted: number;
    homeHealthMissed: number;
    homeHealthUnassigned: number;
    homeCareTotal: number;
    homeCareCompleted: number;
    homeCareMissed: number;
    homeCareUnassigned: number;
  };
  refreshDashboardData: () => Promise<void>;
  messages: MessageItem[];
  addMessage: (message: Omit<MessageItem, 'id'>) => Promise<any> | void;
  homeHealthEpisodes: HomeHealthEpisode[];
  addHomeHealthEpisode: (episode: Omit<HomeHealthEpisode, 'id'>) => Promise<any> | void;
  communicationNotes: HomeHealthCommunicationNote[];
  addCommunicationNote: (note: Omit<HomeHealthCommunicationNote, 'id'>) => Promise<any> | void;
  orders: HomeHealthOrder[];
  addHomeHealthOrder: (order: Omit<HomeHealthOrder, 'id' | 'createdAt'>) => Promise<any> | void;
  incidentLogs: IncidentLog[];
  addIncidentLog: (log: Omit<IncidentLog, 'id' | 'createdAt'>) => Promise<any> | void;
  infectionLogs: any[];
  addInfectionLog: (log: any) => Promise<any>;
  faceToFaceEncounters: FaceToFaceEncounter[];
  addFaceToFaceEncounter: (encounter: Omit<FaceToFaceEncounter, 'id' | 'createdAt'>) => Promise<any>;
  facilities: Facility[];
  addFacility: (facility: Omit<Facility, 'id' | 'createdAt'>) => Promise<any>;
  pharmacies: Pharmacy[];
  addPharmacy: (pharmacy: Omit<Pharmacy, 'id' | 'createdAt'>) => Promise<any>;
  insurancePayers: InsurancePayer[];
  addInsurancePayer: (payer: Omit<InsurancePayer, 'id' | 'createdAt'>) => Promise<any>;
  patients: Patient[];
  visits: ScheduledVisit[];
  announcements: AnnouncementItem[];
  inquiries: Inquiry[];
  referrals: Referral[];
  clinicians: EmployeeClinician[];
  employeeVisits: EmployeeVisit[];
  unassignedVisits: UnassignedPatientVisit[];
  huvSfvRecords: HuvSfvRecord[];
  scheduleStats: any;
  scheduleMode: 'calendar' | 'map';
  setScheduleMode: (mode: 'calendar' | 'map') => void;
  addEmployeeVisit: (visit: Omit<EmployeeVisit, 'id'>) => void;
  updateEmployeeVisitStatus: (id: string, status: EmployeeVisit['status']) => void;
  deleteEmployeeVisit: (id: string) => void;
  assignVisitToClinician: (visitId: string, clinicianId: string) => void;
  bulkAssignVisits: (visitIds: string[], clinicianId: string) => void;
  deleteUnassignedVisit: (visitId: string) => void;
  addUnassignedVisit: (visit: Omit<UnassignedPatientVisit, 'id'>) => void;
  activeNavTab: string;
  setActiveNavTab: (tab: string) => void;
  intakeSubTab: 'inquiries' | 'referrals' | 'pipeline';
  setIntakeSubTab: (tab: 'inquiries' | 'referrals' | 'pipeline') => void;
  patientSubTab: 'charts' | 'directory';
  setPatientSubTab: (tab: 'charts' | 'directory') => void;
  chartTasks: PatientChartTask[];
  reassignPatientTask: (taskId: string, newClinicianName: string, newClinicianId?: string) => void;
  updatePatientTaskDetails: (taskId: string, updatedData: Partial<PatientChartTask>) => void;
  deletePatientTask: (taskId: string) => void;
  addPatientTask: (taskData: Omit<PatientChartTask, 'id'>) => void;
  serviceFilter: 'all' | ServiceLine;
  setServiceFilter: (filter: 'all' | ServiceLine) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  unreadCount: number;
  markMessageRead: (id: string) => void;
  selectedMessage: MessageItem | null;
  setSelectedMessage: (msg: MessageItem | null) => void;
  selectedPatient: Patient | null;
  setSelectedPatient: (pat: Patient | null) => void;
  selectedInquiry: Inquiry | null;
  setSelectedInquiry: (inq: Inquiry | null) => void;
  pendingPatientReferral: Referral | null;
  setPendingPatientReferral: (referral: Referral | null) => void;
  isNewPatientModalOpen: boolean;
  setIsNewPatientModalOpen: (open: boolean) => void;
  isInquiryModalOpen: boolean;
  setIsInquiryModalOpen: (open: boolean) => void;
  isNewReferralModalOpen: boolean;
  setIsNewReferralModalOpen: (open: boolean) => void;
  isCommandPaletteOpen: boolean;
  setIsCommandPaletteOpen: (open: boolean) => void;
  activeVideo: AnnouncementItem | null;
  setActiveVideo: (announcement: AnnouncementItem | null) => void;
  addNewPatient: (patient: Omit<Patient, 'id' | 'mrn'> & { mrn?: string; clinicalManager?: string; caseManager?: string; assignedClinician?: string }) => Promise<any> | void;
  addNewInquiry: (inquiry: Omit<Inquiry, 'id'>) => Promise<void> | void;
  updateInquiry: (id: string, inquiry: Partial<Inquiry>) => Promise<void> | void;
  addNewReferral: (referral: Omit<Referral, 'id'>) => Promise<void> | void;
  updateReferral: (id: string, referral: Partial<Referral>) => Promise<void> | void;
  markReferralAdmitted: (id: string) => Promise<void>;
  deleteReferral: (id: string) => Promise<void> | void;
  convertInquiryToReferral: (id: string) => Promise<Referral>;
  deleteInquiry: (id: string) => Promise<void> | void;

  // Platform Website Architecture ('hub' | 'central' | 'home_health' | 'home_care' | 'connect')
  currentWebsite: 'hub' | 'central' | 'home_health' | 'home_care' | 'connect';
  setCurrentWebsite: (site: 'hub' | 'central' | 'home_health' | 'home_care' | 'connect') => void;

  // Home Health & Home Care Active Tabs
  homeHealthTab: string;
  setHomeHealthTab: (tab: string) => void;
  homeCareTab: string;
  setHomeCareTab: (tab: string) => void;

  // Responsive Mobile Navigation Sidebar
  isMobileSidebarOpen: boolean;
  setIsMobileSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>;

  // CareOrbit Connect & Planner Suite
  connectModule: 'connect' | 'planner';
  setConnectModule: (module: 'connect' | 'planner') => void;
  connectRailTab: 'chat' | 'calls';
  setConnectRailTab: (tab: 'chat' | 'calls') => void;
  conversations: ChatConversation[];
  activeConversationId: string | null;
  setActiveConversationId: (id: string | null) => void;
  messagesMap: Record<string, ChatMessage[]>;
  sendChatMessage: (conversationId: string, content: string, attachment?: ChatMessage['attachment']) => void;
  markConversationRead: (conversationId: string) => void;
  callLogs: CallLogItem[];
  addCallLog: (call: Omit<CallLogItem, 'id'>) => void;
  createNewConversation: (data: any) => Promise<any>;
  fetchMessagesForConversation: (convId: string) => Promise<void>;
  refreshConnectConversations: () => Promise<void>;
  plannerTasks: PlannerTaskItem[];
  addPlannerTask: (task: Omit<PlannerTaskItem, 'id'>) => Promise<PlannerTaskItem>;
  updatePlannerTaskStage: (taskId: string, stage: PlannerTaskStage) => void;
  deletePlannerTask: (taskId: string) => void;
  activeCallModal: { isOpen: boolean; contactName: string; callType: 'audio' | 'video' } | null;
  setActiveCallModal: (val: { isOpen: boolean; contactName: string; callType: 'audio' | 'video' } | null) => void;
}

const HealthcareContext = createContext<HealthcareContextType | undefined>(undefined);

const initialRoute = typeof window !== 'undefined' ? parseRouteFromUrl() : null;

function parseRouteFromUrl(): {
  website: 'hub' | 'central' | 'home_health' | 'home_care' | 'connect';
  centralTab: string;
  intakeSubTab: 'inquiries' | 'referrals' | 'pipeline';
  patientSubTab: 'charts' | 'directory';
  homeHealthTab: string;
  homeCareTab: string;
  connectModule: 'connect' | 'planner';
  connectRailTab: 'chat' | 'calls';
} {
  if (typeof window === 'undefined') {
    return {
      website: 'hub',
      centralTab: 'dashboard',
      intakeSubTab: 'inquiries',
      patientSubTab: 'charts',
      homeHealthTab: 'dashboard',
      homeCareTab: 'dashboard',
      connectModule: 'connect',
      connectRailTab: 'chat',
    };
  }

  const rawPath = window.location.pathname.replace(/^\/+|\/+$/g, '');
  if (!rawPath || rawPath === 'hub') {
    return {
      website: 'hub',
      centralTab: 'dashboard',
      intakeSubTab: 'inquiries',
      patientSubTab: 'charts',
      homeHealthTab: 'dashboard',
      homeCareTab: 'dashboard',
      connectModule: 'connect',
      connectRailTab: 'chat',
    };
  }

  const parts = rawPath.split('/');
  const section = parts[0]?.toLowerCase();

  if (section === 'central') {
    const tab = parts[1] || 'dashboard';
    const subTab = parts[2] || '';
    let intakeSubTab: 'inquiries' | 'referrals' | 'pipeline' = 'inquiries';
    if (tab === 'intake' && (subTab === 'inquiries' || subTab === 'referrals' || subTab === 'pipeline')) {
      intakeSubTab = subTab as any;
    }
    let patientSubTab: 'charts' | 'directory' = 'charts';
    if (tab === 'patients' && (subTab === 'charts' || subTab === 'directory')) {
      patientSubTab = subTab as any;
    }
    return {
      website: 'central',
      centralTab: tab,
      intakeSubTab,
      patientSubTab,
      homeHealthTab: 'dashboard',
      homeCareTab: 'dashboard',
      connectModule: 'connect',
      connectRailTab: 'chat',
    };
  }

  if (section === 'home-health' || section === 'home_health') {
    const tab = parts[1] || 'dashboard';
    return {
      website: 'home_health',
      centralTab: 'dashboard',
      intakeSubTab: 'inquiries',
      patientSubTab: 'charts',
      homeHealthTab: tab,
      homeCareTab: 'dashboard',
      connectModule: 'connect',
      connectRailTab: 'chat',
    };
  }

  if (section === 'home-care' || section === 'home_care') {
    const tab = parts[1] || 'dashboard';
    return {
      website: 'home_care',
      centralTab: 'dashboard',
      intakeSubTab: 'inquiries',
      patientSubTab: 'charts',
      homeHealthTab: 'dashboard',
      homeCareTab: tab,
      connectModule: 'connect',
      connectRailTab: 'chat',
    };
  }

  if (section === 'connect') {
    const sub = parts[1] || 'chat';
    if (sub === 'planner') {
      return {
        website: 'connect',
        centralTab: 'dashboard',
        intakeSubTab: 'inquiries',
        patientSubTab: 'charts',
        homeHealthTab: 'dashboard',
      homeCareTab: 'dashboard',
        connectModule: 'planner',
        connectRailTab: 'chat',
      };
    }
    if (sub === 'calls') {
      return {
        website: 'connect',
        centralTab: 'dashboard',
        intakeSubTab: 'inquiries',
        patientSubTab: 'charts',
        homeHealthTab: 'dashboard',
      homeCareTab: 'dashboard',
        connectModule: 'connect',
        connectRailTab: 'calls',
      };
    }
    return {
      website: 'connect',
      centralTab: 'dashboard',
      intakeSubTab: 'inquiries',
      patientSubTab: 'charts',
      homeHealthTab: 'dashboard',
      homeCareTab: 'dashboard',
      connectModule: 'connect',
      connectRailTab: 'chat',
    };
  }

  return {
    website: 'hub',
    centralTab: 'dashboard',
    intakeSubTab: 'inquiries',
    patientSubTab: 'charts',
    homeHealthTab: 'dashboard',
    homeCareTab: 'dashboard',
    connectModule: 'connect',
    connectRailTab: 'chat',
  };
}

export const HealthcareProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authUser, setAuthUser] = useState<ModuleAuthUser | null>(() => {
    try {
      const raw = localStorage.getItem('careorbit_auth_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const authUserIdRef = useRef(authUser?.id);
  authUserIdRef.current = authUser?.id;
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(true);

  useEffect(() => {
    const token = localStorage.getItem('careorbit_auth_token');
    if (!token) {
      setAuthUser(null);
      setIsAuthChecking(false);
      return;
    }
    api.verifyModuleSession(token)
      .then((res) => {
        if (res.success && res.user) {
          setAuthUser(res.user);
          localStorage.setItem('careorbit_auth_user', JSON.stringify(res.user));
        } else {
          localStorage.removeItem('careorbit_auth_token');
          localStorage.removeItem('careorbit_auth_user');
          setAuthUser(null);
        }
      })
      .catch(() => {
        localStorage.removeItem('careorbit_auth_token');
        localStorage.removeItem('careorbit_auth_user');
        setAuthUser(null);
      })
      .finally(() => setIsAuthChecking(false));
  }, []);

  const setAuthSession = (user: ModuleAuthUser, token: string) => {
    localStorage.setItem('careorbit_auth_token', token);
    localStorage.setItem('careorbit_auth_user', JSON.stringify(user));
    setAuthUser(user);
  };

  const logoutAuth = () => {
    localStorage.removeItem('careorbit_auth_token');
    localStorage.removeItem('careorbit_auth_user');
    setAuthUser(null);
  };

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const savedTheme = localStorage.getItem('axxess_theme');
    const initialTheme = savedTheme === 'dark' ? 'dark' : 'light';
    document.documentElement.classList.toggle('dark', initialTheme === 'dark');
    document.documentElement.style.colorScheme = initialTheme;
    return initialTheme;
  });

  React.useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.style.colorScheme = theme;
    localStorage.setItem('axxess_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'light' ? 'dark' : 'light'));
  };

  const [organization, setOrganization] = useState({
    id: '',
    name: '',
    code: '',
    environment: '',
    releaseVersion: 'v2.4.0-cloud',
  });
  const [census, setCensus] = useState({
    total: 0,
    homeHealth: 0,
    homeCare: 0,
    hospice: 0,
    percentageHealth: 0,
    percentageCare: 0,
  });
  const [unassignedVisits7Days, setUnassignedVisits7Days] = useState({
    total: 0,
    homeHealth: 0,
    homeCare: 0,
  });
  const [intakeMetrics, setIntakeMetrics] = useState<Array<{
    service: string;
    inquiry: number;
    referral: number;
    admitted: number;
    conversionRate: string;
  }>>([]);
  const [scheduledSummary, setScheduledSummary] = useState({
    total: 0,
    completed: 0,
    inProgress: 0,
    notYetStarted: 0,
    unassigned: 0,
    missed: 0,
    homeHealthTotal: 0,
    homeHealthCompleted: 0,
    homeHealthMissed: 0,
    homeHealthUnassigned: 0,
    homeCareTotal: 0,
    homeCareCompleted: 0,
    homeCareMissed: 0,
    homeCareUnassigned: 0,
  });
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);

  const refreshDashboardData = useCallback(async () => {
    try {
      const [
        orgRes, metricsRes, msgRes, annRes, inqRes, refRes,
        patRes, clinRes, visitsRes, unassignedRes, huvSfvRes, schedStatsRes,
        episodesRes, commNotesRes, ordersRes, incidentLogsRes, faceToFaceRes,
        infectionLogsRes, facilitiesRes, pharmaciesRes, payersRes
      ] = await Promise.allSettled([
        api.getOrganization(),
        api.getDashboardMetrics(),
        api.getMessages(),
        api.getAnnouncements(),
        api.getInquiries(),
        api.getReferrals(),
        api.getPatients(),
        api.getClinicians(),
        api.getScheduleVisits(),
        api.getUnassignedVisits(),
        api.getHuvSfvRecords(),
        api.getScheduleStats(),
        api.getEpisodes(),
        api.getCommunicationNotes(),
        api.getOrders(),
        api.getIncidentLogs(),
        api.getFaceToFaceEncounters(),
        api.getInfectionLogs(),
        api.getFacilities(),
        api.getPharmacies(),
        api.getInsurancePayers(),
      ]);

      if (inqRes.status === 'fulfilled') {
        setInquiries(inqRes.value);
      }

      if (refRes.status === 'fulfilled') {
        setReferrals(refRes.value);
      }

      if (patRes.status === 'fulfilled') {
        setPatients(patRes.value);
      }

      if (clinRes.status === 'fulfilled') {
        setClinicians(clinRes.value);
      }

      if (visitsRes.status === 'fulfilled') {
        setEmployeeVisits(visitsRes.value);
      }

      if (unassignedRes.status === 'fulfilled') {
        setUnassignedVisits(unassignedRes.value);
      }

      if (huvSfvRes.status === 'fulfilled') {
        setHuvSfvRecords(huvSfvRes.value);
      }

      if (schedStatsRes.status === 'fulfilled') {
        setScheduleStats(schedStatsRes.value);
      }

      if (orgRes.status === 'fulfilled') {
        setOrganization(orgRes.value);
      }

      if (metricsRes.status === 'fulfilled') {
        const m = metricsRes.value;
        const total = m.activePatients?.total || 0;
        const hh = m.activePatients?.homeHealth || 0;
        const hc = m.activePatients?.homeCare || 0;
        const hospice = m.activePatients?.hospice || 0;
        const pctHealth = total > 0 ? Math.round((hh / total) * 100) : 0;
        const pctCare = total > 0 ? Math.round((hc / total) * 100) : 0;

        setCensus({
          total,
          homeHealth: hh,
          homeCare: hc,
          hospice,
          percentageHealth: pctHealth,
          percentageCare: pctCare,
        });

        if (m.unassignedVisits7Days) {
          setUnassignedVisits7Days(m.unassignedVisits7Days);
        }

        if (m.intakeLast30Days) {
          setIntakeMetrics(m.intakeLast30Days);
        }

        if (m.scheduledVisitsLast30Days) {
          const s = m.scheduledVisitsLast30Days;
          setScheduledSummary({
            total: s.total || 0,
            completed: s.completed || 0,
            inProgress: s.inProgress || 0,
            notYetStarted: s.scheduled || 0,
            unassigned: s.unassigned || 0,
            missed: s.missed || 0,
            homeHealthTotal: s.homeHealthTotal || 0,
            homeHealthCompleted: s.homeHealthCompleted || 0,
            homeHealthMissed: s.homeHealthMissed || 0,
            homeHealthUnassigned: s.homeHealthUnassigned || 0,
            homeCareTotal: s.homeCareTotal || 0,
            homeCareCompleted: s.homeCareCompleted || 0,
            homeCareMissed: s.homeCareMissed || 0,
            homeCareUnassigned: s.homeCareUnassigned || 0,
          });
        }
      }

      if (msgRes.status === 'fulfilled') {
        setMessages(msgRes.value);
      }

      if (annRes.status === 'fulfilled') {
        setAnnouncements(Array.isArray(annRes.value) ? annRes.value : []);
      }

      if (episodesRes.status === 'fulfilled' && Array.isArray(episodesRes.value)) {
        setHomeHealthEpisodes(episodesRes.value);
      }

      if (commNotesRes.status === 'fulfilled' && Array.isArray(commNotesRes.value)) {
        setCommunicationNotes(commNotesRes.value);
      }

      if (ordersRes.status === 'fulfilled' && Array.isArray(ordersRes.value)) {
        setOrders(ordersRes.value);
      }

      if (incidentLogsRes.status === 'fulfilled' && Array.isArray(incidentLogsRes.value)) {
        setIncidentLogs(incidentLogsRes.value);
      }
      if (faceToFaceRes.status === 'fulfilled' && Array.isArray(faceToFaceRes.value)) {
        setFaceToFaceEncounters(faceToFaceRes.value);
      }
      if (infectionLogsRes.status === 'fulfilled' && Array.isArray(infectionLogsRes.value)) {
        setInfectionLogs(infectionLogsRes.value);
      }
      if (facilitiesRes.status === 'fulfilled' && Array.isArray(facilitiesRes.value)) {
        setFacilities(facilitiesRes.value);
      }
      if (pharmaciesRes.status === 'fulfilled' && Array.isArray(pharmaciesRes.value)) {
        setPharmacies(pharmaciesRes.value);
      }
      if (payersRes.status === 'fulfilled' && Array.isArray(payersRes.value)) {
        setInsurancePayers(payersRes.value);
      }
    } catch (err) {
      console.error('[HealthcareContext] Error fetching dashboard data from backend:', err);
    }
  }, []);

  useEffect(() => {
    const clearAgencyData = () => {
      setOrganization({ id: '', name: '', code: '', environment: '', releaseVersion: 'v2.4.0-cloud' });
      setCensus({ total: 0, homeHealth: 0, homeCare: 0, hospice: 0, percentageHealth: 0, percentageCare: 0 });
      setScheduledSummary({ total: 0, completed: 0, inProgress: 0, notYetStarted: 0, unassigned: 0, missed: 0, homeHealthTotal: 0, homeHealthCompleted: 0, homeHealthMissed: 0, homeHealthUnassigned: 0, homeCareTotal: 0, homeCareCompleted: 0, homeCareMissed: 0, homeCareUnassigned: 0 });
      setMessages([]); setAnnouncements([]); setPatients([]); setClinicians([]); setEmployeeVisits([]); setUnassignedVisits([]); setHuvSfvRecords([]);
      setHomeHealthEpisodes([]); setCommunicationNotes([]); setOrders([]); setIncidentLogs([]); setInfectionLogs([]); setFaceToFaceEncounters([]);
      setFacilities([]); setPharmacies([]); setInsurancePayers([]); setInquiries([]); setReferrals([]); setConversations([]);
      setCallLogs([]); setPlannerTasks([]); setActiveConversationId(null); setMessagesMap({});
    };
    clearAgencyData();
    if (authUser?.id) void refreshDashboardData();
  }, [authUser?.id, refreshDashboardData]);
  const [homeHealthEpisodes, setHomeHealthEpisodes] = useState<HomeHealthEpisode[]>([]);
  const [communicationNotes, setCommunicationNotes] = useState<HomeHealthCommunicationNote[]>([]);
  const [orders, setOrders] = useState<HomeHealthOrder[]>([]);
  const [incidentLogs, setIncidentLogs] = useState<IncidentLog[]>([]);
  const [infectionLogs, setInfectionLogs] = useState<any[]>([]);
  const [faceToFaceEncounters, setFaceToFaceEncounters] = useState<FaceToFaceEncounter[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [pharmacies, setPharmacies] = useState<Pharmacy[]>([]);
  const [insurancePayers, setInsurancePayers] = useState<InsurancePayer[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [visits] = useState<ScheduledVisit[]>([]);
  const [activeNavTab, setActiveNavTab] = useState<string>(initialRoute?.centralTab || 'dashboard');
  const [serviceFilter, setServiceFilter] = useState<'all' | ServiceLine>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedMessage, setSelectedMessage] = useState<MessageItem | null>(null);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [intakeSubTab, setIntakeSubTab] = useState<'inquiries' | 'referrals' | 'pipeline'>(initialRoute?.intakeSubTab || 'inquiries');
  const [patientSubTab, setPatientSubTab] = useState<'charts' | 'directory'>(initialRoute?.patientSubTab || 'charts');
  const [homeHealthTab, setHomeHealthTab] = useState<string>(initialRoute?.homeHealthTab || 'dashboard');
  const [homeCareTab, setHomeCareTab] = useState<string>(initialRoute?.homeCareTab || 'dashboard');
  const [chartTasks, setChartTasks] = useState<PatientChartTask[]>([]);
  const [selectedInquiry, setSelectedInquiry] = useState<Inquiry | null>(null);
  const [pendingPatientReferral, setPendingPatientReferral] = useState<Referral | null>(null);
  const [isInquiryModalOpen, setIsInquiryModalOpen] = useState(false);
  const [isNewPatientModalOpen, setIsNewPatientModalOpen] = useState(false);
  const [isNewReferralModalOpen, setIsNewReferralModalOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [activeVideo, setActiveVideo] = useState<AnnouncementItem | null>(null);

  const [clinicians, setClinicians] = useState<EmployeeClinician[]>([]);
  const [employeeVisits, setEmployeeVisits] = useState<EmployeeVisit[]>([]);
  const [unassignedVisits, setUnassignedVisits] = useState<UnassignedPatientVisit[]>([]);
  const [huvSfvRecords, setHuvSfvRecords] = useState<HuvSfvRecord[]>([]);
  const [scheduleStats, setScheduleStats] = useState<any>(null);

  // Platform Website Switcher ('hub' | 'central' | 'home_health' | 'home_care' | 'connect')
  const [currentWebsite, setCurrentWebsite] = useState<'hub' | 'central' | 'home_health' | 'home_care' | 'connect'>(initialRoute?.website || 'hub');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // CareOrbit Connect & Planner State
  const [connectModule, setConnectModule] = useState<'connect' | 'planner'>(initialRoute?.connectModule || 'connect');
  const [connectRailTab, setConnectRailTab] = useState<'chat' | 'calls'>(initialRoute?.connectRailTab || 'chat');
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messagesMap, setMessagesMap] = useState<Record<string, ChatMessage[]>>({});
  const [callLogs, setCallLogs] = useState<CallLogItem[]>([]);
  const [plannerTasks, setPlannerTasks] = useState<PlannerTaskItem[]>([]);
  const [activeCallModal, setActiveCallModal] = useState<{ isOpen: boolean; contactName: string; callType: 'audio' | 'video' } | null>(null);

  // Synchronize React navigation state -> URL pathname
  useEffect(() => {
    let targetPath = '/hub';
    if (currentWebsite === 'hub') {
      targetPath = '/hub';
    } else if (currentWebsite === 'central') {
      if (activeNavTab === 'intake') {
        targetPath = `/central/intake/${intakeSubTab || 'inquiries'}`;
      } else if (activeNavTab === 'patients') {
        targetPath = `/central/patients/${patientSubTab || 'charts'}`;
      } else {
        targetPath = `/central/${activeNavTab || 'dashboard'}`;
      }
    } else if (currentWebsite === 'home_health') {
      targetPath = `/home-health/${homeHealthTab || 'dashboard'}`;
    } else if (currentWebsite === 'home_care') {
      targetPath = `/home-care/${homeCareTab || 'dashboard'}`;
    } else if (currentWebsite === 'connect') {
      if (connectModule === 'planner') {
        targetPath = '/connect/planner';
      } else {
        targetPath = `/connect/${connectRailTab || 'chat'}`;
      }
    }

    if (typeof window !== 'undefined' && window.location.pathname !== targetPath) {
      if (window.location.pathname.startsWith('/invite/')) return;
      if (window.location.pathname === '/' && targetPath === '/hub') {
        window.history.replaceState({ path: targetPath }, '', targetPath);
      } else {
        window.history.pushState({ path: targetPath }, '', targetPath);
      }
    }
  }, [
    currentWebsite,
    activeNavTab,
    intakeSubTab,
    patientSubTab,
    homeHealthTab,
    homeCareTab,
    connectModule,
    connectRailTab
  ]);

  // Handle browser Back / Forward history buttons
  useEffect(() => {
    const handlePopState = () => {
      const route = parseRouteFromUrl();
      setCurrentWebsite(route.website);
      setActiveNavTab(route.centralTab);
      setIntakeSubTab(route.intakeSubTab);
      setPatientSubTab(route.patientSubTab);
      setHomeHealthTab(route.homeHealthTab);
      setHomeCareTab(route.homeCareTab);
      setConnectModule(route.connectModule);
      setConnectRailTab(route.connectRailTab);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const refreshConnectConversations = useCallback(async () => {
    const isAdminUser = Boolean(
      authUser?.isSuperAdmin ||
        ['admin', 'agency_admin', 'administrator'].includes((authUser?.role || '').toLowerCase())
    );
    const hasConnectAccess =
      !authUser?.moduleAccess ||
      authUser.moduleAccess.includes('connect') ||
      (isAdminUser &&
        (authUser.moduleAccess.includes('central') ||
          authUser.moduleAccess.includes('home_health') ||
          authUser.moduleAccess.includes('home_care')));
    if (!hasConnectAccess) return;
    const requestedAccountId = authUserIdRef.current;
    try {
      const convs = await api.getConnectConversations();
      if (authUserIdRef.current === requestedAccountId && Array.isArray(convs)) {
        setConversations(convs);
      }
    } catch (err) {
      console.error('Failed to refresh connect conversations:', err);
    }
  }, []);

  useEffect(() => {
    let isCurrentAccount = true;
    if (authUser?.id) {
      // Never render the previous account's private conversations while the
      // newly authenticated account's roster is loading.
      setConversations([]);
      setActiveConversationId(null);
      setMessagesMap({});
      setCallLogs([]);
      const isAdminUser = Boolean(
        authUser.isSuperAdmin ||
          ['admin', 'agency_admin', 'administrator'].includes((authUser.role || '').toLowerCase())
      );
      const hasConnectAccess =
        !authUser.moduleAccess ||
        authUser.moduleAccess.includes('connect') ||
        (isAdminUser &&
          (authUser.moduleAccess.includes('central') ||
            authUser.moduleAccess.includes('home_health') ||
            authUser.moduleAccess.includes('home_care')));
      if (hasConnectAccess) {
        void Promise.allSettled([api.getConnectConversations(), api.getConnectCallLogs()]).then(([convs, calls]) => {
          if (!isCurrentAccount) return;
          if (convs.status === 'fulfilled' && Array.isArray(convs.value)) setConversations(convs.value);
          if (calls.status === 'fulfilled' && Array.isArray(calls.value)) setCallLogs(calls.value);
        });
      }
    } else {
      setConversations([]);
      setActiveConversationId(null);
      setMessagesMap({});
      setCallLogs([]);
    }
    return () => { isCurrentAccount = false; };
  }, [authUser?.id]);

  const fetchMessagesForConversation = useCallback(async (conversationId: string) => {
    try {
      const msgs = await api.getConnectMessages(conversationId);
      if (Array.isArray(msgs)) {
        setMessagesMap(prev => ({ ...prev, [conversationId]: msgs }));
      }
    } catch (err) {
      console.error('Failed to fetch messages for conversation:', err);
    }
  }, []);

  const sendChatMessage = async (conversationId: string, content: string, attachment?: ChatMessage['attachment']) => {
    try {
      const createdMsg = await api.sendConnectMessage(conversationId, {
        content,
        senderId: authUser?.id || 'current-user',
        senderName: authUser?.fullName || 'Authorized Staff',
        senderRole: authUser?.title || 'Staff Member',
        attachment
      });

      setMessagesMap(prev => ({
        ...prev,
        [conversationId]: [...(prev[conversationId] || []), createdMsg]
      }));

      setConversations(prev =>
        prev.map(c => {
          if (c.id === conversationId) {
            return {
              ...c,
              lastMessage: {
                senderName: 'You',
                content: attachment ? `[Attachment: ${attachment.name}] ${content}` : content,
                timestamp: createdMsg.timestamp,
                isRead: true
              }
            };
          }
          return c;
        })
      );
    } catch (err) {
      console.error('Failed to send message:', err);
      throw err;
    }
  };

  const markConversationRead = useCallback(async (conversationId: string) => {
    try {
      await api.markConnectConversationRead(conversationId);
    } catch (err) {
      console.error('Failed to mark conversation read on server:', err);
    }
    setConversations(prev => {
      const target = prev.find(c => c.id === conversationId);
      if (!target || target.unreadCount === 0) return prev;
      return prev.map(c => (c.id === conversationId ? { ...c, unreadCount: 0 } : c));
    });
  }, []);

  const createNewConversation = async (data: any) => {
    try {
      const newConv = await api.createConnectConversation(data);
      setConversations(prev => [newConv, ...prev]);
      setActiveConversationId(newConv.id);
      return newConv;
    } catch (err) {
      console.error('Failed to create conversation:', err);
      throw err;
    }
  };

  const addCallLog = async (call: Omit<CallLogItem, 'id'>) => {
    const logged = await api.logConnectCall(call);
    setCallLogs(prev => [logged, ...prev]);
    return logged;
  };

  const addPlannerTask = async (task: Omit<PlannerTaskItem, 'id'>) => {
    if (!task.patientId || !task.assignedClinicianId) {
      throw new Error('Select a patient and clinician before scheduling this task.');
    }
    const savedVisit = await api.createScheduleVisit({
      employeeId: task.assignedClinicianId,
      patientId: task.patientId,
      patientName: task.patientName,
      serviceLine: task.serviceLine,
      visitType: task.title,
      scheduledDate: task.dueDate,
      timeSlot: task.dueTime,
      notes: task.notes,
    });
    const newTask: PlannerTaskItem = { ...task, id: String(savedVisit.id) };
    setPlannerTasks(prev => [newTask, ...prev]);
    setEmployeeVisits(prev => [savedVisit, ...prev]);
    void refreshDashboardData();
    return newTask;
  };

  const updatePlannerTaskStage = (taskId: string, stage: PlannerTaskStage) => {
    setPlannerTasks(prev =>
      prev.map(t => (t.id === taskId ? { ...t, stage } : t))
    );
  };

  const deletePlannerTask = (taskId: string) => {
    setPlannerTasks(prev => prev.filter(t => t.id !== taskId));
  };
  const [scheduleMode, setScheduleMode] = useState<'calendar' | 'map'>('calendar');

  const addEmployeeVisit = async (visitData: Omit<EmployeeVisit, 'id'>) => {
    try {
      const created = await api.createScheduleVisit(visitData);
      setEmployeeVisits(prev => [created, ...prev]);
      refreshDashboardData();
      return created;
    } catch (err: any) {
      console.error('Failed to create visit in database:', err);
      throw err;
    }
  };

  const updateEmployeeVisitStatus = async (id: string, status: EmployeeVisit['status']) => {
    try {
      await api.updateScheduleVisit(id, { status });
      setEmployeeVisits(prev => prev.map(v => v.id === id ? { ...v, status } : v));
      refreshDashboardData();
    } catch (err) {
      console.error('Failed to update visit status:', err);
      throw err;
    }
  };

  const deleteEmployeeVisit = async (id: string) => {
    try {
      await api.deleteScheduleVisit(id);
      setEmployeeVisits(prev => prev.filter(v => v.id !== id));
      refreshDashboardData();
    } catch (err) {
      console.error('Failed to delete visit:', err);
      throw err;
    }
  };

  const assignVisitToClinician = async (visitId: string, clinicianId: string) => {
    try {
      await api.assignUnassignedVisit(visitId, clinicianId);
      refreshDashboardData();
    } catch (err) {
      console.error('Failed to assign visit:', err);
      throw err;
    }
  };

  const bulkAssignVisits = async (visitIds: string[], clinicianId: string) => {
    try {
      await api.bulkAssignUnassignedVisits(visitIds, clinicianId);
      refreshDashboardData();
    } catch (err) {
      console.error('Failed to bulk assign visits:', err);
      refreshDashboardData();
    }
  };

  const deleteUnassignedVisit = async (visitId: string) => {
    try {
      await api.deleteUnassignedVisit(visitId);
      setUnassignedVisits(prev => prev.filter(v => v.id !== visitId));
      refreshDashboardData();
    } catch (err) {
      console.error('Failed to delete unassigned visit:', err);
      throw err;
    }
  };

  const addUnassignedVisit = (visitData: Omit<UnassignedPatientVisit, 'id'>) => {
    const newVisit: UnassignedPatientVisit = {
      id: `uv-${Date.now()}`,
      ...visitData
    };
    setUnassignedVisits(prev => [newVisit, ...prev]);
  };

  const unreadCount = React.useMemo(() => {
    const connectUnread = (conversations || []).reduce((acc, c) => acc + (c.unreadCount || 0), 0);
    const emrUnread = (messages || []).filter(m => !m.isRead).length;
    return connectUnread + emrUnread;
  }, [conversations, messages]);

  const markMessageRead = async (id: string) => {
    setMessages(prev => prev.map(m => m.id === id ? { ...m, isRead: true } : m));
    try {
      await api.markMessageRead(id);
    } catch (err) {
      console.error('[HealthcareContext] Failed to mark message read on server:', err);
    }
  };

  const addMessage = async (message: Omit<MessageItem, 'id'>) => {
    try {
      const payload = {
        subject: message.subject,
        body: message.body || message.snippet,
        plainText: (message as any).plainText || message.snippet,
        recipients: message.recipientNames || [message.patientName || 'Care Team'],
        recipientEmails: (message as any).recipientEmails || [],
        priority: message.priority || 'routine',
        serviceLine: message.serviceLine || 'home_health',
        patientId: message.regardingPatientId || null,
        attachments: (message as any).attachments || (message.attachmentName ? [{ name: message.attachmentName, size: '24 KB', uploadedAt: new Date().toISOString() }] : []),
      };
      const res = await api.createMessage(payload);
      const created = res.data || res;
      if (res.emailDeliveryError && created && typeof created === 'object') {
        (created as any).emailDeliveryError = res.emailDeliveryError;
      }
      setMessages(prev => [created, ...prev]);
      refreshDashboardData();
      return created;
    } catch (err) {
      console.error('[HealthcareContext] Failed to save message to database:', err);
      throw err;
    }
  };

  const addHomeHealthEpisode = async (episode: Omit<HomeHealthEpisode, 'id'>) => {
    try {
      const created = await api.createEpisode(episode);
      setHomeHealthEpisodes(prev => [created, ...prev]);
      // Update patient in patients state so all patient charts, lists, and active patients have updated episode dates
      setPatients(prev => prev.map(p => {
        if (p.id === episode.patientId || p.mrn === episode.patientId) {
          return {
            ...p,
            startOfCareDate: episode.startOfCareDate,
            episodeStart: episode.episodeStartDate,
            episodeEnd: episode.episodeEndDate,
            attendingPhysician: episode.primaryPhysician || p.attendingPhysician,
            insuranceName: episode.primaryInsurance || p.insuranceName,
          };
        }
        return p;
      }));
      refreshDashboardData();
      return created;
    } catch (err) {
      console.error('[HealthcareContext] Failed to save episode to database:', err);
      throw err;
    }
  };

  const addCommunicationNote = async (note: Omit<HomeHealthCommunicationNote, 'id'>) => {
    try {
      const created = await api.createCommunicationNote(note);
      setCommunicationNotes(prev => [created, ...prev]);
      refreshDashboardData();
      return created;
    } catch (err) {
      console.error('[HealthcareContext] Failed to create communication note:', err);
      throw err;
    }
  };

  const addHomeHealthOrder = async (order: Omit<HomeHealthOrder, 'id' | 'createdAt'>) => {
    try {
      const created = await api.createOrder(order);
      setOrders(prev => [created, ...prev]);
      refreshDashboardData();
      return created;
    } catch (err) {
      console.error('[HealthcareContext] Failed to create order:', err);
      throw err;
    }
  };

  const addIncidentLog = async (log: Omit<IncidentLog, 'id' | 'createdAt'>) => {
    try {
      const created = await api.createIncidentLog(log);
      setIncidentLogs(prev => [created, ...prev]);
      refreshDashboardData();
      return created;
    } catch (err) {
      console.error('[HealthcareContext] Failed to create incident log:', err);
      throw err;
    }
  };

  const addInfectionLog = async (log: any) => {
    try {
      const created = await api.createInfectionLog(log);
      setInfectionLogs(prev => [created, ...prev]);
      void refreshDashboardData();
      return created;
    } catch (err) {
      console.error('[HealthcareContext] Failed to create infection log:', err);
      throw err;
    }
  };

  const addFaceToFaceEncounter = async (encounter: Omit<FaceToFaceEncounter, 'id' | 'createdAt'>) => {
    const created = await api.createFaceToFaceEncounter(encounter);
    setFaceToFaceEncounters(prev => [created, ...prev]);
    void refreshDashboardData();
    return created;
  };

  const addFacility = async (facility: Omit<Facility, 'id' | 'createdAt'>) => {
    const created = await api.createFacility({
      ...facility,
      contactPerson: [facility.contactFirstName, facility.contactLastName].filter(Boolean).join(' '),
      comments: facility.comment,
    });
    setFacilities(prev => [created, ...prev.filter(item => item.id !== created.id)]);
    void refreshDashboardData();
    return created;
  };

  const addPharmacy = async (pharmacy: Omit<Pharmacy, 'id' | 'createdAt'>) => {
    const created = await api.createPharmacy({
      ...pharmacy,
      contactPerson: [pharmacy.contactFirstName, pharmacy.contactLastName].filter(Boolean).join(' '),
      comments: pharmacy.comment,
    });
    setPharmacies(prev => [created, ...prev.filter(item => item.id !== created.id)]);
    void refreshDashboardData();
    return created;
  };

  const addInsurancePayer = async (payer: Omit<InsurancePayer, 'id' | 'createdAt'>) => {
    const created = await api.createInsurancePayer({
      ...payer,
      billingProviderId: (payer as any).payerId || (payer as any).billingProviderId,
      contactPerson: (payer as any).contactName || (payer as any).contactPerson,
      configuration: { ...((payer as any).billingInfo || {}), ...((payer as any).configuration || {}), displayName: (payer as any).displayName || '', providerIdCode: (payer as any).providerIdCode || '' },
    });
    setInsurancePayers(prev => [created, ...prev.filter(item => item.id !== created.id)]);
    void refreshDashboardData();
    return created;
  };

  const addNewPatient = async (newPatData: Omit<Patient, 'id' | 'mrn'> & { mrn?: string; clinicalManager?: string; caseManager?: string; assignedClinician?: string }) => {
    try {
      const created = await api.createPatient(newPatData);
      setPatients(prev => [created, ...prev]);
      refreshDashboardData();
      return created;
    } catch (err) {
      console.error('Failed to create patient in database:', err);
      throw err;
    }
  };

  const addNewInquiry = async (inquiryData: Omit<Inquiry, 'id'>) => {
    try {
      const created = await api.createInquiry(inquiryData);
      setInquiries(prev => [created, ...prev]);
      refreshDashboardData();
    } catch (err) {
      console.error('Failed to create inquiry in database:', err);
      throw err;
    }
  };

  const updateInquiry = async (id: string, updatedData: Partial<Inquiry>) => {
    try {
      const updated = await api.updateInquiry(id, updatedData);
      setInquiries(prev => prev.map(item => item.id === id ? { ...item, ...updated } : item));
      refreshDashboardData();
    } catch (err) {
      console.error('Failed to update inquiry in database:', err);
      throw err;
    }
  };

  const addNewReferral = async (referralData: Omit<Referral, 'id'>) => {
    try {
      const created = await api.createReferral(referralData);
      setReferrals(prev => [created, ...prev]);
      refreshDashboardData();
    } catch (err) {
      console.error('Failed to create referral in database:', err);
      throw err;
    }
  };

  const updateReferral = async (id: string, updatedData: Partial<Referral>) => {
    try {
      const updated = await api.updateReferral(id, updatedData);
      setReferrals(prev => prev.map(item => item.id === id ? { ...item, ...updated } : item));
      refreshDashboardData();
    } catch (err) {
      console.error('Failed to update referral in database:', err);
      throw err;
    }
  };

  const markReferralAdmitted = async (id: string) => {
    const updated = await api.updateReferral(id, { status: 'admitted' });
    setReferrals(prev => prev.map(item => item.id === id ? { ...item, ...updated, status: 'admitted' } : item));
    await refreshDashboardData();
  };

  const deleteReferral = async (id: string) => {
    try {
      await api.deleteReferral(id);
      setReferrals(prev => prev.filter(r => r.id !== id));
      refreshDashboardData();
    } catch (err) {
      console.error('Failed to delete referral in database:', err);
      setReferrals(prev => prev.filter(r => r.id !== id));
    }
  };

  const convertInquiryToReferral = async (id: string) => {
    try {
      const res = await api.convertInquiryToReferral(id);
      if (!res.convertedReferral) throw new Error('The referral was not created. Please try again.');
      setInquiries(prev => prev.map(item => item.id === id ? { ...item, status: 'converted' } : item));
      setReferrals(prev => [res.convertedReferral, ...prev.filter(referral => referral.id !== res.convertedReferral.id)]);
      refreshDashboardData();
      return res.convertedReferral as Referral;
    } catch (err) {
      console.error('Failed to convert inquiry in database:', err);
      throw err;
    }
  };

  const deleteInquiry = async (id: string) => {
    try {
      await api.deleteInquiry(id);
      setInquiries(prev => prev.filter(item => item.id !== id));
      refreshDashboardData();
    } catch (err) {
      console.error('Failed to delete inquiry in database:', err);
      setInquiries(prev => prev.filter(item => item.id !== id));
    }
  };

  const reassignPatientTask = (taskId: string, newClinicianName: string, newClinicianId?: string) => {
    setChartTasks(prev => prev.map(t => t.id === taskId ? {
      ...t,
      assignedTo: newClinicianName,
      assignedClinicianId: newClinicianId || t.assignedClinicianId
    } : t));
  };

  const updatePatientTaskDetails = (taskId: string, updatedData: Partial<PatientChartTask>) => {
    setChartTasks(prev => prev.map(t => t.id === taskId ? {
      ...t,
      ...updatedData
    } : t));
  };

  const deletePatientTask = (taskId: string) => {
    setChartTasks(prev => prev.filter(t => t.id !== taskId));
  };

  const addPatientTask = (taskData: Omit<PatientChartTask, 'id'>) => {
    const newTask: PatientChartTask = {
      id: `pct-${Date.now()}`,
      ...taskData
    };
    setChartTasks(prev => [newTask, ...prev]);
  };

  return (
    <HealthcareContext.Provider
      value={{
        authUser,
        isAuthChecking,
        setAuthSession,
        logoutAuth,
        theme,
        toggleTheme,
        organization,
        census,
        unassignedVisits7Days,
        intakeMetrics,
        scheduledSummary,
        refreshDashboardData,
        messages,
        addMessage,
        homeHealthEpisodes,
        addHomeHealthEpisode,
        communicationNotes,
        addCommunicationNote,
        orders,
        addHomeHealthOrder,
        incidentLogs,
        addIncidentLog,
        infectionLogs,
        addInfectionLog,
        faceToFaceEncounters,
        addFaceToFaceEncounter,
        facilities,
        addFacility,
        pharmacies,
        addPharmacy,
        insurancePayers,
        addInsurancePayer,
        patients,
        visits,
        announcements,
        inquiries,
        referrals,
        clinicians,
        employeeVisits,
        unassignedVisits,
        huvSfvRecords,
        scheduleStats,
        scheduleMode,
        setScheduleMode,
        addEmployeeVisit,
        updateEmployeeVisitStatus,
        deleteEmployeeVisit,
        assignVisitToClinician,
        bulkAssignVisits,
        deleteUnassignedVisit,
        addUnassignedVisit,
        activeNavTab,
        setActiveNavTab,
        intakeSubTab,
        setIntakeSubTab,
        patientSubTab,
        setPatientSubTab,
        chartTasks,
        reassignPatientTask,
        updatePatientTaskDetails,
        deletePatientTask,
        addPatientTask,
        serviceFilter,
        setServiceFilter,
        searchQuery,
        setSearchQuery,
        unreadCount,
        markMessageRead,
        selectedMessage,
        setSelectedMessage,
        selectedPatient,
        setSelectedPatient,
        selectedInquiry,
        setSelectedInquiry,
        pendingPatientReferral,
        setPendingPatientReferral,
        isNewPatientModalOpen,
        setIsNewPatientModalOpen,
        isInquiryModalOpen,
        setIsInquiryModalOpen,
        isNewReferralModalOpen,
        setIsNewReferralModalOpen,
        isCommandPaletteOpen,
        setIsCommandPaletteOpen,
        activeVideo,
        setActiveVideo,
        addNewPatient,
        addNewInquiry,
        updateInquiry,
        addNewReferral,
        updateReferral,
        markReferralAdmitted,
        deleteReferral,
        convertInquiryToReferral,
        deleteInquiry,
        currentWebsite,
        setCurrentWebsite,
        homeHealthTab,
        setHomeHealthTab,
        homeCareTab,
        setHomeCareTab,
        isMobileSidebarOpen,
        setIsMobileSidebarOpen,
        connectModule,
        setConnectModule,
        connectRailTab,
        setConnectRailTab,
        conversations,
        activeConversationId,
        setActiveConversationId,
        messagesMap,
        sendChatMessage,
        markConversationRead,
        callLogs,
        addCallLog,
        createNewConversation,
        fetchMessagesForConversation,
        refreshConnectConversations,
        plannerTasks,
        addPlannerTask,
        updatePlannerTaskStage,
        deletePlannerTask,
        activeCallModal,
        setActiveCallModal
      }}
    >
      {children}
    </HealthcareContext.Provider>
  );
};

export const useHealthcare = () => {
  const context = useContext(HealthcareContext);
  if (!context) {
    throw new Error('useHealthcare must be used within HealthcareProvider');
  }
  return context;
};
