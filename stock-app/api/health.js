export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='GET') return res.status(405).json({ok:false});
  const {SUPABASE_URL,SUPABASE_KEY,DB_ACCESS_TOKEN,APP_PASSWORD,SESSION_SECRET}=process.env;
  if(!SUPABASE_URL||!SUPABASE_KEY||!DB_ACCESS_TOKEN||!APP_PASSWORD||!SESSION_SECRET)
    return res.status(503).json({ok:false});
  try {
    const response=await fetch(SUPABASE_URL+'/rest/v1/rpc/inventory_action',{
      method:'POST',headers:{apikey:SUPABASE_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({p_token:DB_ACCESS_TOKEN,p_action:'list',p_data:{}})
    });
    if(!response.ok) return res.status(503).json({ok:false});
    const data=await response.json();
    return res.status(Array.isArray(data)?200:503).json({ok:Array.isArray(data)});
  } catch { return res.status(503).json({ok:false}); }
}
