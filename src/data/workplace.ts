// 《勞工健康保護規則》2026-07-01 生效之第 3、4、13 條與附表四。
// Cases governed by other tables are deliberately not priced or extrapolated.
export type Workplace = {
  workers: number;
  exposed: number | null;
  group: '1' | '2' | '3' | 'unknown';
  site: 'single' | 'other';
};
export const reference = {
  law: 'https://law.moj.gov.tw/LawClass/LawAll.aspx?PCode=N0060022',
  table: 'https://law.moj.gov.tw/LawClass/LawGetFile.ashx?FileId=0000420149&lan=C',
  group: 'https://law.moj.gov.tw/LawClass/LawSingle.aspx?flno=2&pcode=N0060027',
  free: 'https://www.osha.gov.tw/48110/48207/48235/48245/158430/post',
  count: 'https://www.osha.gov.tw/48110/48461/48463/48475/48479/133065/?cprint=pt',
  services: 'https://www.osha.gov.tw/48110/48207/48235/48245/158427/post',
  institution: 'https://www.osha.gov.tw/48110/48461/48463/48475/48479/133061/post',
  subsidy: 'https://www.osha.gov.tw/48110/48207/48235/48245/190583/',
};
export const schedule = [
  {group:'1', label:'第一類', small:[3,4], large:[2,6]},
  {group:'2', label:'第二類', small:[4,3], large:[3,4]},
  {group:'3', label:'第三類', small:[6,2], large:[4,3]},
] as const; // physician interval (months), nursing visits per month

// Same inputs for the public examples and their interactive results.
export const visitExamples = [
  {workers:50, exposed:0, group:'unknown', site:'single', context:'新設公司', hasNurse:false},
  {workers:65, exposed:8, group:'unknown', site:'single', context:'新廠', hasNurse:false},
  {workers:65, exposed:0, group:'unknown', site:'single', context:'新廠', hasNurse:false},
  {workers:100, exposed:0, group:'2', site:'single', context:'擴編至百人', hasNurse:false},
  {workers:150, exposed:0, group:'3', site:'single', context:'已有職護', hasNurse:true},
] as const;
export function exampleTitle(example:typeof visitExamples[number]) {
  const category = schedule.find(row=>row.group===example.group);
  return example.workers+' 人 · '+example.context+(category ? ' · '+category.label+'事業' : '');
}
export function exposureLabel(exposed:number) {
  return exposed ? exposed+' 人從事特別危害健康作業' : '無特別危害健康作業';
}

type Result = {kind: 'review' | 'support' | 'invalid'; title: string; note: string}
  | {kind: 'schedule'; title: string; note: string; doctor: number; nurse: number};
export function estimate({workers,exposed,group,site}: Workplace): Result {
  if (!Number.isSafeInteger(workers) || workers < 1 ||
      (exposed !== null && (!Number.isSafeInteger(exposed) || exposed < 0 || exposed > workers))) {
    return {kind:'invalid',title:'請再確認人數',note:'總人數須為正整數，特別危害健康作業人數請填 0 到總人數之間的整數。'};
  }
  const review = (title:string, note:string): Result => ({kind:'review', title, note});
  if (site !== 'single') return review('先釐清據點與人數怎麼算','請先確認各據點是否屬於同一事業單位。第二、三類事業無特別危害健康作業，且符合第 13 條場所條件時，可另訂健康管理方案，仍須每年評估及檢討。若涉及特危作業滿 50 人或總人數滿 300 人，請一併核對附表二、三。');
  if (exposed !== null && exposed >= 50) return review('需核對職業醫學科專科醫師配置','特別危害健康作業人數已達 50 人。請由符合規定的機構依附表二、三及適用的附表四，分別核對專科醫師場次、一般場次與護理人力。');
  if (workers >= 300) return review('請另核對醫師及護理人力','總人數達 300 人，請依第 3 條及附表二、三確認醫師頻率與應僱用的護理人力，並核對特別危害健康作業人數。');
  if (workers < 50 || (workers < 100 && exposed === 0)) {
    return {kind:'support',title:'目前無強制配置醫護人員的要求',note:'仍須辦理適用的勞工健康保護事項。可先向職災預防及重建中心洽詢免費臨場輔導，人數或作業改變時再評估。'};
  }
  if (exposed === null) return review('先確認特別危害健康作業人數','請職安人員比對實際作業、環境監測及適用的附表一。同一人有多項作業只計一次，尚未確認時請勿填 0。');
  const row = schedule.find(item => item.group === group);
  if (workers >= 100 && !row) return review('先確認事業類別','滿 100 人後，各類事業的頻率不同。請對照《職業安全衛生管理辦法》第 2 條附表一，或請職安人員協助。');
  const [interval, monthly] = workers < 100 ? [12,1] : row![workers < 200 ? 'small' : 'large'];
  return {kind:'schedule', title:workers < 100 ? '醫師與職護到場次數' :
    row!.label + '事業 · ' + (workers < 200 ? '100–199 人' : '200–299 人'),
    doctor:12/interval,nurse:monthly*12,
    note:'依附表四一般安排，每次至少 2 小時，每日不得超過 2 場。每年醫護人員應會同職安人員至少訪視現場 1 次，共同研訂年度工作重點。'};
}
