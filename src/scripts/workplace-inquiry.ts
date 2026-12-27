import { challengeAction, inquiryOrigin, inquiryPath, keys, topicLinks, validateInquiry, type Inquiry } from '../../functions/_shared/workplace-inquiry';

type Widget = {
  render: (element: HTMLElement, options: Record<string, unknown>)=>string;
  reset: (id:string)=>void;
};
const preview = location.origin !== inquiryOrigin;
const unavailable = '目前無法線上寄送，請稍後再試，或透過 Facebook 聯絡陳醫師。';
const unknown = '目前無法確認郵件是否已寄出。已保留填寫內容，請先透過其他聯絡方式確認，以免重複寄送。';

async function loadChallenge() {
  const config = await fetch(inquiryPath, {credentials:'omit', referrerPolicy:'origin', redirect:'error',signal:AbortSignal.timeout(7000)});
  if (!config.ok) throw new Error('Not configured');
  const {sitekey} = await config.json();
  if (typeof sitekey!=='string' || !sitekey) throw new Error('Missing site key');
  await new Promise<void>((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.referrerPolicy='origin';
    const timer=setTimeout(()=>reject(new Error('Timeout')),12000);
    script.onload=()=>{clearTimeout(timer);resolve()};
    script.onerror=()=>{clearTimeout(timer);reject(new Error('Challenge unavailable'))};
    document.head.append(script);
  });
  const widget=(window as Window & {turnstile?:Widget}).turnstile;
  if (!widget) throw new Error('Widget unavailable');
  return {widget,sitekey};
}

