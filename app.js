
const $ = (s)=>document.querySelector(s), $$=(s)=>document.querySelectorAll(s);
const store = { get(k,d=null){ try{return JSON.parse(localStorage.getItem(k)||JSON.stringify(d));}catch(e){return d;} }, set(k,v){ localStorage.setItem(k, JSON.stringify(v)); } };

let I18N = {}; let LANGS = [];
function t(key){ const d = I18N[document.documentElement.lang] || I18N.en || {}; return d[key] || key; }

function applyLang(code){
  document.documentElement.lang = code;
  document.documentElement.classList.toggle('rtl', code==='ar' || code==='he');
  $$('[data-i]').forEach(el=>{ const k=el.getAttribute('data-i'); const d=I18N[code]||I18N.en||{}; if(d[k]) el.textContent=d[k]; });
  $("#newClientName")?.setAttribute('placeholder', (I18N[code]?.name)||'Name');
  $("#newClientPhone")?.setAttribute('placeholder', (I18N[code]?.phone)||'Phone (+598...)');
  $("#newClientReason")?.setAttribute('placeholder', (I18N[code]?.reason)||'Reason / Goal');
  $("#clientSearch")?.setAttribute('placeholder', (I18N[code]?.searchClients)||'Search clients…');
  $("#notes")?.setAttribute('placeholder', (I18N[code]?.textNotes)||'Free text notes…');
}

async function loadI18n(){
  try{
    I18N = await fetch('/assets/i18n.json').then(r=>r.json());
    const labels = {en:'English',es:'Español',fr:'Français',it:'Italiano',pt:'Português',ru:'Русский',zh:'中文',he:'עברית',ar:'العربية'};
    LANGS = Object.keys(I18N).map(k=>({code:k,label:labels[k]||k}));
  } catch(e){ I18N = {en:{}}; LANGS=[{code:'en',label:'English'}]; }
  const sel=$("#lang"); sel.innerHTML=''; LANGS.forEach(l=>{ const o=document.createElement('option'); o.value=l.code; o.textContent=l.label; sel.appendChild(o); });
  const saved = store.get('lang') || 'en'; sel.value=saved; sel.onchange=()=>{ store.set('lang', sel.value); applyLang(sel.value); };
  applyLang(saved);
}

// Plans
const PLANS = { free:{minutes:180, price:0}, basic:{minutes:360, price:19.90}, standard:{minutes:840, price:29.90}, premium:{sessions:40, price:69.90} };

function fmtMin(min){ const h=Math.floor(min/60), m=min%60; return (h? (h+'h '):'') + (m<10?'0':'') + m + 'm'; }
function updateUsage(){
  const sub = store.get('subscription') || { plan:'free', active:false };
  let usedMin = store.get('usageMinutes', 0);
  let usedSess = store.get('usageSessions', 0);
  let capText = '';
  if(PLANS[sub.plan].minutes!=null){
    capText = `Used: ${fmtMin(usedMin)} / Limit: ${fmtMin(PLANS[sub.plan].minutes)}`;
    if(usedMin >= PLANS[sub.plan].minutes - 30){
      alert(t('upgradePrompt'));
    }
  } else {
    capText = `Sessions: ${usedSess} / ${PLANS[sub.plan].sessions}`;
  }
  $("#usage").textContent = capText;
}

function nav(to){
  $("#view-auth").classList.toggle("hidden", to!=="auth");
  $("#view-onboarding").classList.toggle("hidden", to!=="onboarding");
  $("#view-dashboard").classList.toggle("hidden", to!=="dashboard");
  $("#view-session").classList.toggle("hidden", to!=="session");
  $("#view-settings").classList.toggle("hidden", to!=="settings");
  [...$$("[data-nav]")].forEach(b=>b.classList.remove("text-blue-700"));
  document.querySelector(`[data-nav="${to}"]`)?.classList.add("text-blue-700");
}

function gate(){
  const auth = !!store.get('googleEmail');
  const sub = store.get('subscription') || { plan:'free', active:false };
  if(!auth) return nav('auth');
  if(!sub.active) return nav('onboarding');
  return nav('dashboard');
}

