import { createHmac, timingSafeEqual } from 'node:crypto';

function equal(a,b) {
  const x=Buffer.from(String(a)), y=Buffer.from(String(b));
  return x.length===y.length && timingSafeEqual(x,y);
}
function signature(value) {
  return createHmac('sha256',process.env.SESSION_SECRET).update(value).digest('base64url');
}
function sessionValid(req) {
  const cookie=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('stock_session='))?.slice(14);
  if (!cookie) return false;
  const [expiry, sig, extra]=cookie.split('.');
  return !extra && !!expiry && /^\d+$/.test(expiry) && Number(expiry)>Date.now() && equal(sig||'',signature(expiry));
}
function cookie(value,age) {
  return 'stock_session='+value+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+age;
}
export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(req.method!=='POST') return res.status(405).json({error:'Method not allowed'});
  if(!process.env.APP_PASSWORD || !process.env.SESSION_SECRET || !process.env.DB_ACCESS_TOKEN || !process.env.SUPABASE_URL || !process.env.SUPABASE_KEY)
    return res.status(503).json({error:'ระบบยังตั้งค่าไม่ครบ'});
  const origin=req.headers.origin;
  try {
    if(!origin || new URL(origin).host!==req.headers.host) return res.status(403).json({error:'Invalid origin'});
  } catch { return res.status(403).json({error:'Invalid origin'}); }
  const body=typeof req.body==='object' && req.body!==null ? req.body : {};
  const action=body.action;
  if(action==='login') {
    if(typeof body.password!=='string' || !equal(body.password,process.env.APP_PASSWORD))
      return res.status(401).json({error:'รหัสผ่านไม่ถูกต้อง'});
    const expiry=String(Date.now()+8*60*60*1000);
    res.setHeader('Set-Cookie',cookie(expiry+'.'+signature(expiry),28800));
    return res.status(200).json({ok:true});
  }
  if(!sessionValid(req)) return res.status(401).json({error:'กรุณาเข้าสู่ระบบ'});
  if(action==='logout') {
    res.setHeader('Set-Cookie',cookie('',0));
    return res.status(200).json({ok:true});
  }
  if(!['list','create','detail','save','close','catalog','products'].includes(action)) return res.status(400).json({error:'คำสั่งไม่ถูกต้อง'});
  const data=body.data && typeof body.data==='object' ? body.data : {};
  try {
    const catalog=action==='catalog';
    const response=await fetch(process.env.SUPABASE_URL+'/rest/v1/rpc/'+(action==='products'?'inventory_products':catalog?'inventory_catalog':'inventory_action'),{
      method:'POST',headers:{apikey:process.env.SUPABASE_KEY,'Content-Type':'application/json'},
      body:JSON.stringify(action==='products'?{p_token:process.env.DB_ACCESS_TOKEN}:catalog?{p_token:process.env.DB_ACCESS_TOKEN,p_rows:data.rows}:{p_token:process.env.DB_ACCESS_TOKEN,p_action:action,p_data:data})
    });
    const result=await response.json();
    if(!response.ok) {
      const msg=String(result.message||'');
      const known=['Conflict: reload this item','Run is closed','Count all items before closing','Invalid quantity','Invalid title or operator','Note too long','Run not found'];
      const translations=['ข้อมูลถูกแก้ไขแล้ว กรุณาโหลดใหม่','รอบนี้ปิดแล้ว','กรุณานับให้ครบก่อนปิดรอบ','จำนวนไม่ถูกต้อง','กรุณาระบุชื่อรอบและผู้นับ','หมายเหตุยาวเกินไป','ไม่พบรอบนับ'];
      const i=known.indexOf(msg);
      return res.status(400).json({error:i>=0?translations[i]:'บันทึกไม่สำเร็จ กรุณาตรวจสอบข้อมูล'});
    }
    return res.status(200).json({result});
  } catch { return res.status(502).json({error:'ติดต่อฐานข้อมูลไม่ได้ กรุณาลองอีกครั้ง'}); }
}
