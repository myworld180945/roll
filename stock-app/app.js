const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n).toLocaleString('th-TH',{maximumFractionDigits:3});
const date=d=>new Date(d).toLocaleString('th-TH',{timeZone:'Asia/Bangkok',dateStyle:'medium',timeStyle:'short'});
let current=null, timer;
const drafts=new Map();
function notice(s){$('notice').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('notice').textContent='',4500)}
async function api(action,data={}){
  const res=await fetch('/api/stock',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,data,...(action==='login'?{password:data.password}:{})})});
  const body=await res.json();
  if(!res.ok){if(res.status===401 && action!=='login') showLogin();throw Error(body.error||'เกิดข้อผิดพลาด')}
  return body.result;
}
function showLogin(){current=null;$('login').hidden=false;$('workspace').hidden=true;$('logout').hidden=true}
function showHome(){current=null;$('login').hidden=true;$('workspace').hidden=false;$('logout').hidden=false;$('home').hidden=false;$('detail').hidden=true}
async function home(){
  const runs=await api('list');showHome();
  $('runs').innerHTML=runs.length?runs.map(r=>'<div class="run"><div><strong>'+esc(r.title)+'</strong><small>'+date(r.created_at)+' · '+esc(r.operator_name)+'</small><span class="badge">'+(r.status==='closed'?'ปิดรอบแล้ว':'กำลังนับ')+'</span> '+fmt(r.counted)+' / '+fmt(r.total)+' รายการ · ต่าง '+fmt(r.differences)+'</div><button class="ghost" data-id="'+esc(r.id)+'">ดูรอบ</button></div>').join(''):'ยังไม่มีรอบนับ';
}
async function detail(id){
  current=await api('detail',{id});drafts.clear();$('home').hidden=true;$('detail').hidden=false;
  $('search').value='';$('filter').value='all';render();
}
function render(){
  const {run,lines}=current, counted=lines.filter(l=>l.actual_qty!==null).length, diffs=lines.filter(l=>l.actual_qty!==null && Number(l.actual_qty)!==Number(l.system_qty)).length;
  $('runHead').innerHTML='<p class="eyebrow">COUNT SESSION</p><h2>'+esc(run.title)+'</h2><p class="muted">'+esc(run.operator_name)+' · '+date(run.created_at)+'</p><div class="stats"><span>นับแล้ว '+fmt(counted)+' / '+fmt(lines.length)+'</span><span>ยอดต่าง '+fmt(diffs)+'</span><span>'+(run.status==='closed'?'ปิดรอบแล้ว':'กำลังนับ')+'</span></div>';
  $('close').hidden=run.status==='closed';
  const q=$('search').value.toLowerCase().trim(), f=$('filter').value;
  const items=lines.filter(l=>{
    const pending=l.actual_qty===null, diff=!pending && Number(l.actual_qty)!==Number(l.system_qty);
    return (l.code+' '+l.name).toLowerCase().includes(q) && (f==='all'||(f==='pending'&&pending)||(f==='diff'&&diff)||(f==='match'&&!pending&&!diff));
  });
  $('lines').innerHTML=items.map(l=>{
    const d=l.actual_qty===null?null:Number(l.actual_qty)-Number(l.system_qty), locked=run.status==='closed';
    return '<tr data-code="'+esc(l.code)+'"><td><strong>'+esc(l.code)+'</strong><small>'+esc(l.name)+'</small></td><td>'+fmt(l.system_qty)+' <small>'+esc(l.unit)+'</small></td><td>'+(locked?(l.actual_qty===null?'—':fmt(l.actual_qty)):'<input aria-label="ยอดจริง" type="number" min="0" step="0.001" value="'+esc(drafts.get(l.code)?.actual ?? l.actual_qty)+'">')+'</td><td class="'+(d===null||d===0?'':d>0?'positive':'negative')+'">'+(d===null?'—':(d>0?'+':'')+fmt(d))+'</td><td>'+(locked?esc(l.note):'<input class="note" aria-label="หมายเหตุ" maxlength="1000" value="'+esc(drafts.get(l.code)?.note ?? l.note)+'">')+'</td><td>'+(locked?'':'<button class="save">บันทึก</button>')+'</td></tr>';
  }).join('') || '<tr><td colspan="6">ไม่พบรายการ</td></tr>';
}
$('lines').addEventListener('input',e=>{
  const row=e.target.closest('tr[data-code]');if(!row)return;
  drafts.set(row.dataset.code,{actual:row.querySelector('[type=number]').value,note:row.querySelector('.note').value});
});
$('lines').addEventListener('click',async e=>{
  if(!e.target.matches('.save'))return;
  const button=e.target,row=button.closest('tr'), l=current.lines.find(x=>x.code===row.dataset.code), input=row.querySelector('[type=number]'), note=row.querySelector('.note').value;
  if(!input.reportValidity())return;
  const actual=input.value===''?null:Number(input.value);
  button.disabled=true;
  try{const r=await api('save',{id:current.run.id,code:l.code,actual,note,revision:l.revision});l.actual_qty=actual;l.note=note;l.revision=r.revision;drafts.delete(l.code);render();notice('บันทึกแล้ว')}
  catch(err){notice(err.message);button.disabled=false}
});
$('loginForm').onsubmit=async e=>{e.preventDefault();try{await api('login',{password:$('password').value});$('password').value='';await home()}catch(err){notice(err.message)}};
$('newForm').onsubmit=async e=>{e.preventDefault();try{const r=await api('create',{title:$('title').value,operator:$('operator').value});e.target.reset();await detail(r.id)}catch(err){notice(err.message)}};
$('runs').onclick=async e=>{if(e.target.dataset.id)try{await detail(e.target.dataset.id)}catch(err){notice(err.message)}};
$('back').onclick=()=>{if(drafts.size&&!confirm('มีรายการที่ยังไม่บันทึก ต้องการออกหรือไม่?'))return;drafts.clear();home().catch(e=>notice(e.message))};
$('search').oninput=()=>current&&render();$('filter').onchange=()=>current&&render();
$('close').onclick=async()=>{if(drafts.size){notice('กรุณาบันทึกรายการที่แก้ไขก่อนปิดรอบ');return}if(!confirm('ยืนยันปิดรอบ? เมื่อปิดแล้วจะแก้ไขไม่ได้'))return;try{await api('close',{id:current.run.id});await detail(current.run.id);notice('ปิดรอบแล้ว')}catch(e){notice(e.message)}};
$('logout').onclick=async()=>{try{await api('logout');showLogin()}catch(e){notice(e.message)}};
$('export').onclick=()=>{
  const rows=[['รหัส','สินค้า','หน่วย','ยอดระบบ','ยอดจริง','ผลต่าง','หมายเหตุ'],...current.lines.map(l=>[l.code,l.name,l.unit,l.system_qty,l.actual_qty,l.actual_qty===null?'':Number(l.actual_qty)-Number(l.system_qty),l.note])];
  const csv='\ufeff'+rows.map(row=>row.map(v=>{let s=String(v??'');if(/^[=+@\t\r]/.test(s)||/^-\D/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='stock-'+current.run.id+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
home().catch(()=>showLogin());
function parseCsv(text){
  text=text.replace(/^\uFEFF/,'');const rows=[];let row=[],field='',quoted=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){if(c==='"' && text[i+1]==='"'){field+='"';i++}else if(c==='"')quoted=false;else field+=c}
    else if(c==='"' && field==='')quoted=true;
    else if(c===','){row.push(field);field=''}
    else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(field);if(row.some(x=>x!==''))rows.push(row);row=[];field=''}
    else field+=c;
  }
  if(quoted)throw Error('CSV มีเครื่องหมายคำพูดไม่ครบ');
  row.push(field);if(row.some(x=>x!==''))rows.push(row);return rows;
}
$('importForm').onsubmit=async e=>{
  e.preventDefault();
  try{
    const file=$('csv').files[0];if(!file||file.size>5000000)throw Error('ไฟล์ใหญ่เกิน 5 MB');
    const [header,...lines]=parseCsv(await file.text());
    if(!header||header.join(',')!=='code,name,unit,system')throw Error('หัวคอลัมน์ต้องเป็น code,name,unit,system');
    if(!lines.length||lines.length>5000)throw Error('จำนวนรายการไม่ถูกต้อง');
    const seen=new Set(),rows=lines.map(([code,name,unit,system,...extra])=>{
      if(extra.length||!code?.trim()||!name?.trim()||!unit?.trim()||!system?.trim()||!Number.isFinite(Number(system))||Number(system)<0||seen.has(code.trim()))throw Error('พบข้อมูลไม่ครบหรือรหัสซ้ำ');
      seen.add(code.trim());return {code:code.trim(),name:name.trim(),unit:unit.trim(),system:Number(system)};
    });
    if(!confirm('นำเข้า '+rows.length+' รายการ? รหัสเดิมจะถูกปรับยอดระบบ'))return;
    const r=await api('catalog',{rows});notice('อัปเดต '+r.updated+' รายการแล้ว');e.target.reset();
  }catch(err){notice(err.message)}
};
window.addEventListener('beforeunload',e=>{if(drafts.size){e.preventDefault();e.returnValue=''}});