export function initInquiry() {
  const el = <T extends HTMLElement = HTMLElement>(id:string)=>document.getElementById(id) as T;
  const form=el<HTMLFormElement>('inquiry');
  const fields=el<HTMLFieldSetElement>('inquiry-fields');
  const more=el<HTMLDetailsElement>('more');
  const button=el<HTMLButtonElement>('send-inquiry');
  const status=el('inquiry-status');
  const context=el('context');
  const again=el('again');
  // Only a loopback preview server opts in. Static/Pages previews never transmit the form.
  const localMail = preview && location.hostname==='127.0.0.1' && form.hasAttribute('data-local-inbox');
  const label=localMail ? '寄到本機測試信箱' : preview ? '模擬送出' : '送出洽詢';
  const receipt=el<HTMLDetailsElement>('local-receipt');
  const mailText=receipt.querySelector('pre')!;
  function clearReceipt() {
    receipt.hidden=true;
    receipt.open=false;
    mailText.textContent='';
  }
  const field=(key:string)=>el<HTMLInputElement>(['region','workers','exposed','nurse'].includes(key)?'ask-'+key:key);
  function selectTopic() {
    // Preserve bookmarks from the former topic pages without offering those services.
    const legacy = /^#contact-(plans|hazards|ergonomics|violence|renewal)$/.test(location.hash);
    const option = legacy ? topicLinks.needs
      : Object.entries(topicLinks).find(([key])=>location.hash==='#contact-'+key)?.[1];
    if (!option || busy) return;
    if (legacy) el('contact').scrollIntoView({block:'start'});
    if (fields.hidden) {
      fields.hidden=false;
      again.hidden=true;
      resetChallenge?.();
    }
    field('topic').value=option;
    field('topic').dispatchEvent(new Event('input',{bubbles:true}));
  }
  function read():Inquiry {
    const entries=keys.map(key=>{
      if (key==='group' || key==='site') return [key,context.dataset[key] || ''];
      return [key,field(key).value.trim()];
    });
    return Object.fromEntries(entries);
  }
  let busy=false;
  let token='';
  let challengeError=false;
  let resetChallenge: (()=>void) | undefined;
  function feedback(text:string,error=false,focus=false) {
    status.textContent=text;
    status.toggleAttribute('data-error',error);
    if (focus) status.focus();
  }
  function clear() {
    clearReceipt();
    for (const input of form.querySelectorAll<HTMLInputElement>('input,select,textarea')) input.setCustomValidity('');
    if (!busy && !challengeError) feedback('');
  }
  form.addEventListener('invalid',event=>{
    if (event.target instanceof HTMLElement && more.contains(event.target)) more.open=true;
  },true);
  form.addEventListener('reset',()=>{
    clear();
    context.textContent='';
    delete context.dataset.group;
    delete context.dataset.site;
    more.open=false;
    el('refresh').hidden=true;
  });
  form.addEventListener('input',event=>{
    clear();
    if (event.target===form && !busy) {
      const restart=fields.hidden;
      fields.hidden=false;again.hidden=true;
      if (restart) resetChallenge?.();
      if (context.dataset.group || field('workers').value || field('nurse').value) more.open=true;
    }
  });
  again.addEventListener('click',()=>{
    clearReceipt();fields.hidden=false;again.hidden=true;feedback('');resetChallenge?.();
    selectTopic();
    field('topic').focus();
  });
  function finish(text:string) {
    form.reset();
    fields.hidden=true;
    again.hidden=false;
    feedback(text,false,true);
  }
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if (busy || fields.hidden || fields.disabled) return;
    const values=read();
    const issue=validateInquiry(values);
    if (issue) {
      const input=field(issue.key);
      if (more.contains(input)) more.open=true;
      input.setCustomValidity(issue.message);
      input.reportValidity();
      return;
    }
    if (preview && !localMail) {
      finish('模擬送出完成。這是預覽版，沒有寄信。');
      return;
    }
    if (!localMail && !token) {
      feedback('請先完成安全驗證，再送出洽詢。',true,true);
      return;
    }
    busy=true;
    fields.disabled=true;
    button.textContent='寄送中…';
    feedback('正在寄送洽詢資料，請稍候。');
    try {
      const headers:Record<string,string> = {'Content-Type':'application/json'};
      const nav = navigator as Navigator & {globalPrivacyControl?:boolean};
      if (!preview && form.dataset.countResults === 'true' && nav.doNotTrack !== '1' && nav.globalPrivacyControl !== true) {
        if (location.pathname === '/workplace-health/') headers['X-Inquiry-Page'] = 'workplace';
        if (location.pathname === '/workplace-health/estimator/') headers['X-Inquiry-Page'] = 'wh_estimate';
      }
      const res=await fetch(inquiryPath,{
        method:'POST', headers, credentials:'omit', referrerPolicy:'origin',
        body:JSON.stringify({fields:values,token}), redirect:'error',signal:AbortSignal.timeout(21000),
      });
      const {status:outcome, localReceipt}=await res.json();
      if (localMail) {
        if (res.status===200 && outcome==='delivered' && typeof localReceipt==='string' && localReceipt) {
          finish('本機測試信箱已收到信件。這封信未寄到陳醫師的正式信箱。');
          mailText.textContent=localReceipt;
          receipt.hidden=false;
        } else feedback('本機測試未能確認收件，請保留填寫內容。',true,true);
        return;
      }
      if ((res.status===200 && outcome==='delivered') || (res.status===202 && outcome==='queued')) {
        finish('您的洽詢已送出，謝謝您的來信！陳醫師將透過您留下的電子郵件或電話與您聯絡。');
      } else if (res.status===403) feedback('安全驗證未通過。請重新驗證後再送出。',true,true);
      else if (res.status===400) feedback('資料格式有誤，請檢查後再送出。',true,true);
      else if (res.status===503 || outcome==='rejected') feedback(unavailable,true,true);
      else feedback(unknown,true,true);
    } catch { feedback(localMail ? '本機測試未能確認收件，請保留填寫內容。' : unknown,true,true); }
    finally {
      busy=false;fields.disabled=false;button.textContent=label;
      token='';
      if (!fields.hidden) resetChallenge?.();
    }
  });
  button.textContent=label;
  // The same static HTML serves both origins. Only previews should describe a simulation.
  if (preview) {
    const notice=el('preview-notice');
    notice.textContent=localMail
      ? '本機試寄｜請用虛構資料。送出後可閱讀測試信，關閉頁面後不保留，也不會寄到正式信箱。'
      : '預覽版可試填，資料只留在這個頁面，不會寄信。';
    notice.hidden=false;
    if (localMail) receipt.querySelector('summary')!.textContent='開啟測試信件';
  }
  const mailNotice=el('mail-notice');
  selectTopic();
  window.addEventListener('hashchange',selectTopic);
  document.addEventListener('click',event=>{
    if (!(event.target instanceof Element)) return;
    const anchor=event.target.closest('a');
    if (anchor?.hash.startsWith('#contact-') && anchor.href===location.href) selectTopic();
  });
  if (preview) { fields.disabled=false;return; }
  // Load verification only near the inquiry form, never in the local or Pages preview.
  async function prepare() {
    try {
      const {widget,sitekey}=await loadChallenge();
      const holder=el('challenge');
      const id=widget.render(holder,{
        sitekey,action:challengeAction,size:holder.clientWidth<310?'compact':'flexible',
        'response-field':false,
        callback:(value:string)=>{
          if (challengeError) feedback('');
          challengeError=false;token=value;button.disabled=false;button.textContent=label;mailNotice.hidden=false;
        },
        'expired-callback':()=>{token='';button.disabled=true;button.textContent='等待驗證'},
        'error-callback':()=>{if (fields.hidden || busy) return true;challengeError=true;token='';button.disabled=true;feedback('安全驗證無法完成，請重新整理頁面或改用其他聯絡方式。',true);return true},
      });
      resetChallenge=()=>{button.disabled=true;button.textContent='等待驗證';widget.reset(id)};
      fields.disabled=false;
    } catch { challengeError=true;feedback(unavailable,true); }
  }
  button.disabled=true;button.textContent='等待驗證';
  if ('IntersectionObserver' in window) {
    const observer=new IntersectionObserver(entries=>{
      if (entries.some(entry=>entry.isIntersecting)) {observer.disconnect();void prepare()}
    },{rootMargin:'500px'});
    observer.observe(form);
  } else void prepare();
}
