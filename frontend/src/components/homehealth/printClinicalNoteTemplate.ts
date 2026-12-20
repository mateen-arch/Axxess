export interface ClinicalPrintRecord {
  organizationName: string;
  taskTitle: string;
  patientName: string;
  dob: string;
  mrn: string;
  visitDate: string;
  physicianLastVisit: string;
  visitStartTime: string;
  visitEndTime: string;
  surcharge: string;
  mileage: string;
  travelStartTime: string;
  travelEndTime: string;
  primaryDx: string;
  secondaryDx: string;
  vitals: {
    temperature?: string;
    temperatureRoute?: string;
    o2Saturation?: string;
    o2Method?: string;
    pulseRate?: string;
    pulseLocation?: string;
    bpSittingLeft?: string;
    respirations?: string;
    randomBloodSugar?: string;
  };
  assessment: Record<string, any>;
  interventions: string;
  responseToCare: string;
  medicalNecessity: string;
  visitNarrative: string;
  signedBy: string;
  signedDate: string;
  signedTime: string;
}

const esc = (v: any): string =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const has = (arr: any, term: string): boolean => {
  if (!arr) return false;
  const t = term.toLowerCase();
  if (Array.isArray(arr)) return arr.some((x) => String(x || '').toLowerCase().includes(t));
  if (typeof arr === 'object') {
    return Object.entries(arr).some(([k, v]) => v && k.toLowerCase().includes(t));
  }
  return String(arr).toLowerCase().includes(t);
};

const cb = (checked: boolean, label: string, detail?: string): string => `
  <div class="cb-row">
    <span class="cb">${checked ? '&#9745;' : '&#9744;'}</span>
    <span class="cb-lbl">${esc(label)}${detail ? `<span class="cb-det">${esc(detail)}</span>` : ''}</span>
  </div>
`;

