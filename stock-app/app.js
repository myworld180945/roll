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
let catalog=[], category='ทั้งหมด', query='', limit=12;
const cats=['ทั้งหมด','ไม้ผนัง','ไม้พื้น','ระแนง','ฝ้า','อื่น ๆ'];
const icons={
 'ทั้งหมด':'<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="15" y="3" width="8" height="8" rx="2"/><rect x="3" y="15" width="8" height="8" rx="2"/><rect x="15" y="15" width="8" height="8" rx="2"/>',
 'ไม้ผนัง':'<rect x="3" y="4" width="20" height="18" rx="2"/><path d="M8 4v18m5-18v18m5-18v18"/>',
 'ไม้พื้น':'<path d="m2 15 11-9 11 9-11 8zM6 12l11 8m-7-12 11 8"/>',
 'ระแนง':'<path d="M4 4v18m6-18v18m6-18v18m6-18v18" stroke-width="3"/>',
 'ฝ้า':'<path d="M2 9 13 3l11 6-11 7zM2 9v5l11 7 11-7V9M8 6l11 7m-6-10 11 6"/>',
 'อื่น ๆ':'<circle cx="5" cy="13" r="2"/><circle cx="13" cy="13" r="2"/><circle cx="21" cy="13" r="2"/>'
};
function group(name){
 if(name.includes('ระแนง'))return 'ระแนง';
 if(name.includes('พื้น'))return 'ไม้พื้น';
 if(name.includes('ฝ้า'))return 'ฝ้า';
 if(name.includes('ผนัง'))return 'ไม้ผนัง';
 return 'อื่น ๆ';
}
let artId=0;
function wood(name){
 const id='w'+(++artId);
 const colors=name.includes('วอลนัท')||name.includes('Walnut')?['#9a6246','#623c2b']:name.includes('มอคค่า')||name.includes('Mocha')?['#98715c','#624938']:name.includes('โอ๊ค')||name.includes('Oak')?['#c6b199','#947e67']:name.includes('ขาว')||name.includes('White')?['#f5eee3','#c8bcae']:['#d0a06e','#98603c'];
 let planks='';
 for(let j=0;j<3;j++){
  const y=22+j*24;
  let grain='';
  for(let k=0;k<6;k++){let gy=y+3+k*3;grain+='<path d="M25 '+gy+' Q70 '+(gy-4)+' 110 '+gy+' T207 '+gy+' T240 '+gy+'" stroke="'+(k%2?colors[0]:colors[1])+'" stroke-width="1" opacity=".65"/>'}
  planks+='<path d="M29 '+(y+19)+'h205v5H29z" fill="'+colors[1]+'"/><rect x="29" y="'+y+'" width="205" height="20" rx="2" fill="url(#'+id+')"/><g clip-path="url(#'+id+'c'+j+')">'+grain+'</g><defs><clipPath id="'+id+'c'+j+'"><rect x="29" y="'+y+'" width="205" height="20" rx="2"/></clipPath></defs>';
 }
 return '<svg class="wood-swatch" viewBox="0 0 270 122" aria-hidden="true"><defs><linearGradient id="'+id+'" x2="0" y2="1"><stop stop-color="'+colors[0]+'"/><stop offset=".55" stop-color="'+colors[1]+'"/><stop offset="1" stop-color="'+colors[0]+'"/></linearGradient></defs><ellipse cx="137" cy="103" rx="102" ry="8" fill="#54735e" opacity=".12"/><g transform="translate(4 8) rotate(-9 130 55)">'+planks+'</g></svg>';
}
function drawCatalog(){
 const filtered=catalog.filter(p=>(category==='ทั้งหมด'||group(p.name)===category)&&(p.code+' '+p.name).toLowerCase().includes(query));
 $('categories').innerHTML=cats.map(c=>'<button class="category '+(c===category?'selected':'')+'" data-category="'+esc(c)+'" aria-pressed="'+(c===category)+'"><svg viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+icons[c]+'</svg><span>'+esc(c)+'</span></button>').join('');
 $('catalogCount').textContent=fmt(filtered.length)+' รายการ';
 $('products').innerHTML=filtered.slice(0,limit).map(p=>'<article class="product-card"><div class="swatch">'+wood(p.name)+'</div><div class="product-body"><span class="product-category">'+esc(group(p.name))+'</span><h3>'+esc(p.code)+'</h3><p class="product-name">'+esc(p.name)+'</p><div class="product-qty"><span>ยอดระบบ</span><strong>'+fmt(p.system_qty)+' '+esc(p.unit)+'</strong></div></div></article>').join('')||'<p class="muted">ไม่พบสินค้า</p>';
 $('more').hidden=filtered.length<=limit;
}
function showLogin(){current=null;$('login').hidden=false;$('workspace').hidden=true;$('logout').hidden=true;$('nav').hidden=true}
function showHome(){current=null;$('login').hidden=true;$('workspace').hidden=false;$('logout').hidden=false;$('nav').hidden=false;$('home').hidden=false;$('detail').hidden=true}
async function home(){
 const [runs,products]=await Promise.all([api('list'),api('products')]);catalog=products;showHome();drawCatalog();
 $('runs').innerHTML=runs.length?runs.map(r=>'<div class="run"><div><strong>'+esc(r.title)+'</strong><small>'+date(r.created_at)+' · '+esc(r.operator_name)+'</small><span class="badge">'+(r.status==='closed'?'ปิดรอบแล้ว':'กำลังนับ')+'</span> '+fmt(r.counted)+' / '+fmt(r.total)+' รายการ · ต่าง '+fmt(r.differences)+'</div><button class="outline" data-id="'+esc(r.id)+'">ดูรอบ</button></div>').join(''):'<p class="muted">ยังไม่มีรอบนับ</p>';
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
    const draft=drafts.get(l.code), actual=draft?.actual ?? l.actual_qty, note=draft?.note ?? l.note;
    return '<article class="product-card count-card" data-code="'+esc(l.code)+'"><div class="swatch">'+wood(l.name)+'</div><div class="product-body"><span class="product-category">'+esc(group(l.name))+'</span><h3>'+esc(l.code)+'</h3><p class="product-name">'+esc(l.name)+'</p><div class="product-qty"><span>ยอดระบบ</span><strong>'+fmt(l.system_qty)+' '+esc(l.unit)+'</strong></div><div class="difference '+(d===null||d===0?'':d>0?'positive':'negative')+'">ผลต่าง '+(d===null?'—':(d>0?'+':'')+fmt(d))+'</div>'+(locked?'<p>ยอดจริง '+(actual===null?'—':fmt(actual))+'</p><p>'+esc(note)+'</p>':'<label>ยอดจริง<div class="stepper"><button type="button" class="outline minus" aria-label="ลดจำนวน">−</button><input aria-label="ยอดจริง" type="number" min="0" step="0.001" value="'+esc(actual)+'"><button type="button" class="outline plus" aria-label="เพิ่มจำนวน">+</button></div></label><label>หมายเหตุ<input class="note" maxlength="1000" value="'+esc(note)+'"></label><button class="save">บันทึก</button>')+'</div></article>';
  }).join('') || '<p class="muted">ไม่พบรายการ</p>';
}
$('lines').addEventListener('input',e=>{
  const row=e.target.closest('.count-card[data-code]');if(!row)return;
  drafts.set(row.dataset.code,{actual:row.querySelector('[type=number]').value,note:row.querySelector('.note').value});
});
$('lines').addEventListener('click',async e=>{
  if(e.target.matches('.plus,.minus')){
    const input=e.target.closest('.count-card').querySelector('[type=number]');
    const next=Math.max(0,(Number(input.value)||0)+(e.target.matches('.plus')?1:-1));
    input.value=String(Math.round(next*1000)/1000);input.dispatchEvent(new Event('input',{bubbles:true}));return;
  }
  if(!e.target.matches('.save'))return;
  const button=e.target,row=button.closest('.count-card'), l=current.lines.find(x=>x.code===row.dataset.code), input=row.querySelector('[type=number]'), note=row.querySelector('.note').value;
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
$('categories').onclick=e=>{const b=e.target.closest('[data-category]');if(b){category=b.dataset.category;limit=12;drawCatalog()}};
$('catalogSearch').oninput=()=>{query=$('catalogSearch').value.toLowerCase().trim();limit=12;drawCatalog()};
$('searchForm').onsubmit=e=>{e.preventDefault();$('catalog').scrollIntoView({behavior:'smooth'})};
$('showAll').onclick=()=>{category='ทั้งหมด';query='';$('catalogSearch').value='';limit=catalog.length;drawCatalog()};
$('more').onclick=()=>{limit+=12;drawCatalog()};
document.querySelectorAll('[data-nav]').forEach(b=>b.onclick=async()=>{
 if(drafts.size&&!confirm('มีรายการที่ยังไม่บันทึก ต้องการออกหรือไม่?'))return;
 if(current){drafts.clear();try{await home()}catch(e){notice(e.message);return}}
 $(b.dataset.nav).scrollIntoView({behavior:'smooth'});
});
$('brand').onclick=async e=>{e.preventDefault();if(!$('workspace').hidden)document.querySelector('[data-nav=overview]').click()};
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
