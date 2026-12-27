import { challengeAction, inquiryOrigin, inquiryPath, topicLinks, validateInquiry, type Inquiry } from '../_shared/workplace-inquiry.ts';

interface Env extends Partial<SiteEventsEnv> {
  INQUIRY_ENABLED?: string;
  INQUIRY_ACCOUNT_ID?: string;
  INQUIRY_SITE_KEY?: string;
  INQUIRY_TURNSTILE_SECRET?: string;
  INQUIRY_EMAIL_TOKEN?: string;
}
const recipient = 'cyc@edfm.org';
const headers = {'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'};
const result = (code:number, status:string) => Response.json({status}, {status:code,headers});
const maxBytes = 8192;
type Transport = (url:string, options:RequestInit)=>Promise<Response>;

function message(f:Inquiry) {
  const group = { '1':'第一類','2':'第二類','3':'第三類',unknown:'尚未確認' }[f.group];
  const text = [
    '陳昱彰醫師您好，以下為官網收到的企業臨場服務洽詢。',
    '聯絡資料由填表人提供，尚未核實。',
    '洽詢項目　'+f.topic,
    '聯絡方式　'+f.reply,
    f.person && '聯絡人　'+f.person,
    f.company && '公司　'+f.company,
    f.region && '所在地　'+f.region,
    f.industry && '產業或主要作業　'+f.industry,
    f.workers && '勞工總人數　'+Number(f.workers)+' 人',
    (f.exposed || f.workers) && '特別危害健康作業人數　'+(f.exposed ? Number(f.exposed)+' 人' : '尚未確認'),
    group && '事業類別　'+group,
    f.site && '工作場所　'+(f.site==='single'?'單一自主管理場所':'多據點、外勤或不確定'),
    (f.nurse || f.topic===topicLinks.nurse) && '職護配置　'+(f.nurse || '已有職護'),
    f.start && '預計開始月份　'+f.start,
    '\n詢問內容\n'+f.message,
  ].filter(Boolean).join('\n');
  return {
    to:recipient, from:'workplace@drcyc.io', subject:'陳昱彰醫師官網｜'+f.topic, text,
    ...(f.reply.includes('@') ? {reply_to:f.reply} : {}),
  };
}