const renderNoteSection = (rec: ClinicalPrintRecord, idx: number, total: number): string => {
  const a = rec.assessment || {};
  const v = rec.vitals || {};
  const neuro = a.neurological;
  const resp = a.respiratory;
  const cardio = a.cardiovascular;
  const gi = a.gastrointestinal;
  const gu = a.genitourinary;
  const ms = a.musculoskeletal;
  const integ = a.integumentary;
  const pain = a.pain || {};
  const endo = a.endocrine || {};
  const nut = a.nutrition;
  const labs = a.labs;
  const inf = a.infectionControl;
  const hb = a.homebound || {};
  const poc = a.planOfCareReview || {};
  const dc = a.dischargePlanning || {};
  const cc = a.careCoordination || {};
  const hm = a.healthManagement || {};

  const headerHtml = `
    <div class="hdr-box">
      <div class="hdr-top">
        <div class="hdr-org">${esc(rec.organizationName.toUpperCase())}</div>
        <div class="hdr-task">${esc(rec.taskTitle.toUpperCase())}</div>
      </div>
      <div class="hdr-body">
        <div class="hdr-grid">
          <div class="col-span-2"><strong class="pat-name">${esc(rec.patientName)}</strong></div>
          <div><strong>DOB:</strong> ${esc(rec.dob || '—')}</div>
          <div><strong>MRN:</strong> ${esc(rec.mrn || '—')}</div>

          <div><strong>Visit Date:</strong> ${esc(rec.visitDate || '—')}</div>
          <div><strong>Physician Last Visit:</strong> ${esc(rec.physicianLastVisit || '')}</div>
          <div><strong>Visit Start Time:</strong> ${esc(rec.visitStartTime || '')}</div>
          <div><strong>Visit End Time:</strong> ${esc(rec.visitEndTime || '')}</div>

          <div><strong>Surcharge:</strong> ${esc(rec.surcharge || '')}</div>
          <div><strong>Mileage:</strong> ${esc(rec.mileage || '')}</div>
          <div><strong>Travel Start Time:</strong> ${esc(rec.travelStartTime || '')}</div>
          <div><strong>Travel End Time:</strong> ${esc(rec.travelEndTime || '')}</div>

          <div class="col-span-2"><strong>Primary Dx:</strong> ${esc(rec.primaryDx || '—')}</div>
          <div class="col-span-2"><strong>Secondary Dx:</strong> ${esc(rec.secondaryDx || '—')}</div>
        </div>
      </div>
    </div>
  `;

  const footerHtml = `
    <div class="ftr-box">
      <div class="ftr-sig">
        <div><strong>Signature:</strong> Electronically Signed by: ${esc(rec.signedBy || '—')}</div>
        <div><strong>Date:</strong> ${esc(rec.signedDate || '—')}</div>
        <div><strong>Time:</strong> ${esc(rec.signedTime || '—')}</div>
      </div>
      <div class="ftr-meta">
        <span>CAREORBIT</span>
        <span>Record ${idx + 1} of ${total}</span>
      </div>
    </div>
  `;

  return `
    <div class="record-sheet">
      ${headerHtml}

      <!-- Vital Signs -->
      <div class="sec-bar">Vital Signs</div>
      <div class="vitals-grid">
        <div><strong>Temperature:</strong> ${esc(v.temperature || '—')}</div>
        <div><strong>Temperature Route:</strong> ${esc(v.temperatureRoute || '—')}</div>
        <div><strong>O2 Saturation:</strong> ${esc(v.o2Saturation || '—')}</div>
        <div><strong>O2 Saturation Method:</strong> ${esc(v.o2Method || '—')}</div>
        <div><strong>Pulse Rate:</strong> ${esc(v.pulseRate || '—')}</div>
        <div><strong>Location:</strong> ${esc(v.pulseLocation || '—')}</div>
        <div><strong>BP Sitting Left:</strong> ${esc(v.bpSittingLeft || '—')}</div>
        <div><strong>Respirations:</strong> ${esc(v.respirations || '—')}</div>
        <div><strong>Random Blood Sugar:</strong> ${esc(v.randomBloodSugar || '—')}</div>
      </div>

      <!-- Row 1: Neuro / Resp / Cardio / GI -->
      <div class="four-col">
        <div class="cell">
          <div class="col-hdr">Neurological</div>
          <div class="sub-hdr">Oriented To</div>
          ${cb(has(neuro, 'person'), 'Person')}
          ${cb(has(neuro, 'place'), 'Place')}
          ${cb(has(neuro, 'time'), 'Time')}
          ${cb(has(neuro, 'no problem'), 'No problems identified')}
          ${cb(has(neuro, 'abnormal behavior'), 'Abnormal behavior', a.neuroBehaviorDetail)}
          ${cb(has(neuro, 'pupil') || has(neuro, 'vision'), 'Abnormal pupils/vision', a.neuroVisionDetail)}
          ${cb(has(neuro, 'aphasia'), 'Aphasia')}
          ${cb(has(neuro, 'dizziness'), 'Dizziness')}
          ${cb(has(neuro, 'forgetful'), 'Forgetful')}
          ${cb(has(neuro, 'loss of sensation'), 'Loss of sensation')}
          ${cb(has(neuro, 'headache'), 'Headache')}
          ${cb(has(neuro, 'hearing'), 'Hearing-impaired')}
          ${cb(has(neuro, 'lethargic'), 'Lethargic')}
          ${cb(has(neuro, 'neuromuscular') || has(neuro, 'weakness'), 'Neuromuscular weakness/loss', a.neuroWeaknessDetail)}
          ${cb(has(neuro, 'rigidity'), 'Rigidity')}
          ${cb(has(neuro, 'seizure'), 'Seizure precautions')}
          ${cb(has(neuro, 'slurred'), 'Slurred speech')}
          ${cb(has(neuro, 'spasticity'), 'Spasticity')}
          ${cb(has(neuro, 'tremor'), 'Tremors', a.neuroTremorDetail)}
          <div class="sub-hdr">Comment</div>
          <div class="comment-txt">${esc(a.neuroComment || '—')}</div>
        </div>

        <div class="cell">
          <div class="col-hdr">Respiratory</div>
          ${cb(has(resp, 'no problem'), 'No problems identified')}
          ${cb(has(resp, 'abnormal breath'), 'Abnormal breath sounds')}
          ${cb(has(resp, 'accessory'), 'Accessory muscles used')}
          ${cb(has(resp, 'nonproductive'), 'Cough, nonproductive')}
          ${cb(has(resp, 'productive') && !has(resp, 'nonproductive'), 'Cough, productive')}
          ${cb(has(resp, 'cpap') || has(resp, 'bipap'), 'CPAP/BIPAP')}
          ${cb(has(resp, 'dyspnea'), 'Dyspnea', a.respDyspneaDetail)}
          ${cb(has(resp, 'nebulizer'), 'Nebulizer')}
          ${cb(has(resp, 'orthopnea'), 'Orthopnea')}
          ${cb(has(resp, 'intermittent'), 'Oxygen use, intermittent')}
          ${cb(has(resp, 'continuous'), 'Oxygen use, continuous')}
          ${cb(has(resp, 'o2 precautions'), 'O2 precautions not demonstrated')}
          ${cb(has(resp, 'paroxysmal') || has(resp, 'pnd'), 'Paroxysmal nocturnal dyspnea (PND)')}
          ${cb(has(resp, 'tachypnea'), 'Tachypnea')}
          ${cb(has(resp, 'tracheostomy'), 'Tracheostomy')}
        </div>

        <div class="cell">
          <div class="col-hdr">Cardiovascular</div>
          ${cb(has(cardio, 'no problem'), 'No problems identified')}
          ${cb(has(cardio, 'heart rhythm'), 'Abnormal heart rhythm')}
          ${cb(has(cardio, 'heart sounds'), 'Abnormal heart sounds')}
          ${cb(has(cardio, 'appearance'), 'Abnormal lower extremity appearance')}
          ${cb(has(cardio, 'sensation'), 'Abnormal lower extremity sensation')}
          ${cb(has(cardio, 'pulses'), 'Abnormal pulses')}
          ${cb(has(cardio, 'activity intolerance'), 'Activity intolerance')}
          ${cb(has(cardio, 'capillary'), 'Capillary refill > 3 sec')}
          ${cb(has(cardio, 'chest pain'), 'Chest pain')}
          ${cb(has(cardio, 'distended neck'), 'Distended neck veins')}
          ${cb(has(cardio, 'dizziness'), 'Dizziness/lightheadedness')}
          ${cb(has(cardio, 'non-pitting'), 'Edema, non-pitting')}
          ${cb(has(cardio, 'edema, pitting'), 'Edema, pitting')}
          ${cb(has(cardio, 'fatigue'), 'Fatigue/weakness')}
          ${cb(has(cardio, 'orthopnea'), 'Orthopnea')}
          ${cb(has(cardio, 'orthostatic'), 'Orthostatic hypotension')}
          ${cb(has(cardio, 'palpitations'), 'Palpitations')}
          ${cb(has(cardio, 'pnd'), 'Paroxysmal Nocturnal Dyspnea (PND)')}
        </div>

        <div class="cell">
          <div class="col-hdr">Gastrointestinal</div>
          <div class="sub-hdr">Last BM: <span class="norm">${esc(a.lastBM || '—')}</span></div>
          ${cb(has(gi, 'no problem'), 'No problems identified')}
          ${cb(has(gi, 'bowel sounds'), 'Abnormal bowel sounds:')}
          ${cb(has(gi, 'stool'), 'Abnormal stool:')}
          ${cb(has(gi, 'ascites'), 'Ascites')}
          ${cb(has(gi, 'incontinence'), 'Bowel incontinence')}
          ${cb(has(gi, 'distended'), 'Distended')}
          ${cb(has(gi, 'hard'), 'Hard')}
          ${cb(has(gi, 'heartburn') || has(gi, 'reflux'), 'Heartburn/reflux')}
          ${cb(has(gi, 'hemorrhoids'), 'Hemorrhoids')}
          ${cb(has(gi, 'abuse'), 'Laxative/enema abuse')}
          ${cb(has(gi, 'laxative/enema use'), 'Laxative/enema use')}
          ${cb(has(gi, 'nausea'), 'Nausea')}
          ${cb(has(gi, 'ostomy'), 'Ostomy')}
          ${cb(has(gi, 'pain'), 'Pain')}
          ${cb(has(gi, 'rectal'), 'Rectal bleeding')}
          ${cb(has(gi, 'tenderness'), 'Tenderness')}
          ${cb(has(gi, 'vomiting'), 'Vomiting')}
        </div>
      </div>

      <!-- Row 2: GU / MS / Integ / Pain Profile -->
      <div class="four-col">
        <div class="cell">
          <div class="col-hdr">Genitourinary</div>
          ${cb(has(gu, 'no problem'), 'No problems identified')}
          ${cb(has(gu, 'distention'), 'Bladder distention')}
          ${cb(has(gu, 'control') || has(gu, 'incontinence'), 'Abnormal control', a.guControlDetail)}
          ${cb(has(gu, 'volume'), 'Abnormal volume')}
          ${cb(has(gu, 'discharge'), 'Discharge')}
          ${cb(has(gu, 'nocturia'), 'Nocturia')}
          ${cb(has(gu, 'urine appearance'), 'Abnormal urine appearance')}
          ${cb(has(gu, 'dialysis'), 'Dialysis')}
          ${cb(has(gu, 'suprapubic'), 'Suprapubic catheter')}
          ${cb(has(gu, 'urostomy'), 'Urostomy')}
          ${cb(has(gu, 'foley'), 'Indwelling/foley catheter')}
          ${cb(has(gu, 'intermittent'), 'Intermittent catheterization')}
          ${cb(has(gu, 'uti'), 'UTI signs/symptoms')}
        </div>

        <div class="cell">
          <div class="col-hdr">Musculoskeletal</div>
          ${cb(has(ms, 'no problem'), 'No problems identified')}
          ${cb(has(ms, 'amputation'), 'Amputation')}
          ${cb(has(ms, 'hip replacement'), 'Aftercare, hip replacement')}
          ${cb(has(ms, 'knee replacement'), 'Aftercare, knee replacement')}
          ${cb(has(ms, 'atrophy'), 'Atrophy')}
          ${cb(has(ms, 'contracture'), 'Contracture')}
          ${cb(has(ms, 'fracture'), 'Fracture')}
          ${cb(has(ms, 'fall'), 'High risk for falls')}
          ${cb(has(ms, 'joint pain'), 'Joint pain')}
          ${cb(has(ms, 'stiffness'), 'Joint stiffness')}
          ${cb(has(ms, 'rom'), 'Limited ROM')}
          ${cb(has(ms, 'muscle weakness'), 'Muscle weakness')}
          ${cb(has(ms, 'balance'), 'Poor balance')}
          ${cb(has(ms, 'shuffling'), 'Shuffling gait')}
          ${cb(has(ms, 'unsteady'), 'Unsteady gait')}
          ${cb(has(ms, 'grip'), 'Weak hand grip strength')}
          ${cb(has(ms, 'full'), 'Weight-bearing restriction (full)')}
          ${cb(has(ms, 'partial'), 'Weight-bearing restriction (partial)')}
          ${cb(has(ms, 'autoimmune'), 'Autoimmune diseases affecting function')}
        </div>

        <div class="cell">
          <div class="col-hdr">Integumentary</div>
          ${cb(has(integ, 'no problem'), 'No problems identified')}
          ${cb(has(integ, 'bruising'), 'Bruising')}
          ${cb(has(integ, 'cool'), 'Cool')}
          ${cb(has(integ, 'cyanotic'), 'Cyanotic')}
          ${cb(has(integ, 'dry'), 'Dry')}
          ${cb(has(integ, 'clammy'), 'Clammy')}
          ${cb(has(integ, 'diaphoretic'), 'Diaphoretic')}
          ${cb(has(integ, 'flushed'), 'Flushed')}
          ${cb(has(integ, 'incision'), 'Incision')}
          ${cb(has(integ, 'jaundice'), 'Jaundice')}
          ${cb(has(integ, 'pallor'), 'Pallor')}
          ${cb(has(integ, 'turgor'), 'Poor turgor')}
          ${cb(has(integ, 'pruritus'), 'Pruritus')}
          ${cb(has(integ, 'rash'), 'Rash')}
          ${cb(has(integ, 'lesion'), 'Skin lesion requiring intervention')}
          ${cb(has(integ, 'wound'), 'Wounds')}
          ${cb(has(integ, 'iv access'), 'IV access')}
        </div>

        <div class="cell">
          <div class="col-hdr">Pain Profile</div>
          <div class="kv"><strong>Has the patient had any pain this week?</strong> ${esc(pain.hasPain || '—')}</div>
          <div class="kv"><strong>Primary Site:</strong> ${esc(pain.primarySite || '—')}</div>
          <div class="kv"><strong>Interferes with Activity:</strong> ${esc(pain.interferes || '—')}</div>
          <div class="kv"><strong>Current Pain Intensity:</strong> ${esc(pain.currentIntensity || '—')}</div>
          <div class="kv"><strong>Past Week Best/Least:</strong> ${esc(pain.bestIntensity || '—')}</div>
          <div class="kv"><strong>Past Week Worst/Most:</strong> ${esc(pain.worstIntensity || '—')}</div>
          <div class="kv"><strong>Description:</strong> ${esc(pain.description || '—')}</div>
          <div class="sub-hdr">Nonverbal Pain Cues:</div>
          ${cb(!pain.nonverbalCues || pain.nonverbalCues === 'N/A', 'N/A')}
          <div class="kv"><strong>Relieved/Mitigated By:</strong> ${esc(pain.relievedBy || '—')}</div>
          <div class="kv"><strong>Management Effectiveness:</strong> ${esc(pain.effectiveness || '—')}</div>
          <div class="sub-hdr">Potential Aberrant Behavior Noted:</div>
          ${cb(!pain.aberrantBehavior || pain.aberrantBehavior === 'N/A', 'N/A')}
          <div class="kv"><strong>Frequency Interfering w/ Activity:</strong> ${esc(pain.frequency || '—')}</div>
        </div>
      </div>

      <!-- Row 3: Endocrine / Nutrition / Labs / Infection Control -->
      <div class="four-col">
        <div class="cell">
          <div class="col-hdr">Endocrine/Hematologic</div>
          ${cb(has(endo.items, 'no problem'), 'No problems identified')}
          ${cb(has(endo.items, 'anemia'), 'Anemia')}
          ${cb(has(endo.items, 'anticoagulant'), 'Anticoagulant use')}
          ${cb(has(endo.items, 'cancer'), 'Cancer:')}
          ${cb(has(endo.items, 'hypothyroid'), 'Hypothyroidism')}
          ${cb(has(endo.items, 'hyperthyroid'), 'Hyperthyroidism')}
          ${cb(Boolean(endo.diabetes || has(endo.items, 'diabetes')), 'Diabetes:')}
          <div class="kv indent"><strong>Blood Sugars Performed By:</strong> ${esc(endo.bsPerformedBy || '—')}</div>
          <div class="kv indent"><strong>Fasting Range:</strong> ${esc(endo.fastingFrom || '—')} to ${esc(endo.fastingTo || '—')}</div>
          <div class="kv indent"><strong>Random Range:</strong> ${esc(endo.randomFrom || '—')} to ${esc(endo.randomTo || '—')}</div>
          <div class="indent">
            ${cb(Boolean(endo.diabeticManagement), 'Diabetic Management:')}
            <div class="indent">
              ${cb(has(endo.management, 'diet'), 'Diet/Exercise')}
              ${cb(has(endo.management, 'oral'), 'Oral hypoglycemic')}
              ${cb(has(endo.management, 'insulin'), 'Insulin:', endo.insulinBy ? `Administered By: ${endo.insulinBy}` : undefined)}
            </div>
          </div>
        </div>

        <div class="cell">
          <div class="col-hdr">Nutrition</div>
          ${cb(has(nut, 'no problem'), 'No problems identified')}
          ${cb(has(nut, 'chewing'), 'Difficulty chewing')}
          ${cb(has(nut, 'dysphagia'), 'Dysphagia')}
          ${cb(has(nut, 'dentures'), 'Ill-fitting dentures')}
          ${cb(has(nut, 'anorexia'), 'Anorexia')}
          ${cb(has(nut, 'fair appetite'), 'Fair appetite')}
          ${cb(has(nut, 'poor appetite'), 'Poor appetite')}
          ${cb(has(nut, 'hydration'), 'Poor hydration')}
          ${cb(has(nut, 'sore throat'), 'Sore throat')}
          ${cb(has(nut, 'tube feeding'), 'Tube feeding present')}
          ${cb(has(nut, 'tpn'), 'TPN or lipids')}
          ${cb(has(nut, 'weight loss'), 'Weight loss')}
          ${cb(has(nut, 'weight gain'), 'Weight gain')}
          <div class="sub-hdr">Comment</div>
          <div class="comment-txt">${esc(a.nutritionComment || '—')}</div>
        </div>

        <div class="cell">
          <div class="col-hdr">Labs</div>
          ${cb(!labs || has(labs, 'n/a'), 'N/A')}
          ${cb(has(labs, 'blood test'), 'Blood test obtained:')}
          ${cb(has(labs, 'urine'), 'Urine specimen obtained:')}
          ${cb(has(labs, 'wound culture'), 'Wound culture obtained')}
          ${cb(has(labs, 'other'), 'Other:')}
        </div>

        <div class="cell">
          <div class="col-hdr">Infection Control</div>
          ${cb(has(inf, 'universal'), 'Universal precautions observed')}
          ${cb(has(inf, 'sharps'), 'Sharps disposed per biohazard P&P')}
          ${cb(has(inf, 'soiled'), 'Soiled waste disposed per biohazard')}
          ${cb(has(inf, 'knowledge deficit'), 'Patient demonstrates knowledge deficits regarding infection control')}
          <div class="indent">
            ${cb(has(inf, 'hand washing'), 'Poor hand washing technique')}
            ${cb(has(inf, 'not following'), 'Not following infection control protocols')}
            ${cb(has(inf, 'instructed further'), 'Patient/CG instructed further regarding infection control')}
          </div>
          <div class="sub-hdr">Infection Control Surveillance</div>
          ${cb(has(inf, 'suspected'), 'New infection suspected:')}
          ${cb(has(inf, 'diagnosed'), 'New infection diagnosed:')}
        </div>
      </div>

      <!-- Row 4: Homebound / POC Review / Discharge / Care Coord -->
      <div class="four-col">
        <div class="cell">
          <div class="col-hdr">Homebound Status</div>
          <div class="sub-hdr">Mobility</div>
          ${cb(has(hb.mobility, 'ambulatory') && !has(hb.mobility, 'device'), 'Ambulatory')}
          ${cb(has(hb.mobility, 'device'), 'Ambulatory with device')}
          ${cb(has(hb.mobility, 'bedfast'), 'Bedfast (unable to sit in chair)')}
          ${cb(has(hb.mobility, 'chairfast'), 'Chairfast')}
          <div class="sub-hdr">Assistive Device</div>
          ${cb(has(hb.devices, 'cane'), 'Cane')}
          ${cb(has(hb.devices, 'crutches'), 'Crutches')}
          ${cb(has(hb.devices, 'human'), 'Human assistance')}
          ${cb(has(hb.devices, 'transport'), 'Special transportation')}
          ${cb(has(hb.devices, 'walker'), 'Walker')}
          ${cb(has(hb.devices, 'wheelchair'), 'Wheelchair')}
          <div class="sub-hdr">Homebound Narrative</div>
          <div class="comment-txt">${esc(hb.narrative || '—')}</div>
        </div>

        <div class="cell">
          <div class="col-hdr">Plan of Care Review</div>
          <div class="kv"><strong>Plan Of Care Reviewed with Patient</strong></div>
          <div class="sub-hdr">Patient Response</div>
          ${cb(has(poc.patientResponse, 'willing/able'), 'Patient willing/able to participate')}
          ${cb(has(poc.patientResponse, 'willing/unable'), 'Patient willing/unable to participate')}
          ${cb(has(poc.patientResponse, 'unwilling'), 'Patient unwilling to participate')}
          ${cb(has(poc.patientResponse, 'barriers'), 'Patient with barriers impeding full participation')}
          <div class="sub-hdr">Caregiver Involvement</div>
          ${cb(has(poc.caregiver, 'n/a'), 'N/A (no caregiver)')}
          ${cb(has(poc.caregiver, 'willing/able'), 'CG willing/able to participate')}
          ${cb(has(poc.caregiver, 'willing/unable'), 'CG willing/unable to participate')}
          ${cb(has(poc.caregiver, 'unwilling'), 'CG unwilling to participate')}
          ${cb(has(poc.caregiver, 'barriers'), 'CG with barriers impeding full participation')}
          <div class="kv"><strong>Caregiver Availability:</strong> ${esc(poc.caregiverAvailability || '—')}</div>
          <div class="kv"><strong>New/Changed Orders to POC Required:</strong> ${esc(poc.newOrders || 'No')}</div>
          <div class="sub-hdr">Comment</div>
          <div class="comment-txt">${esc(poc.comment || '—')}</div>
        </div>

        <div class="cell">
          <div class="col-hdr">Discharge Planning</div>
          ${cb(has(dc.items, 'n/a'), 'N/A')}
          ${cb(has(dc.items, 'discussed'), 'Discharge planning discussed')}
          <div class="indent">${cb(has(dc.items, 'patient'), 'Patient')}</div>
          ${cb(has(dc.items, 'notices'), "Patient received discharge notices per organization's policies and procedures")}
          ${cb(has(dc.items, 'legal'), 'Legal representative received discharge notices')}
          ${cb(has(dc.items, 'beneficiary'), 'Patient received beneficiary notice')}
          <div class="sub-hdr">Comment</div>
          <div class="comment-txt">${esc(dc.comment || '—')}</div>
        </div>

        <div class="cell">
          <div class="col-hdr">Care Coordination</div>
          ${cb(!cc.name && !cc.regarding, 'N/A')}
          <div class="kv"><strong>Care Coordinated:</strong> ${esc(cc.coordinated || '—')}</div>
          <div class="kv"><strong>Name/Title:</strong> ${esc(cc.name || '—')}</div>
          <div class="kv"><strong>Regarding:</strong> ${esc(cc.regarding || '—')}</div>
        </div>
      </div>

      <!-- Health Management -->
      <div class="sec-bar">Health Management</div>
      <div class="full-box">
        <div class="hm-grid">
          ${cb(has(hm.items, 'reconciled'), 'Medications reconciled')}
          ${cb(has(hm.items, 'new/changed'), 'New/changed medications in the home')}
          ${cb(has(hm.items, 'issues'), 'Medication issues identified')}
          ${cb(has(hm.items, 'pill box'), 'Pill box prefilled')}
          ${cb(has(hm.items, 'insulin syringes'), 'Insulin syringes prefilled')}
          ${cb(has(hm.items, 'home environment'), 'Home environment altered', hm.homeEnvDetail)}
          ${cb(has(hm.items, 'suspected abuse'), 'Suspected abuse')}
          ${cb(has(hm.items, 'barriers'), 'Barriers to health status', hm.barriersDetail)}
          ${cb(has(hm.items, 'heart failure'), 'Exhibiting signs/symptoms of heart failure')}
          ${cb(has(hm.items, 'co-morbidity'), 'Exhibiting signs/symptoms of other co-morbidity')}
        </div>
      </div>

      <!-- Narrative Blocks -->
      <div class="sec-bar">Interventions</div>
      <div class="full-box narrative">${esc(rec.interventions || '—')}</div>

      <div class="sec-bar">Response to Care/Progress Toward Goals/Plan for Next Visit</div>
      <div class="full-box narrative">${esc(rec.responseToCare || '—')}</div>

      <div class="sec-bar">Medical Necessity for Care</div>
      <div class="full-box narrative">${esc(rec.medicalNecessity || '—')}</div>

      <div class="sec-bar">Visit Narrative</div>
      <div class="full-box narrative">${esc(rec.visitNarrative || '—')}</div>

      ${footerHtml}
    </div>
  `;
};