// Auth (Google)
function loginGoogle(){ window.addEventListener('message',(e)=>{ if(!e.data||e.data.type!=='coachscribe_google_tokens') return;
  store.set('googleTokens', e.data.tokens); store.set('googleEmail', e.data.email||''); updateLoginState(); gate();
},{once:true}); window.open('/.netlify/functions/google-oauth-start','_blank','width=480,height=640'); }
function logoutGoogle(){ localStorage.removeItem('googleTokens'); localStorage.removeItem('googleEmail'); updateLoginState(); gate(); }
function updateLoginState(){ $("#userEmail").textContent = store.get('googleEmail') || '—'; $("#loginState").textContent = store.get('googleTokens') ? 'Google connected' : t('driveDisconnected'); }

// Pay/Plans
async function loadConfig(){
  try{
    const j = await fetch('/.netlify/functions/config').then(r=>r.json());
    if(j.paypalClientId){
      const s=document.createElement('script');
      s.src=`https://www.paypal.com/sdk/js?client-id=${j.paypalClientId}&vault=true&intent=subscription&currency=USD`;
      document.head.appendChild(s);
      window._ppPlans = j.paypalPlans || {};
    } else { $("#planNote").textContent = 'Set PAYPAL_CLIENT_ID and plan IDs in Netlify.'; }
  }catch(e){ /* ignore */ }
}
function selectPlan(plan){
  if(plan!=='free' && !$("#acceptLegal").checked){ alert(t('acceptLegal')); return; }
  if(plan==='free'){
    store.set('subscription', { plan, active:true, startedAt:Date.now() });
    updateUsage(); gate(); return;
  }
  if(!window.paypal){ alert('PayPal not ready.'); return; }
  const planId = (window._ppPlans||{})[plan];
  if(!planId){ alert('Missing PayPal Plan ID for '+plan); return; }
  const div = document.createElement('div'); div.id='pp-div'; document.body.appendChild(div);
  paypal.Buttons({
    createSubscription: (data, actions)=> actions.subscription.create({ plan_id: planId }),
    onApprove: (data, actions)=>{ store.set('subscription', { plan, active:true, subId:data.subscriptionID, startedAt:Date.now() }); document.body.removeChild(div); updateUsage(); gate(); alert('Subscription active ✅'); },
    onCancel: ()=>{ document.body.removeChild(div); }
  }).render('#pp-div');
}
function bindPlans(){
  $$('[data-plan="free"]').forEach(b=> b.onclick = ()=> selectPlan('free'));
  $$('[data-plan="basic"]').forEach(b=> b.onclick = ()=> selectPlan('basic'));
  $$('[data-plan="standard"]').forEach(b=> b.onclick = ()=> selectPlan('standard'));
  $$('[data-plan="premium"]').forEach(b=> b.onclick = ()=> selectPlan('premium'));
}