// Mail is never retried here. A timeout after dispatch does not rule out delivery.
export async function handleInquiry(request:Request, env:Env, send:Transport=fetch):Promise<Response> {
  const url = new URL(request.url);
  const deny = () => result(403,'forbidden');
  const unavailable = () => result(503,'unavailable');
  if (url.origin!==inquiryOrigin || url.search || ![inquiryPath,inquiryPath+'/'].includes(url.pathname)) return deny();
  if (!['GET','POST'].includes(request.method)) return result(405,'method');
  if (request.method==='POST' && request.headers.get('Origin')!==inquiryOrigin) return deny();
  if (env.INQUIRY_ENABLED!=='true' || !/^[a-f\d]{32}$/.test(env.INQUIRY_ACCOUNT_ID ?? '') ||
      !env.INQUIRY_SITE_KEY || !env.INQUIRY_TURNSTILE_SECRET || !env.INQUIRY_EMAIL_TOKEN) return unavailable();
  if (request.method==='GET') return Response.json({sitekey:env.INQUIRY_SITE_KEY},{headers});
  if (request.headers.get('Content-Type')?.split(';')[0].trim()!=='application/json') return result(415,'type');
  const tooLarge = () => result(413,'size');
  const invalid = () => result(400,'invalid');
  if (Number(request.headers.get('Content-Length'))>maxBytes) return tooLarge();
  if (!request.body) return invalid();
  const reader=request.body.getReader();
  let data:{fields:Inquiry,token:string};
  try {
    const bytes=new Uint8Array(maxBytes);
    let offset=0;
    while (true) {
      const chunk=await reader.read();
      if (chunk.done) break;
      if (offset+chunk.value.byteLength>maxBytes) { await reader.cancel(); return tooLarge(); }
      bytes.set(chunk.value,offset);
      offset+=chunk.value.byteLength;
    }
    data=JSON.parse(new TextDecoder('utf-8',{fatal:true,ignoreBOM:false}).decode(bytes.subarray(0,offset)));
    if (!data || Object.keys(data).length!==2 || typeof data.token!=='string' || !data.token ||
        data.token.length>2048 || validateInquiry(data.fields)) return invalid();
  } catch { return invalid(); }
  finally { reader.releaseLock(); }

  // Count a single fixed outcome. Never forward message fields or provider identifiers.
  const codes = {delivered:200, queued:202, rejected:502, unknown:504, unavailable:503};
  const outcome = (status:keyof typeof codes) => {
    const page = request.headers.get('X-Inquiry-Page');
    if ((page === 'workplace' || page === 'wh_estimate') && env.SITE_EVENTS_ENABLED === 'true'
        && request.headers.get('DNT') !== '1' && request.headers.get('Sec-GPC') !== '1') {
      try {
        env.SITE_EVENTS?.writeDataPoint({blobs:['inquiry_result',page,status,'server'],doubles:[1]});
      } catch { /* A measurement failure must never change a response or cause a retry. */ }
    }
    return result(codes[status],status);
  };

  // Older Workers reject redirect: 'error'. Use manual for both POSTs and reject 3xx via .ok.
  try {
    const check=await send('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
      method:'POST', redirect:'manual', signal:AbortSignal.timeout(6000),headers:{'Content-Type':'application/json'},
      body:JSON.stringify({secret:env.INQUIRY_TURNSTILE_SECRET,response:data.token}),
    });
    if (!check.ok) return outcome('unavailable');
    const verdict=await check.json() as {success:boolean,hostname:string,action:string,'error-codes'?:string[]};
    if (verdict['error-codes']?.some(code=>['invalid-input-secret','missing-input-secret','internal-error','bad-request'].includes(code))) return outcome('unavailable');
    if (verdict.success!==true || verdict.hostname!==url.hostname || verdict.action!==challengeAction) return deny();
  } catch { return outcome('unavailable'); }

  const unknown=()=>outcome('unknown');
  const rejected=()=>outcome('rejected');
  try {
    const response=await send('https://api.cloudflare.com/client/v4/accounts/'+env.INQUIRY_ACCOUNT_ID+'/email/sending/send',{
      method:'POST', redirect:'manual', signal:AbortSignal.timeout(10000),
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+env.INQUIRY_EMAIL_TOKEN},
      body:JSON.stringify(message(data.fields)),
    });
    if (!response.ok) return response.status===408 || response.status>=500 ? unknown() : rejected();
    const reply=await response.json() as {success:boolean,result?:{
      message_id:string, delivered:string[], queued:string[], permanent_bounces:string[], suppressed_recipients?:string[]
    }};
    if (reply.success===false) return rejected();
    const r=reply.result;
    if (reply.success!==true || !r) return unknown();
    // Exactly one outcome must account for the one configured recipient.
    const {delivered, queued, permanent_bounces:bounced, suppressed_recipients:suppressed=[]}=r;
    const buckets=[delivered,queued,bounced,suppressed];
    if (buckets.some(bucket=>!Array.isArray(bucket)) ||
        buckets.reduce((n,bucket)=>n+bucket.length,0)!==1) return unknown();
    if (bounced.includes(recipient) || suppressed.includes(recipient)) return rejected();
    if (typeof r.message_id!=='string' || !r.message_id.trim()) return unknown();
    if (delivered.includes(recipient)) return outcome('delivered');
    if (queued.includes(recipient)) return outcome('queued');
    return unknown();
  } catch { return unknown(); }
}
export const onRequest:PagesFunction<Env> = ({request,env})=>handleInquiry(request,env);
