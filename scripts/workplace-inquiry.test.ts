import test from 'node:test';
import assert from 'node:assert/strict';
import { handleInquiry } from '../functions/api/workplace-inquiry.ts';
import { validateInquiry, topics, topicLinks } from '../functions/_shared/workplace-inquiry.ts';
const origin = 'https://www.drcyc.io';
const endpoint = origin + '/api/workplace-inquiry';
const recipient = 'cyc@edfm.org';
const fields = {
  region:'高雄市',industry:'金屬加工',workers:'65',exposed:'8',nurse:'已有職護',start:'2027-03',
  message:'請問費用？',company:'範例公司',person:'職安部',reply:'test@example.org',topic:topics[0],group:'2',site:'single',
};
const payload = { fields, token:'sample' };
const env = {
  INQUIRY_ACCOUNT_ID: 'a'.repeat(32), INQUIRY_EMAIL_TOKEN:'mock', INQUIRY_TURNSTILE_SECRET:'mock',
  INQUIRY_SITE_KEY:'example', INQUIRY_ENABLED:'true',
};
function post(data:unknown=payload, url=endpoint, from=origin, type='application/json') {
  return new Request(url, { method:'POST', headers:{Origin:from,'Content-Type':type}, body:JSON.stringify(data) });
}
const verified = {success:true, action:'workplace', hostname:'www.drcyc.io'};
const accepted = {success:true,result:{delivered:[recipient],queued:[],permanent_bounces:[],message_id:'sample'}};
const blocked = async () => { throw new Error('no network in tests'); };
test('inquiry accepts a reply option and only matching workforce data', () => {
  for (const reply of ['test@example.org','07-1234567 分機 123','0912-345-678','+886 7 1234567 #12']) {
    assert.equal(validateInquiry({...fields,reply,exposed:'',site:'',group:'',start:'',person:'',company:''}),null);
  }
  for (const extra of [{message:''},{message:'  '},{message:'字'.repeat(501)},{message:'a\u0000b'},{reply:''},{reply:'abc'},{reply:'a@b.c\nBcc:address@example.org'},{reply:'000'},{reply:'12345678'},{reply:'091234567'},
    {workers:'0'},{workers:'20e9'},{exposed:'66'},{industry:'  '},{person:'<b>'},{company:'x'.repeat(61)},
    {start:'2026-13'},{industry:'foo\nbar'},{group:'9'},{site:''},{doctor:'yes'},{doctor:''},{region:'bad'},
    {topic:'bad'},{to:'someone@example.org'},{text:'freeform'},{exposed:null}]) {
    assert.ok(validateInquiry({...fields,...extra}));
  }
});
test('only configured production can request a challenge or post; site, token, body and size enforced before any external call',async()=>{
  let calls=0;
  const none=async()=>{calls++;return blocked()};
  const status=async(req:Request, options=env)=>(await handleInquiry(req,options,none)).status;
  assert.equal(await status(new Request(endpoint),{...env,INQUIRY_ENABLED:''}),503);
  assert.equal(await status(post(),{...env,INQUIRY_EMAIL_TOKEN:''}),503);
  assert.equal(await status(new Request(endpoint,{method:'PUT'})),405);
  assert.equal(await status(post(payload,endpoint,'https://example.org')),403);
  assert.equal(await status(post(payload,'https://preview.pages.dev/api/workplace-inquiry')),403);
  assert.equal(await status(post(payload,endpoint+'?stray=yes')),403);
  assert.equal(await status(post(payload,endpoint,origin,'text/plain')),415);
  assert.equal(await status(post('x'.repeat(8400))),413);
  for (const data of [null,{}, {...payload,token:''},{...payload,bcc:recipient},{...payload,fields:{...fields,workers:'0'}}]) {
    assert.equal(await status(post(data)),400);
  }
  const config=await handleInquiry(new Request(endpoint),env,none);
  assert.deepEqual(await config.json(),{sitekey:env.INQUIRY_SITE_KEY});
  assert.equal(calls,0);
});
test('challenge verification fails closed for invalid hostname, action, token or network',async()=>{
  for (const data of [{...verified,action:'login'},{...verified,hostname:'example.org'},{success:false}]) {
    let count=0;
    const r=await handleInquiry(post(),env,async()=>{count++;return Response.json(data)});
    assert.equal(r.status,403);assert.equal(count,1);
  }
  assert.equal((await handleInquiry(post(),env,blocked)).status,503);
});
test('Workers use manual redirects for both requests and stop at either redirect',async()=>{
  for (const redirectAt of [1,2]) {
    const modes: (RequestRedirect|undefined)[]=[];
    const response=await handleInquiry(post(),env,async(_url,options)=>{
      modes.push(options.redirect);
      if (modes.length===redirectAt) return Response.redirect('https://example.org/',307);
      return Response.json(verified);
    });
    assert.deepEqual(modes,Array(redirectAt).fill('manual'));
    assert.equal(response.status,redirectAt===1?503:502);
    assert.deepEqual(await response.json(),{status:redirectAt===1?'unavailable':'rejected'});
  }
});
test('only the fixed inbox receives a constrained message; no personal data in reply or challenge',async()=>{
  for(const reply of ['test@example.org','07-1234567']) {
    const calls:{url:string,body:any}[]=[];
    const res=await handleInquiry(post({...payload,fields:{...fields,reply}}),env,async(url,opts)=>{
      calls.push({url,body:JSON.parse(String(opts.body))});
      return Response.json(calls.length===1?verified:accepted);
    });
    assert.equal(calls.length,2);
    assert.equal(calls[0].url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');
    assert.deepEqual(Object.keys(calls[0].body).sort(),['response','secret']);
    assert.equal(calls[1].url,'https://api.cloudflare.com/client/v4/accounts/'+env.INQUIRY_ACCOUNT_ID+'/email/sending/send');
    const mail=calls[1].body;
    assert.doesNotMatch(mail.text,/希望由陳昱彰醫師到場/);
    assert.equal(mail.to,recipient); assert.equal(mail.from,'workplace@drcyc.io');
    assert.equal(mail.reply_to,reply.includes('@')?reply:undefined);
    for(const word of [reply,'65 人','8 人','第二類','單一','已有職護','範例公司','陳昱彰醫師','金屬加工']) assert.ok(mail.text.includes(word),word);
    assert.equal(res.status,200); assert.deepEqual(await res.json(),{status:'delivered'});
    assert.match(res.headers.get('Cache-Control')!,/no-store/);
  }
});
test('queued mail, bounce, provider rejection and unknown receipt stay distinct; never auto-retry',async()=>{
  for(const [response,code,status] of [
    [Response.json({...accepted,result:{...accepted.result,delivered:[],queued:[recipient]}}),202,'queued'],
    [Response.json({...accepted,result:{...accepted.result,delivered:[],permanent_bounces:[recipient]}}),502,'rejected'],
    [Response.json({success:false},{status:400}),502,'rejected'],
    [new Response('<html>ok</html>'),504,'unknown'],
    [new Response(null,{status:408}),504,'unknown'],
    [Response.json({...accepted,result:{...accepted.result,queued:[recipient]}}),504,'unknown'],
    [Response.json({success:true,result:{message_id:'empty'}}),504,'unknown'],
    [null,504,'unknown'],
  ] as const) {
    let calls=0;
    const res=await handleInquiry(post(),env,async()=>{
      if(++calls===1) return Response.json(verified);
      return response ?? blocked();
    });
    assert.equal(calls,2);assert.equal(res.status,code);assert.deepEqual(await res.json(),{status});
  }
});

test('provider suppression, contradictory receipts, and invalid service credentials never report delivery', async()=>{
  const check = async(verdict:object, receipt:object, code:number, status:string, attempts:number)=>{
    let calls=0;
    const response=await handleInquiry(post(),env,async()=>Response.json(++calls===1 ? verdict : receipt));
    assert.equal(response.status,code);
    assert.deepEqual(await response.json(),{status});
    assert.equal(calls,attempts);
  };
  for (const kind of ['invalid-input-secret','missing-input-secret','internal-error','bad-request']) {
    await check({success:false,'error-codes':[kind]},accepted,503,'unavailable',1);
  }
  await check({success:false,'error-codes':['timeout-or-duplicate']},accepted,403,'forbidden',1);
  const suppressed={...accepted.result,suppressed_recipients:[recipient]};
  await check(verified,{success:true,result:{...suppressed,delivered:[]}},502,'rejected',2);
  for (const extra of [suppressed,{permanent_bounces:[recipient]},{permanent_bounces:['unknown']},{suppressed_recipients:'bad'},{message_id:' '}]) {
    await check(verified,{success:true,result:{...accepted.result,...extra}},504,'unknown',2);
  }
});

test('a physician-only inquiry has consistent nurse information',async()=>{
  const f={...fields,topic:topicLinks.nurse,nurse:''};
  assert.equal(validateInquiry({...f,nurse:'尚未安排'})?.key,'nurse');
  let text='';
  const res=await handleInquiry(post({...payload,fields:f}),env,async(url,options)=>{
    if(url.includes('siteverify')) return Response.json(verified);
    text=JSON.parse(String(options.body)).text;
    return Response.json(accepted);
  });
  assert.equal(res.status,200);
  assert.match(text,/職護配置　已有職護/);
});

function measured(page='workplace',prefs:Record<string,string>={}) {
  const req=post();
  req.headers.set('X-Inquiry-Page',page);
  for(const [k,v] of Object.entries(prefs)) req.headers.set(k,v);
  return req;
}
function collect(points:unknown[],enabled='true') {
  return {...env,SITE_EVENTS_ENABLED:enabled,SITE_EVENTS:{writeDataPoint:(point:unknown)=>{points.push(point)}}};
}
test('one fixed result per valid form, distinct from clicks and free of payload, tokens and provider IDs',async()=>{
  for(const [status,reply,code] of [
    ['delivered',accepted,200],
    ['queued',{...accepted,result:{...accepted.result,delivered:[],queued:[recipient]}},202],
    ['rejected',{success:false},502],
    ['unknown',null,504],
  ] as const) {
    for(const page of ['workplace','wh_estimate']){
      const points:unknown[]=[];let calls=0;
      const res=await handleInquiry(measured(page),collect(points),async()=>{
        if(++calls===1) return Response.json(verified);
        return reply ? Response.json(reply) : blocked();
      });
      assert.equal(calls,2);assert.equal(res.status,code);
      assert.deepEqual(await res.json(),{status});
      assert.deepEqual(points,[{blobs:['inquiry_result',page,status,'server'],doubles:[1]}]);
    }
  }
  const points:unknown[]=[];
  const result=await handleInquiry(measured(),collect(points),blocked);
  assert.equal(result.status,503);
  assert.deepEqual(points,[{blobs:['inquiry_result','workplace','unavailable','server'],doubles:[1]}]);
});
test('no collection on GET, ineligible requests, missing flags, or privacy signals',async()=>{
  const points:unknown[]=[];
  const settings=collect(points);
  const mail=async(url:string)=>Response.json(url.includes('siteverify')?verified:accepted);
  for(const req of [post(),measured('outside'),measured('workplace',{DNT:'1'}),measured('wh_estimate',{'Sec-GPC':'1'})]){
    assert.equal((await handleInquiry(req,settings,mail)).status,200);
  }
  for(const cfg of [env,collect(points,'false'),{...env,SITE_EVENTS_ENABLED:'true'}]){
    assert.equal((await handleInquiry(measured(),cfg,mail)).status,200);
  }
  const wrong=measured();wrong.headers.set('Origin','https://example.org');
  const invalid=post({});invalid.headers.set('X-Inquiry-Page','workplace');
  assert.equal((await handleInquiry(wrong,settings,blocked)).status,403);
  assert.equal((await handleInquiry(invalid,settings,blocked)).status,400);
  assert.equal((await handleInquiry(measured(),settings,async()=>Response.json({success:false}))).status,403);
  assert.equal((await handleInquiry(new Request(endpoint),settings,blocked)).status,200);
  assert.deepEqual(points,[]);
});
test('a statistics failure never changes a mail receipt or retries a message', async()=>{
  let calls=0,writes=0;
  const settings={...env,SITE_EVENTS_ENABLED:'true',SITE_EVENTS:{writeDataPoint(){writes++;throw new Error('offline')}}};
  const res=await handleInquiry(measured(),settings,async()=>Response.json(++calls===1 ? verified : accepted));
  assert.equal(res.status,200);assert.equal(calls,2);assert.equal(writes,1);
  assert.deepEqual(await res.json(),{status:'delivered'});
});

test('only general employer arrangements are offered and each reaches the fixed subject unchanged',async()=>{
  const expected = ['首次安排臨場健康服務','已有職護，希望安排醫師','希望同時安排醫師與職護','確認服務需求、次數與費用'];
  assert.deepEqual(topics,expected);
  for(const topic of expected) {
    let messages=0;
    const res=await handleInquiry(post({...payload,fields:{...fields,topic,nurse:''}}),env,async(url,options)=>{
      if(url.includes('siteverify')) return Response.json(verified);
      const mail=JSON.parse(String(options.body));
      assert.equal(mail.subject,'陳昱彰醫師官網｜'+topic);
      assert.ok(mail.text.includes('洽詢項目　'+topic));
      messages++;
      return Response.json(accepted);
    });
    assert.equal(res.status,200);
    assert.equal(messages,1);
  }
});
test('retired standalone topics cannot reach verification, email or event collection',async()=>{
  const events:unknown[]=[];
  let calls=0;
  for(const topic of ['年度續約或更換合作醫師','年度續約或報價','職安四大計畫與現場評估','人因性危害評估與工作改善','職場不法侵害預防及後續關懷','作業風險及人數確認','勞工健檢異常追蹤與健康分級管理']){
    const request=post({...payload,fields:{...fields,topic}});
    request.headers.set('X-Inquiry-Page','workplace');
    const response=await handleInquiry(request,collect(events),async()=>{calls++;return blocked();});
    assert.equal(response.status,400);
  }
  assert.equal(calls,0);
  assert.deepEqual(events,[]);
});

test('a question and a reply address or phone suffice, without inventing company details',async()=>{
  const minimal={...fields,person:'',company:'',workers:'',industry:'',region:'',nurse:'',exposed:'',group:'',site:'',start:''};
  assert.equal(validateInquiry({...minimal,message:'字'.repeat(500)}),null);
  for (const reply of ['test@example.org','07-1234567']) {
    const message='您好，\n請問訪視費用？';
    const res=await handleInquiry(post({...payload,fields:{...minimal,reply,message}}),env,async(url,opts)=>{
      if (url.includes('siteverify')) return Response.json(verified);
      const mail=JSON.parse(String(opts.body));
      assert.equal(mail.to,recipient);
      assert.ok(mail.text.endsWith(message));
      assert.doesNotMatch(mail.text,/所在地|勞工總人數|產業或主要作業/);
      return Response.json(accepted);
    });
    assert.equal(res.status,200);
  }
});
