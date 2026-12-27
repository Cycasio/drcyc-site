// Shared by the browser and the isolated Pages Functions bundle. No mail settings here.
export const regions = ['高雄市','屏東縣','其他縣市'];
export const nurses = ['','已有職護','尚未安排'];
export const topicLinks = {
  first: '首次安排臨場健康服務',
  nurse: '已有職護，希望安排醫師',
  team: '希望同時安排醫師與職護',
  needs: '確認服務需求、次數與費用',
};
export const topics:string[] = Object.values(topicLinks);
export const inquiryOrigin = 'https://www.drcyc.io';
export const inquiryPath = '/api/workplace-inquiry';
export const challengeAction = 'workplace';
export const messageLimit = 500;
export const keys = ['message','region','industry','workers','exposed','nurse','start','company','person','reply','topic','group','site'] as const;
export type Inquiry = Record<(typeof keys)[number], string>;
const error = (key:keyof Inquiry, message:string) => ({key,message});
const email = /^[a-zA-Z0-9_+-]+(?:\.[a-zA-Z0-9_+-]+)*@[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)+$/;
function phone(input:string) {
  const line = input.replace(/(?:#|分機|ext\.?|x) *[0-9]{1,6}$/i,'').replace(/[ ()-]/g,'');
  if (line.startsWith('+886')) return /^\+886(?:9[0-9]{8}|[2-8][0-9]{7,8})$/.test(line);
  return /^(?:09[0-9]{8}|0[2-8][0-9]{7,8}|\+[1-9][0-9]{7,14})$/.test(line);
}
export function validateInquiry(value:unknown) {
  const bad = error('topic','請重新整理頁面後再填寫。');
  if (!value || typeof value!=='object' || Array.isArray(value) || Object.keys(value).length!==keys.length) return bad;
  const f=value as Inquiry;
  for (const key of keys) {
    if (!Object.hasOwn(f,key) || typeof f[key]!=='string') return bad;
    if (key==='message') {
      if (!f.message.trim() || f.message.length>messageLimit || /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069]/u.test(f.message)) {
        return error('message','請填寫想詢問的內容，最多 500 字。');
      }
      continue;
    }
    if (f[key]!==f[key].trim() || /[<>\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069]/u.test(f[key])) {
      return error(key,'請檢查是否有多餘的空白、換行或特殊符號。');
    }
  }
  if ((f.region && !regions.includes(f.region)) || !nurses.includes(f.nurse) || !topics.includes(f.topic)) return bad;
  if (!['','1','2','3','unknown'].includes(f.group) || !['','single','other'].includes(f.site) || Boolean(f.group)!==Boolean(f.site)) return bad;
  if (f.topic===topicLinks.nurse && f.nurse==='尚未安排') {
    return error('nurse',`您選了「${topicLinks.nurse}」，請確認職護配置或更改洽詢項目。`);
  }
  if (f.industry.length>45) return error('industry','請填寫產業或主要作業，最多 45 字。');
  if (f.workers && (!/^[0-9]{1,8}$/.test(f.workers) || Number(f.workers)<1)) return error('workers','請輸入至少 1 人的整數。');
  if (f.exposed && (!/^[0-9]{1,8}$/.test(f.exposed) || (f.workers && Number(f.exposed)>Number(f.workers)))) {
    return error('exposed','請輸入整數，人數不能超過勞工總人數。');
  }
  if (f.start && !/^[1-9][0-9]{3}-(0[1-9]|1[0-2])$/.test(f.start)) return error('start','請填寫年和月，例如 2027-03。');
  if (f.company.length>60 || f.person.length>25) return bad;
  if (f.reply.length>120 || !(email.test(f.reply) || phone(f.reply))) return error('reply','請填寫完整的電子郵件或含區碼的聯絡電話。');
  return null;
}