export const openClinicalPrintWindow = (records: ClinicalPrintRecord[]): void => {
  if (!records || records.length === 0) return;
  const win = window.open('', '_blank', 'width=1024,height=800');
  if (!win) {
    window.print();
    return;
  }

  const body = records.map((r, i) => renderNoteSection(r, i, records.length)).join('\n');
  const title = records.length === 1 ? `${records[0].taskTitle} - ${records[0].patientName}` : 'Print Queue Clinical Notes';

  win.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${esc(title)}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 14px; font-family: Arial, Helvetica, sans-serif; color: #111; font-size: 9px; line-height: 1.28; background: #fff; }
    .record-sheet { page-break-after: always; border: 1px solid #222; margin-bottom: 18px; }
    .record-sheet:last-child { page-break-after: auto; margin-bottom: 0; }
    .hdr-box { border-bottom: 1px solid #222; }
    .hdr-top { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #222; padding: 4px 8px; background: #f3f4f6; font-weight: bold; font-size: 10px; }
    .hdr-body { padding: 5px 8px; }
    .hdr-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2px 10px; font-size: 9px; }
    .col-span-2 { grid-column: span 2; }
    .pat-name { font-size: 11px; }
    .sec-bar { background: #e5e7eb; border-top: 1px solid #222; border-bottom: 1px solid #222; padding: 2px 6px; font-weight: bold; font-size: 9.5px; }
    .vitals-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3px 10px; padding: 5px 8px; font-size: 9px; }
    .four-col { display: grid; grid-template-columns: repeat(4, 1fr); border-top: 1px solid #222; }
    .cell { border-right: 1px solid #222; padding: 4px 5px; font-size: 8.2px; }
    .cell:last-child { border-right: 0; }
    .col-hdr { font-weight: bold; font-size: 9px; border-bottom: 1px solid #555; margin-bottom: 3px; padding-bottom: 1px; }
    .sub-hdr { font-weight: bold; margin-top: 3px; font-size: 8.2px; }
    .norm { font-weight: normal; }
    .cb-row { display: flex; align-items: flex-start; gap: 3px; margin: 1px 0; }
    .cb { font-size: 9.5px; line-height: 1; }
    .cb-lbl { flex: 1; }
    .cb-det { display: block; color: #333; font-style: italic; font-size: 7.8px; padding-left: 2px; }
    .kv { margin: 2px 0; }
    .indent { padding-left: 10px; }
    .comment-txt { white-space: pre-wrap; min-height: 14px; color: #222; }
    .full-box { padding: 5px 8px; font-size: 8.6px; }
    .hm-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 2px 12px; }
    .narrative { white-space: pre-wrap; min-height: 22px; }
    .ftr-box { border-top: 1px solid #222; padding: 4px 8px; background: #f9fafb; }
    .ftr-sig { display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 8px; font-size: 8.6px; border-bottom: 1px solid #ccc; padding-bottom: 3px; margin-bottom: 3px; }
    .ftr-meta { display: flex; justify-content: space-between; font-weight: bold; font-size: 8px; color: #374151; }
    @media print {
      body { padding: 0; }
      .record-sheet { border: 1px solid #000; }
      @page { size: letter portrait; margin: 0.35in; }
    }
  </style>
</head>
<body>
  ${body}
  <script>
    window.onload = function() { setTimeout(function() { window.print(); }, 250); };
  </script>
</body>
</html>`);
  win.document.close();
};
