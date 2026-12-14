// NCEP ATP III, Appendix B, Tables B1–B2. Outcome is hard CHD, not all CVD.
// https://www.nhlbi.nih.gov/files/docs/guidelines/atp3xsum.pdf
export type Level = 0 | 1 | 2;
type MaybeNumber = number | null | undefined;
const inRange = (value: MaybeNumber, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;

// 年齡點數 (index: 0=20-34, 1=35-39, 2=40-44, 3=45-49, 4=50-54, 5=55-59, 6=60-64, 7=65-69, 8=70-74, 9=75-79)
const MEN_AGE_PTS   = [-9, -4, 0, 3, 6, 8, 10, 11, 12, 13];
const WOMEN_AGE_PTS = [-7, -3, 0, 3, 6, 8, 10, 12, 14, 16];

// 總膽固醇點數 [tcAgeGroup 0-4][tcBracket 0-4]
// tcAgeGroup: 0=20-39, 1=40-49, 2=50-59, 3=60-69, 4=70-79
// tcBracket:  0=<160, 1=160-199, 2=200-239, 3=240-279, 4=≥280
const MEN_TC_PTS = [
  [0, 4, 7, 9, 11],
  [0, 3, 5, 6,  8],
  [0, 2, 3, 4,  5],
  [0, 1, 1, 2,  3],
  [0, 0, 0, 1,  1],
];
const WOMEN_TC_PTS = [
  [0,  4,  8, 11, 13],
  [0,  3,  6,  8, 10],
  [0,  2,  4,  5,  7],
  [0,  1,  2,  3,  4],
  [0,  1,  1,  2,  2],
];

// 吸菸點數 [smokeAgeGroup 0-4]（非吸菸=0）
const MEN_SMOKE_PTS   = [8, 5, 3, 1, 1];
const WOMEN_SMOKE_PTS = [9, 7, 4, 2, 1];

// HDL 點數
function hdlPoints(hdl: number): number {
  if (hdl >= 60) return -1;
  if (hdl >= 50) return  0;
  if (hdl >= 40) return  1;
  return 2;
}

function getAgeBracket(age: number): number {
  if (age < 35) return 0; if (age < 40) return 1; if (age < 45) return 2;
  if (age < 50) return 3; if (age < 55) return 4; if (age < 60) return 5;
  if (age < 65) return 6; if (age < 70) return 7; if (age < 75) return 8;
  return 9;
}

function getTCAgeGroup(age: number): number {
  if (age < 40) return 0; if (age < 50) return 1; if (age < 60) return 2;
  if (age < 70) return 3; return 4;
}

function getTCBracket(tc: number): number {
  if (tc < 160) return 0; if (tc < 200) return 1; if (tc < 240) return 2;
  if (tc < 280) return 3; return 4;
}

export function sbpPoints(sbp: number, male: boolean, treated: boolean): number {
  const bin = sbp < 120 ? 0 : sbp < 130 ? 1 : sbp < 140 ? 2 : sbp < 160 ? 3 : 4;
  const table = male
    ? (treated ? [0, 1, 2, 2, 3] : [0, 0, 1, 1, 2])
    : (treated ? [0, 3, 4, 5, 6] : [0, 1, 2, 3, 4]);
  return table[bin];
}

// Taiwan OSHA, 異常工作負荷促發疾病預防指引第二版, Table 4.
export function cvScore(percent: MaybeNumber): Level | null {
  if (!inRange(percent, 0, 100)) return null;
  return percent < 10 ? 0 : percent <= 20 ? 1 : 2;
}

const MEN_RISK = [1,1,1,1,1,2,2,3,4,5,6,8,10,12,16,20,25]; // 0–16
const WOMEN_RISK = [1,1,1,1,2,2,3,4,5,6,8,11,14,17,22,27]; // 9–24

interface Profile {
  male: boolean;
  age: number;
  tc: number;
  hdl: number;
  sbp: number;
  treated: boolean;
  smoking: boolean;
  diabetes: boolean;
}

export function atpIII({male,age,tc,hdl,sbp,treated,smoking,diabetes}: Profile) {
  if (![male,treated,smoking,diabetes].every(v => typeof v === 'boolean')) return null;
  // ATP III lists diabetes separately as a CHD risk equivalent, not a points term.
  if (diabetes) return {kind:'review'} as const;
  if (!Number.isInteger(age) || !inRange(age,20,79) || !inRange(tc,100,500) ||
      !inRange(hdl,20,120) || !inRange(sbp,80,220)) return null;

  const group = getTCAgeGroup(age);
  const breakdown = {
    age: (male ? MEN_AGE_PTS : WOMEN_AGE_PTS)[getAgeBracket(age)],
    tc: (male ? MEN_TC_PTS : WOMEN_TC_PTS)[group][getTCBracket(tc)],
    hdl: hdlPoints(hdl),
    sbp: sbpPoints(sbp,male,treated),
    smoking: smoking ? (male ? MEN_SMOKE_PTS : WOMEN_SMOKE_PTS)[group] : 0,
  };
  const points = Object.values(breakdown).reduce((a,b) => a+b, 0);
  const table = male ? MEN_RISK : WOMEN_RISK;
  const index = points - (male ? 0 : 9);
  const display = index < 0 ? '< 1%' : index >= table.length ? '≥ 30%' : table[index] + '%';
  const level: Level = index < 0 ? 0 : index >= table.length ? 2 : cvScore(table[index])!;
  return {kind:'estimate', points, breakdown, display, level} as const;
}

// Only a coarse category crosses pages, in a fragment rather than a request query.
// A referral for review never carries a diagnosis or a candidate low percentage.
export function handoff(result: NonNullable<ReturnType<typeof atpIII>>): string {
  return result.kind === 'review' ? '#review' : '#rank=' + result.level;
}

export function parseHandoff(hash: string): Level | 'review' | null {
  if (hash === '#review') return 'review';
  if (hash === '#rank=0') return 0;
  if (hash === '#rank=1') return 1;
  if (hash === '#rank=2') return 2;
  return null;
}

// Table 2. A confirmed zero is meaningful, a missing field is not.
export function workload(personal: MaybeNumber, work: MaybeNumber, hours: MaybeNumber, types: MaybeNumber) {
  if (!inRange(personal,0,100) || !inRange(work,0,100) || !inRange(hours,0,300)
    || !inRange(types,0,6) || !Number.isInteger(types)) return null;
  const scores = [
    personal < 50 ? 0 : personal <= 70 ? 1 : 2,
    work < 45 ? 0 : work <= 60 ? 1 : 2,
    hours < 45 ? 0 : hours <= 80 ? 1 : 2,
    types <= 1 ? 0 : types <= 3 ? 1 : 2,
  ] as const;
  return {scores, level: Math.max(...scores) as Level};
}

// Rows = workload, columns = cardiovascular risk. Table 5 is distinct from Table 4.
const interviews = [
  ['none', 'none', 'suggest'],
  ['none', 'suggest', 'need'],
  ['suggest', 'need', 'need'],
] as const;

export function combineRisk(cv: Level, work: Level) {
  const total = cv + work;
  return {
    total,
    risk: total === 0 ? 'low' : total <= 2 ? 'medium' : 'high',
    interview: interviews[work][cv],
  } as const;
}