// Clients
function normalized(phone){ return (phone||'').replace(/[^\d+]/g,''); }
function renderClients(){
  const box = $("#clientList"); const list = store.get('clients',[]);
  const q = ($("#clientSearch").value||'').toLowerCase();
  const filtered = list.filter(c => (c.name||'').toLowerCase().includes(q) || (c.reason||'').toLowerCase().includes(q) || (c.phone||'').includes(q));
  box.innerHTML='';
  if(!filtered.length){ const d=document.createElement('div'); d.className='text-sm text-slate-500'; d.textContent='No clients yet. Add one to start.'; box.appendChild(d); return; }
  filtered.forEach((c,i)=>{
    const row=document.createElement('div'); row.className='flex items-center justify-between p-3 rounded-xl border border-slate-200';
    row.innerHTML = `<div><div class="font-medium">${c.name}</div><div class="text-xs text-slate-500">${c.phone||''} • ${new Date(c.createdAt).toLocaleDateString()}</div></div>
      <div class="flex items-center gap-2">
        <button class="btn btn-ghost" data-open="${i}">${t('startSession')}</button>
      </div>`;
    box.appendChild(row);
  });
  box.querySelectorAll('[data-open]').forEach(b=> b.onclick = ()=> openClient(parseInt(b.dataset.open,10)));
}
function addClient(){
  const name=$("#newClientName").value.trim();
  const phone=normalized($("#newClientPhone").value.trim());
  const reason=$("#newClientReason").value.trim();
  if(!name) return alert(t('name'));
  const list=store.get('clients',[]);
  list.unshift({ name, phone, reason, createdAt: Date.now(), sessions: [] });
  store.set('clients', list);
  $("#newClientName").value=''; $("#newClientPhone").value=''; $("#newClientReason").value='';
  renderClients();
}
function openClient(i){
  store.set('currentClientIndex', i);
  const c = currentClient();
  $("#currentClient").textContent = c ? `${c.name}` : '';
  $("#notes").value = '';
  $("#analysis").textContent = '';
  $("#player").src = '';
  window._lastBlob = null; window._rec = null;
  stateResetTimer();
  nav('session');
}
function currentClient(){ const i=store.get('currentClientIndex'); const list=store.get('clients',[]); return (i!=null && i>=0) ? list[i] : null; }
function saveClients(list){ store.set('clients', list || store.get('clients',[])); }
function pushSession(c, payload){
  c.sessions = c.sessions || [];
  c.sessions.unshift(payload);
  saveClients();
  renderSessions();
}
function renderSessions(){
  const sessBox = $("#sessionList"); sessBox.innerHTML='';
  const list = store.get('clients', []); const sessions = [];
  list.forEach((c,ci)=> (c.sessions||[]).forEach(s => sessions.push({ ...s, client: c.name, ci })));
  sessions.sort((a,b)=> b.startedAt - a.startedAt);
  sessions.slice(0,20).forEach(s=>{
    const d = document.createElement('div'); d.className='p-3 rounded-xl border border-slate-200';
    const when = new Date(s.startedAt).toLocaleString();
    const title = s.title || `Session – ${s.client} – ${when}`;
    d.innerHTML = `<div class="font-medium">${title}</div><div class="text-xs text-slate-500">${when} • ${(s.durationMin||0)} min</div><pre class="mt-2 text-xs whitespace-pre-line">${s.summary||''}</pre>
    <div class="mt-2"><a class="btn btn-ghost" target="_blank" href="https://wa.me/${normalized(s.phone||'')}?text=${encodeURIComponent(s.tasks||s.summary||'')}">${t('sendTasks')}</a></div>`;
    sessBox.appendChild(d);
  });
}

// Timer / Recording
let timerInt = null; let sec = 0;
function stateResetTimer(){ clearInterval(timerInt); timerInt=null; sec=0; $("#timer").textContent='00:00'; }
function updateTimerUI(){ const m=Math.floor(sec/60), s=sec%60; $("#timer").textContent = (m<10?'0':'')+m+':'+(s<10?'0':'')+s; }
function playBeep(){ const a = new Audio('/assets/beep.wav'); a.play().catch(()=>{}); }
async function vcheck(){
  const out=[];
  try{
    const perm = await navigator.permissions.query({name:'microphone'}).then(r=>r.state).catch(()=> 'unknown');
    out.push(`${t('mic')}: ${perm}`);
  }catch(e){ out.push(`${t('mic')}: ?`); }
  if(navigator.storage && navigator.storage.estimate){ const est=await navigator.storage.estimate(); const free = Math.round((est.quota-est.usage)/1048576); out.push(`${t('storage')}: ~${free} MB`); }
  out.push(`${t('online')}: `+(navigator.onLine?'yes':'no'));
  $("#vcheckOut").textContent = out.join(' • ');
}
function askConsent(){
  const m=$("#consentModal"); m.classList.add('open');
  $("#consentChk").checked=false; $("#consentOk").setAttribute('disabled','true');
  $("#consentChk").onchange=()=> $("#consentOk").toggleAttribute('disabled', !$("#consentChk").checked);
  $("#consentCancel").onclick=()=> m.classList.remove('open');
  $("#consentOk").onclick=()=>{ m.classList.remove('open'); $("#btnRecord").removeAttribute('disabled'); };
}
async function startRecording(){
  try{
    const stream = await navigator.mediaDevices.getUserMedia({ audio:true });
    const rec = new MediaRecorder(stream); window._rec = rec;
    const chunks=[]; const startedAt = Date.now(); sec=0; updateTimerUI();
    const sub = store.get('subscription') || { plan:'free' };
    const beepOn = store.get('beep55', true); $("#beepToggle").checked = beepOn;
    timerInt = setInterval(()=>{
      sec++; updateTimerUI();
      if(sec===55*60 && beepOn) playBeep();
      if(sec>=65*60){ stopRecording(true); }
    }, 1000);
    rec.ondataavailable = e => chunks.push(e.data);
    rec.onstop = ()=>{
      clearInterval(timerInt); timerInt=null;
      const blob = new Blob(chunks, { type:'audio/webm' }); window._lastBlob = blob;
      $("#player").src = URL.createObjectURL(blob);
      if(PLANS[sub.plan].minutes!=null){
        const used = store.get('usageMinutes',0);
        const addMin = Math.min(Math.round((Date.now()-startedAt)/60000), 65);
        store.set('usageMinutes', used + addMin);
      } else {
        const usedSess = store.get('usageSessions',0);
        store.set('usageSessions', usedSess + 1);
      }
      updateUsage();
    };
    rec.start(); $("#btnRecord").setAttribute('disabled','true'); $("#btnStop").removeAttribute('disabled');
  } catch(e){ alert(t('micDenied')); }
}
function stopRecording(auto=false){
  if(window._rec && window._rec.state!=='inactive'){ window._rec.stop(); }
  $("#btnRecord").removeAttribute('disabled'); $("#btnStop").setAttribute('disabled','true');
}

