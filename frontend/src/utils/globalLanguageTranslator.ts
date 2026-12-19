// Global UI Language Translator (English <-> Español)
// Translates visible UI text nodes and placeholders across all CareOrbit modules.

const STORAGE_KEY = 'careorbit_language';

const ES_DICT: Record<string, string> = {
  'Home': 'Inicio',
  'Create': 'Crear',
  'Patients': 'Pacientes',
  'Schedule': 'Horario',
  'View': 'Ver',
  'Reports': 'Informes',
  'Dashboard': 'Panel',
  'My Dashboard': 'Mi Panel',
  'Central Intake': 'Admisión Central',
  'Schedule Center': 'Centro de Horarios',
  'Patient Charts': 'Expedientes de Pacientes',
  'Reports & Census': 'Informes y Censo',
  'Support Tickets': 'Tickets de Soporte',
  'Agency Administration': 'Administración de Agencia',
  'Report Center': 'Centro de Informes',
  'Completed Reports': 'Informes Completados',
  'Edit Profile': 'Editar Perfil',
  'Account Actions': 'Acciones de Cuenta',
  'ACCOUNT ACTIONS': 'ACCIONES DE CUENTA',
  'Reset Signature': 'Restablecer Firma',
  'Switch to Homecare': 'Cambiar a Homecare',
  'Organization:': 'Organización:',
  'Email:': 'Correo:',
  'Profile Created:': 'Perfil Creado:',
  'Address Line 1:': 'Dirección Línea 1:',
  'Address Line 2:': 'Dirección Línea 2:',
  'City:': 'Ciudad:',
  'State:': 'Estado:',
  'Zip:': 'Código Postal:',
  'Home Phone:': 'Teléfono de Casa:',
  'Mobile Phone:': 'Teléfono Móvil:',
  'Software Language:': 'Idioma del Software:',
  'Other Information': 'Otra Información',
  'OTHER INFORMATION': 'OTRA INFORMACIÓN',
  'Social Security Number:': 'Número de Seguro Social:',
  'Save': 'Guardar',
  'Close': 'Cerrar',
  'Cancel': 'Cancelar',
  'Delete': 'Eliminar',
  'Clear': 'Limpiar',
  'Refresh': 'Actualizar',
  'Print': 'Imprimir',
  'Export': 'Exportar',
  'Search': 'Buscar',
  'Actions': 'Acciones',
  'Status': 'Estado',
  'Branch': 'Sucursal',
  'Organization': 'Organización',
  'Inquiries': 'Consultas',
  'Referrals': 'Referencias',
  'Employee Calendar': 'Calendario de Empleados',
  'Patient Calendar': 'Calendario de Pacientes',
  'Unassigned Patient Visits': 'Visitas Sin Asignar',
  'Generate Report': 'Generar Informe',
  'Required Field': 'Campo Obligatorio',
  '* = Required Field': '* = Campo Obligatorio',
  'New Patient': 'Nuevo Paciente',
  'Admit Patient': 'Admitir Paciente',
  'Compose Message': 'Redactar Mensaje',
  'My Messages': 'Mis Mensajes',
  'My Schedule / Tasks': 'Mi Horario / Tareas',
  'Non-Visit Activity Log': 'Registro de Actividad Sin Visita',
  'Quality Assurance (QA) Center': 'Centro de Garantía de Calidad (QA)',
  'Employee Schedule': 'Horario de Empleados',
  'Patient Schedule': 'Horario de Pacientes',
  'Frequency Watch': 'Control de Frecuencia',
  'HUV and SFV Status Report': 'Informe de Estado HUV y SFV',
  'Patient Reports': 'Informes de Pacientes',
  'Scheduled Reports': 'Informes Programados',
  'Employee Reports': 'Informes de Empleados',
  'No reports match your search.': 'No hay informes que coincidan con su búsqueda.',
  'Logout': 'Cerrar Sesión',
  'Profile': 'Perfil',
  'Switch Panel': 'Cambiar Panel',
};

const originalTextMap = new WeakMap<Text, string>();

function translateNode(node: Text, lang: 'en' | 'es') {
  const raw = originalTextMap.get(node) ?? node.nodeValue ?? '';
  if (!originalTextMap.has(node)) {
    originalTextMap.set(node, raw);
  }
  const trimmed = raw.trim();
  if (!trimmed) return;

  if (lang === 'es') {
    const translated = ES_DICT[trimmed];
    if (translated && node.nodeValue !== raw.replace(trimmed, translated)) {
      node.nodeValue = raw.replace(trimmed, translated);
    }
  } else {
    if (node.nodeValue !== raw) {
      node.nodeValue = raw;
    }
  }
}

export function applyAppLanguage(lang: 'en' | 'es') {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lang;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let current = walker.nextNode();
  while (current) {
    translateNode(current as Text, lang);
    current = walker.nextNode();
  }
}

export function setAppLanguage(lang: 'en' | 'es') {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {}
  applyAppLanguage(lang);
}

export function getAppLanguage(): 'en' | 'es' {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'es' ? 'es' : 'en';
  } catch {
    return 'en';
  }
}

export function initGlobalLanguageTranslator() {
  if (typeof window === 'undefined' || (window as any).__globalLangInit) return;
  (window as any).__globalLangInit = true;

  let rafId = 0;
  const run = () => {
    rafId = 0;
    const lang = getAppLanguage();
    if (lang === 'es') applyAppLanguage('es');
  };
  const schedule = () => {
    if (!rafId) rafId = window.requestAnimationFrame(run);
  };

  const observer = new MutationObserver(schedule);
  observer.observe(document.body, { childList: true, subtree: true });
  schedule();
}
