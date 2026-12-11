/*
  SETUP: Replace these two placeholders with your Supabase project's URL and anon/public key.
  Never put a Supabase service_role key in browser code.
*/
const SUPABASE_URL = 'https://fmfepvuwnfujqgkjnwmw.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_5LIF6gZVdv1bNyheNZjoYA_4Lm11V58';


const configured = SUPABASE_URL.startsWith('https://') && !SUPABASE_URL.includes('YOUR_') && SUPABASE_ANON_KEY && !SUPABASE_ANON_KEY.includes('YOUR_');
const $ = (id) => document.getElementById(id);
let db = null;
let currentUser = null;
let entries = [];
let chart = null;

function showMessage(id, message, isError = false) {
  const el = $(id); el.textContent = message; el.classList.toggle('error', isError);
}
function localDateTimeValue(date = new Date()) {
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16);
}
function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString([], {year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
}
function numericOrNull(id) {
  const value = $(id).value.trim();
  return value === '' ? null : Number(value);
}
function hasAnyMetric(row) {
  return row.weight_kg !== null || row.glucose_mg_dl !== null || row.systolic !== null || row.diastolic !== null || row.pulse_bpm !== null;
}
function setSignedIn(signedIn) {
  $('authPanel').classList.toggle('hidden', signedIn);
  $('appPanel').classList.toggle('hidden', !signedIn);
  $('signOutBtn').classList.toggle('hidden', !signedIn);
}

async function refreshEntries() {
  const { data, error } = await db.from('health_entries').select('*').eq('user_id', currentUser.id).order('measured_at', {ascending:false}).limit(2000);
  if (error) throw error;
  entries = data || [];
  renderSummary(); renderHistory(); renderChart();
}
function renderSummary() {
  const latest = (test) => entries.find(test);
  const w = latest(e => e.weight_kg !== null);
  const g = latest(e => e.glucose_mg_dl !== null);
  const bp = latest(e => e.systolic !== null && e.diastolic !== null);
  $('latestWeight').textContent = w ? `${Number(w.weight_kg).toFixed(1)} kg` : '—';
  $('weightDate').textContent = w ? formatDate(w.measured_at) : 'No entries yet';
  $('latestGlucose').textContent = g ? `${g.glucose_mg_dl} mg/dL` : '—';
  $('glucoseDate').textContent = g ? `${formatDate(g.measured_at)}${g.glucose_context ? ' · '+g.glucose_context : ''}` : 'No entries yet';
  $('latestBP').textContent = bp ? `${bp.systolic}/${bp.diastolic}` : '—';
  $('bpDate').textContent = bp ? `${formatDate(bp.measured_at)} mmHg` : 'No entries yet';
}
function renderHistory() {
  const body = $('historyBody'); body.replaceChildren();
  $('historyEmpty').classList.toggle('hidden', entries.length > 0);
  for (const e of entries) {
    const tr = document.createElement('tr');
    const values = [formatDate(e.measured_at), e.weight_kg == null ? '—' : `${Number(e.weight_kg).toFixed(1)} kg`, e.glucose_mg_dl == null ? '—' : `${e.glucose_mg_dl}${e.glucose_context ? ' · '+e.glucose_context : ''}`, e.systolic == null || e.diastolic == null ? '—' : `${e.systolic}/${e.diastolic}`, e.pulse_bpm == null ? '—' : e.pulse_bpm, e.notes || '—'];
    values.forEach((v, i) => { const td = document.createElement('td'); td.textContent = v; if (i === 5) td.className = 'notes'; tr.appendChild(td); });
    const action = document.createElement('td'); const del = document.createElement('button'); del.className = 'delete-btn'; del.type = 'button'; del.textContent = 'Delete'; del.setAttribute('aria-label', `Delete measurement from ${formatDate(e.measured_at)}`); del.addEventListener('click', () => deleteEntry(e.id)); action.appendChild(del); tr.appendChild(action); body.appendChild(tr);
  }
}
function chartConfig() {
  const metric = $('chartMetric').value;
  const sorted = [...entries].sort((a,b) => new Date(a.measured_at) - new Date(b.measured_at));
  const labels = sorted.map(e => new Date(e.measured_at).toLocaleDateString([], {month:'short',day:'numeric'}));
  const datasets = [];
  const common = {tension:.25, pointRadius:3, pointHoverRadius:5, spanGaps:true, borderWidth:2};
  if (metric === 'weight') datasets.push({...common,label:'Weight (kg)',data:sorted.map(e=>e.weight_kg),borderColor:'#0f766e',backgroundColor:'#0f766e22'});
  if (metric === 'glucose') datasets.push({...common,label:'Blood glucose (mg/dL)',data:sorted.map(e=>e.glucose_mg_dl),borderColor:'#b45309',backgroundColor:'#b4530922'});
  if (metric === 'bp') {
    datasets.push({...common,label:'Systolic (mmHg)',data:sorted.map(e=>e.systolic),borderColor:'#be123c',backgroundColor:'#be123c22'});
    datasets.push({...common,label:'Diastolic (mmHg)',data:sorted.map(e=>e.diastolic),borderColor:'#2563eb',backgroundColor:'#2563eb22'});
  }
  if (metric === 'pulse') datasets.push({...common,label:'Pulse (bpm)',data:sorted.map(e=>e.pulse_bpm),borderColor:'#7c3aed',backgroundColor:'#7c3aed22'});
  const hasData = datasets.some(ds => ds.data.some(v => v !== null && v !== undefined));
  return {labels,datasets,hasData};
}
function renderChart() {
  const config = chartConfig();
  $('chartEmpty').classList.toggle('hidden', config.hasData);
  if (chart) chart.destroy();
  chart = new Chart($('trendChart'), {type:'line',data:{labels:config.labels,datasets:config.datasets},options:{responsive:true,maintainAspectRatio:false,interaction:{mode:'index',intersect:false},plugins:{legend:{display:config.datasets.length>1 || $('chartMetric').value==='bp',position:'bottom'}},scales:{x:{title:{display:true,text:'Date'},ticks:{maxTicksLimit:8}},y:{beginAtZero:false,title:{display:true,text:config.datasets[0]?.label || 'Value'}}}}});
}
async function deleteEntry(id) {
  if (!confirm('Delete this measurement? This cannot be undone.')) return;
  const {error} = await db.from('health_entries').delete().eq('id',id).eq('user_id',currentUser.id);
  if (error) return showMessage('globalMessage', error.message, true);
  try { await refreshEntries(); showMessage('globalMessage','Measurement deleted.'); } catch(e) { showMessage('globalMessage',e.message,true); }
}

async function handleAuth(event, createAccount = false) {
  event?.preventDefault();
  if (!configured) return showMessage('authMessage','Setup is incomplete. Add the Supabase URL and anon key in app.js.',true);
  const email = $('email').value.trim(); const password = $('password').value;
  showMessage('authMessage', createAccount ? 'Creating account…' : 'Signing in…');
  const result = createAccount ? await db.auth.signUp({email,password}) : await db.auth.signInWithPassword({email,password});
  if (result.error) return showMessage('authMessage',result.error.message,true);
  if (createAccount && !result.data.session) return showMessage('authMessage','Account created. Check your email to confirm, then sign in.');
  showMessage('authMessage','');
}

async function init() {
  $('measuredAt').value = localDateTimeValue();
  $('setupNotice').classList.toggle('hidden', configured);
  if (!configured) {
    $('authForm').addEventListener('submit', e => { e.preventDefault(); showMessage('authMessage','Set up Supabase first; see README.md.',true); });
    $('signUpBtn').addEventListener('click', () => showMessage('authMessage','Set up Supabase first; see README.md.',true));
    return;
  }
  db = window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
  $('authForm').addEventListener('submit', e => handleAuth(e,false));
  $('signUpBtn').addEventListener('click', () => handleAuth(null,true));
  $('signOutBtn').addEventListener('click', async () => { await db.auth.signOut(); });
  $('chartMetric').addEventListener('change',renderChart);
  $('entryForm').addEventListener('reset', () => setTimeout(()=>{$('measuredAt').value=localDateTimeValue(); showMessage('entryMessage','');},0));
  $('entryForm').addEventListener('submit', async e => {
    e.preventDefault();
    const systolic = numericOrNull('systolic'), diastolic = numericOrNull('diastolic');
    if ((systolic === null) !== (diastolic === null)) return showMessage('entryMessage','Enter both systolic and diastolic values for blood pressure, or leave both blank.',true);
    const row = {user_id:currentUser.id,measured_at:new Date($('measuredAt').value).toISOString(),weight_kg:numericOrNull('weight'),glucose_mg_dl:numericOrNull('glucose'),glucose_context:$('glucoseContext').value || null,systolic,diastolic,pulse_bpm:numericOrNull('pulse'),notes:$('notes').value.trim() || null};
    if (!hasAnyMetric(row)) return showMessage('entryMessage','Enter at least one measurement before saving.',true);
    const {error} = await db.from('health_entries').insert(row);
    if (error) return showMessage('entryMessage',error.message,true);
    showMessage('entryMessage','Measurement saved.');
    $('weight').value='';$('glucose').value='';$('glucoseContext').value='';$('systolic').value='';$('diastolic').value='';$('pulse').value='';$('notes').value='';$('measuredAt').value=localDateTimeValue();
    try { await refreshEntries(); } catch(err) { showMessage('entryMessage','Saved, but refresh failed: '+err.message,true); }
  });
  $('exportBtn').addEventListener('click', () => {
    const cols = ['measured_at','weight_kg','glucose_mg_dl','glucose_context','systolic','diastolic','pulse_bpm','notes'];
    const quote = v => `"${String(v ?? '').replaceAll('"','""')}"`;
    const csv = [cols.join(','),...entries.map(e=>cols.map(k=>quote(e[k])).join(','))].join('\r\n');
    const url = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8;'})); const a=document.createElement('a');a.href=url;a.download='health-tracker-export.csv';a.click();URL.revokeObjectURL(url);
  });
  db.auth.onAuthStateChange(async (_event, session) => {
    currentUser = session?.user || null; setSignedIn(Boolean(currentUser));
    if (currentUser) { try { await refreshEntries(); showMessage('globalMessage',''); } catch(e) { showMessage('globalMessage','Could not load data: '+e.message,true); } }
    else { entries=[]; if(chart){chart.destroy();chart=null;} }
  });
  const {data} = await db.auth.getSession();
  currentUser = data.session?.user || null; setSignedIn(Boolean(currentUser));
  if (currentUser) { try { await refreshEntries(); } catch(e) { showMessage('globalMessage','Could not load data: '+e.message,true); } }
}
init();