// Upload helpers to Drive
async function uploadToDrive(blob, name, mime){
  const tokens = store.get('googleTokens');
  if(!tokens?.access_token) return { ok:false, error:'Connect Google first' };
  const res = await fetch('/.netlify/functions/drive-upload?name='+encodeURIComponent(name), { method:'POST', headers:{ 'Authorization':'Bearer '+tokens.access_token, 'X-Refresh-Token':tokens.refresh_token||'', 'X-File-Mime': mime||'application/octet-stream' }, body: blob });
  const out = await res.json().catch(()=>({}));
  return { ok: res.ok, out, error: out.error };
}

// Transcribe & Analyze
async function transcribeBlob(blob){
  const r = await fetch('/.netlify/functions/transcribe', { method:'POST', body: blob });
  const j = await r.json(); if(!r.ok) throw new Error(j.error||'transcribe failed');
  return j.text || '';
}
async function analyzeText(text, lang){
  const r = await fetch('/.netlify/functions/summarize', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ text, language: lang||document.documentElement.lang||'en' }) });
  const j = await r.json(); if(!r.ok) throw new Error(j.error||'ai failed');
  return j.summary || '';
}

async function saveAndAnalyze(){
  const c = currentClient(); if(!c) return alert('Select a client first.');
  const blob = window._lastBlob;
  if(!blob){ if(!confirm('No audio found. Save notes only?')) return; }
  if(blob){
    const fileName = `Session-${new Date().toISOString().replace(/[:.]/g,'-')}.webm`;
    const up = await uploadToDrive(blob, fileName, 'audio/webm');
    if(!up.ok) console.warn('Drive upload failed:', up.error);
  }
  let text = $("#notes").value.trim();
  if(blob){
    try{ $("#analysis").textContent = t('autoSentToAI'); const tr = await transcribeBlob(blob); $("#notes").value = tr; text = tr; }catch(e){ alert('Transcription error.'); }
  }
  let summary=''; try{ summary = await analyzeText(text); $("#analysis").textContent = summary; alert(t('aiReady')); } catch(e){ alert('AI error.'); }
  const c2 = currentClient(); // refresh
  const title = t('sessionTitle').replace('{name}', c2.name).replace('{date}', new Date().toLocaleString());
  const payload = { id:'S'+Date.now(), title, startedAt: Date.now(), durationMin: Math.round(sec/60), notes: text, summary, phone: c2.phone };
  const list = store.get('clients',[]); list[store.get('currentClientIndex')] = {...c2, sessions:[payload, ...(c2.sessions||[])]}; store.set('clients', list);
  nav('dashboard'); renderClients(); renderSessions();
}
function deleteRecording(){
  if(!confirm(t('deleteConfirm'))) return;
  if(!confirm(t('deleteConfirm2'))) return;
  window._lastBlob=null; $("#player").src=''; stateResetTimer();
}

