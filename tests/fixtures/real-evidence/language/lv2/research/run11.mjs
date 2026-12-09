// PROTOTYPE (scratch only): proficiency representation and comparison.
// Same-scale: original ordered levels. Cross-scale: approximate intervals on a common ILR axis (0..5, plus = +0.5).
export const SCALES = {
  ILR: ['0', '0+', '1', '1+', '2', '2+', '3', '3+', '4', '4+', '5'],
  ILR_NAMED: ['NO_PROFICIENCY', 'ELEMENTARY', 'LIMITED_WORKING', 'PROFESSIONAL_WORKING', 'FULL_PROFESSIONAL', 'NATIVE_OR_BILINGUAL'],
  CEFR: ['PRE_A1', 'A1', 'A2', 'A2+', 'B1', 'B1+', 'B2', 'B2+', 'C1', 'C2'],
  ACTFL: ['NOVICE_LOW', 'NOVICE_MID', 'NOVICE_HIGH', 'INTERMEDIATE_LOW', 'INTERMEDIATE_MID', 'INTERMEDIATE_HIGH', 'ADVANCED_LOW', 'ADVANCED_MID', 'ADVANCED_HIGH', 'SUPERIOR', 'DISTINGUISHED'],
};
const ILR_POINT = Object.fromEntries(SCALES.ILR.map((l, i) => [l, [i / 2, i / 2]]));
export const AXIS = {
  ILR: ILR_POINT, // exact by definition
  ILR_NAMED: { NO_PROFICIENCY: [0, 0], ELEMENTARY: [1, 1], LIMITED_WORKING: [2, 2], PROFESSIONAL_WORKING: [3, 3], FULL_PROFESSIONAL: [4, 4], NATIVE_OR_BILINGUAL: [5, 5] }, // the ILR level names: exact
  // ACTFL/ILR correspondence as published by ACTFL (approximate; Superior spans ILR 3-4+)
  ACTFL: { NOVICE_LOW: [0, 0], NOVICE_MID: [0, 0], NOVICE_HIGH: [0.5, 0.5], INTERMEDIATE_LOW: [1, 1], INTERMEDIATE_MID: [1, 1], INTERMEDIATE_HIGH: [1.5, 1.5], ADVANCED_LOW: [2, 2], ADVANCED_MID: [2, 2], ADVANCED_HIGH: [2.5, 2.5], SUPERIOR: [3, 4.5], DISTINGUISHED: [4, 4.5] },
  // CEFR has no official ILR correspondence: deliberately wide intervals; C2 never reaches ILR 5 / native
  CEFR: { PRE_A1: [0, 0.5], A1: [0.5, 1], A2: [1, 1.5], 'A2+': [1, 1.5], B1: [1.5, 2], 'B1+': [1.5, 2.5], B2: [2, 3], 'B2+': [2.5, 3], C1: [3, 3.5], C2: [3.5, 4.5] },
};
// Employer wording (requirement side only). Distinct terms are never equated; unmapped terms stay unmapped.
export const TERMS = {
  basic: [0.5, 1], beginner: [0.5, 1], elementary: [0.5, 1.5], conversational: [1, 2], intermediate: [1.5, 2.5], 'working knowledge': [1.5, 2.5],
  'good command': [2, 3], 'good level': [2, 3], professional: [2.5, 3.5], 'business level': [2.5, 3.5], proficient: [2, 4], advanced: [2, 4],
  excellent: [3, 4.5], 'fluent:professional': [4, 4], 'near-native': [4.5, 5], 'native-level': [4.5, 5], bilingual: [5, 5],
  // 'fluent' without a professional context, 'strong', 'solid', 'good' alone: UNMAPPED
};
const GAP = 1.0; // cross-scale or approximate: UNMET only when the user's best case is a full ILR level below the requirement's lowest reading
export function compare(req, user) {
  // req: {native?:true} | {scale, level} | {term} | {unspecified:true}; user: {native:boolean, scale?, level?}
  if (!user) return 'UNMET';
  if (req.native) { if (user.native) return 'MET'; const u = AXIS[user.scale]?.[user.level]; return u && u[1] < 4 ? 'UNMET' : 'UNCERTAIN'; }
  if (user.native) return 'MET';
  if (req.unspecified || (req.term && !TERMS[req.term])) return 'UNCERTAIN';
  const family = (s) => (s === 'ILR_NAMED' ? 'ILR' : s);
  if (req.scale && user.scale && family(req.scale) === family(user.scale)) {
    const r = AXIS[req.scale][req.level][0], u = AXIS[user.scale][user.level][0];
    if (req.scale === user.scale) { const o = SCALES[req.scale]; return o.indexOf(user.level) >= o.indexOf(req.level) ? 'MET' : 'UNMET'; }
    return u >= r ? 'MET' : 'UNMET';
  }
  const [rl, rh] = req.term ? TERMS[req.term] : AXIS[req.scale][req.level];
  const [ul, uh] = AXIS[user.scale][user.level];
  if (ul >= rh) return 'MET';
  if (rl - uh >= GAP) return 'UNMET';
  return 'UNCERTAIN';
}
export function compareModal(req, user) { // modality: WRITTEN/SPOKEN use the specific level when given; BOTH requires both
  const pick = (m) => (user?.[m.toLowerCase()] ? { native: user.native, ...user[m.toLowerCase()] } : user);
  if (req.modality === 'BOTH') { const a = compare(req, pick('WRITTEN')), b = compare(req, pick('SPOKEN')); return a === 'UNMET' || b === 'UNMET' ? 'UNMET' : a === 'MET' && b === 'MET' ? 'MET' : 'UNCERTAIN'; }
  return compare(req, req.modality && req.modality !== 'ANY' ? pick(req.modality) : user);
}
if (process.argv[1].endsWith('run11.mjs')) {
  const C = (scale, level) => ({ native: false, scale, level });
  const T = [
    ['same-scale equal B2/B2', { scale: 'CEFR', level: 'B2' }, C('CEFR', 'B2'), 'MET'],
    ['same-scale higher C1/B2', { scale: 'CEFR', level: 'B2' }, C('CEFR', 'C1'), 'MET'],
    ['same-scale lower B1/B2', { scale: 'CEFR', level: 'B2' }, C('CEFR', 'B1'), 'UNMET'],
    ['same-scale plus level B2+/B2', { scale: 'CEFR', level: 'B2' }, C('CEFR', 'B2+'), 'MET'],
    ['ILR sublevel 2+/3', { scale: 'ILR', level: '3' }, C('ILR', '2+'), 'UNMET'],
    ['ILR 0+ represented', { scale: 'ILR', level: '0+' }, C('ILR', '0'), 'UNMET'],
    ['ILR named = ILR (exact) PROFESSIONAL_WORKING/3', { scale: 'ILR', level: '3' }, C('ILR_NAMED', 'PROFESSIONAL_WORKING'), 'MET'],
    ['ACTFL same-scale AH/AM', { scale: 'ACTFL', level: 'ADVANCED_MID' }, C('ACTFL', 'ADVANCED_HIGH'), 'MET'],
    ['cross C1 vs ILR 3 (C1 low = 3)', { scale: 'ILR', level: '3' }, C('CEFR', 'C1'), 'MET'],
    ['cross B2 vs ILR 3: uncertain, not rejected', { scale: 'ILR', level: '3' }, C('CEFR', 'B2'), 'UNCERTAIN'],
    ['cross A2 vs ILR 3: decisively below', { scale: 'ILR', level: '3' }, C('CEFR', 'A2'), 'UNMET'],
    ['cross B2 vs ACTFL Superior', { scale: 'ACTFL', level: 'SUPERIOR' }, C('CEFR', 'B2'), 'UNCERTAIN'],
    ['cross ACTFL Advanced Low vs CEFR C1', { scale: 'CEFR', level: 'C1' }, C('ACTFL', 'ADVANCED_LOW'), 'UNMET'],
    ['native required, user C2 (not native)', { native: true }, C('CEFR', 'C2'), 'UNCERTAIN'],
    ['native required, user B2', { native: true }, C('CEFR', 'B2'), 'UNMET'],
    ['native required, user native', { native: true }, { native: true }, 'MET'],
    ['ILR 5 required, user C2 (C2 never establishes ILR 5)', { scale: 'ILR', level: '5' }, C('CEFR', 'C2'), 'UNCERTAIN'],
    ['fluent (professional) vs C1', { term: 'fluent:professional' }, C('CEFR', 'C1'), 'UNCERTAIN'],
    ['fluent (professional) vs B2', { term: 'fluent:professional' }, C('CEFR', 'B2'), 'UNMET'],
    ['fluent (no context) vs C2: unmapped', { term: 'fluent' }, C('CEFR', 'C2'), 'UNCERTAIN'],
    ['excellent vs C1 (not equated with fluent)', { term: 'excellent' }, C('CEFR', 'C1'), 'UNCERTAIN'],
    ['advanced vs C1', { term: 'advanced' }, C('CEFR', 'C1'), 'UNCERTAIN'],
    ['advanced vs ILR 4', { term: 'advanced' }, C('ILR', '4'), 'MET'],
    ['excellent vs ILR 4+ (4.5)', { term: 'excellent' }, C('ILR', '4+'), 'MET'],
    ['strong (unmapped) vs ILR 4', { term: 'strong' }, C('ILR', '4'), 'UNCERTAIN'],
    ['unspecified level, user native', { unspecified: true }, { native: true }, 'MET'],
    ['unspecified level, user C1', { unspecified: true }, C('CEFR', 'C1'), 'UNCERTAIN'],
    ['language absent from profile', { scale: 'CEFR', level: 'A2' }, null, 'UNMET'],
  ];
  let pass = 0; for (const [n, r, u, e] of T) { const g = compare(r, u); if (g === e) pass++; console.log(g === e ? 'ok  ' : 'FAIL', n.padEnd(52), g); }
  const M = [
    ['written B2 req; user C1 general, written B1', { scale: 'CEFR', level: 'B2', modality: 'WRITTEN' }, { native: false, scale: 'CEFR', level: 'C1', written: { scale: 'CEFR', level: 'B1' } }, 'UNMET'],
    ['spoken B2 req; same user (spoken falls back to C1)', { scale: 'CEFR', level: 'B2', modality: 'SPOKEN' }, { native: false, scale: 'CEFR', level: 'C1', written: { scale: 'CEFR', level: 'B1' } }, 'MET'],
    ['both B2 req; same user', { scale: 'CEFR', level: 'B2', modality: 'BOTH' }, { native: false, scale: 'CEFR', level: 'C1', written: { scale: 'CEFR', level: 'B1' } }, 'UNMET'],
  ];
  for (const [n, r, u, e] of M) { const g = compareModal(r, u); if (g === e) pass++; console.log(g === e ? 'ok  ' : 'FAIL', n.padEnd(52), g); }
  console.log(`${pass}/${T.length + M.length} expected outcomes`);
}