// Document / Photo uploads (to Drive)
function bindFileInputs(){
  $("#docInput").addEventListener('change', async (e)=>{
    const f = e.target.files[0]; if(!f) return;
    const c = currentClient(); if(!c) return alert('Select a client first.');
    const up = await uploadToDrive(f, `${c.name}-${Date.now()}-${f.name}`, f.type||'application/octet-stream');
    alert(up.ok ? 'Uploaded to Drive ✅' : ('Upload failed: '+(up.error||'')));
    e.target.value = '';
  });
  $("#photoInput").addEventListener('change', async (e)=>{
    const f = e.target.files[0]; if(!f) return;
    const c = currentClient(); if(!c) return alert('Select a client first.');
    const up = await uploadToDrive(f, `${c.name}-${Date.now()}-photo.${(f.type||'image/jpeg').split('/')[1]||'jpg'}`, f.type||'image/jpeg');
    alert(up.ok ? 'Photo uploaded ✅' : ('Upload failed: '+(up.error||'')));
    e.target.value = '';
  });
}

// Calendar
async function checkBusy(){
  const tokens=store.get('googleTokens'); if(!tokens?.access_token) return alert('Connect Google first.');
  const dt=$("#calDate").value; const dur=parseInt($("#calDuration").value||'60',10);
  if(!dt) return alert('Select date/time.');
  const res=await fetch('/.netlify/functions/calendar-freebusy',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+tokens.access_token,'X-Refresh-Token':tokens.refresh_token||''},body: JSON.stringify({ start: dt, durationMin: dur }) });
  const out=await res.json(); $("#calResult").textContent = res.ok ? (out.free ? t('available')+' ✅' : t('busy')+' ❌') : ('Error: '+(out.error||''));
}
async function createEvent(){
  const tokens=store.get('googleTokens'); if(!tokens?.access_token) return alert('Connect Google first.');
  const c=currentClient(); if(!c) return alert('Select a client first.');
  const dt=$("#calDate").value; const dur=parseInt($("#calDuration").value||'60',10);
  const res=await fetch('/.netlify/functions/calendar-create',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+tokens.access_token,'X-Refresh-Token':tokens.refresh_token||''},body: JSON.stringify({ start: dt, durationMin: dur, summary: 'Session with '+c.name, description: c.reason||'' }) });
  const out=await res.json(); $("#calResult").textContent = res.ok ? t('eventCreated')+' ✅' : ('Error: '+(out.error||''));
}

// Init
function init(){
  $$('[data-nav]').forEach(b=> b.onclick = ()=> nav(b.dataset.nav));
  $("#btnLogin").onclick = loginGoogle;
  $("#btnAuthGoogle").onclick = loginGoogle;
  $("#btnLogout").onclick = logoutGoogle;
  $("#btnVCheck").onclick = vcheck;
  $("#btnConsent").onclick = askConsent;
  $("#btnRecord").onclick = startRecording;
  $("#btnStop").onclick = ()=> stopRecording(false);
  $("#btnTranscribe").onclick = async ()=>{
    if(!window._lastBlob) return alert('Record first.');
    try{ const tr = await transcribeBlob(window._lastBlob); $("#notes").value = tr; }catch(e){ alert('Transcription error.'); }
  };
  $("#btnSaveAnalyze").onclick = saveAndAnalyze;
  $("#btnDelete").onclick = deleteRecording;
  $("#addClient").onclick = addClient;
  $("#clientSearch").oninput = renderClients;
  $("#beepToggle").checked = store.get('beep55', true);
  $("#beepToggle").onchange = ()=> store.set('beep55', $("#beepToggle").checked);
  loadI18n().then(()=>{ const saved = store.get('lang') || 'en'; $("#lang").value=saved; $("#lang").onchange=()=>{ store.set('lang', $("#lang").value); applyLang($("#lang").value); }; });
  loadConfig(); bindPlans(); bindFileInputs();
  updateLoginState();
  renderClients();
  renderSessions();
  gate();
}
window.addEventListener('DOMContentLoaded', init);
