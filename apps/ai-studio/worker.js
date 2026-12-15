const page = /*html*/'';
const targets = ['청소년/학교/센터','청년/사회초년생/대학생','일반/기관/기업','맞춤 상담'];
const budgets = ['미정','50만원 미만','50만원 이상 ~ 300만원 미만','300만원 이상'];
const result = status => Response.json({success:status===200},{status,headers:{'Cache-Control':'no-store'}});

export async function handle(request, send = fetch) {
  const url = new URL(request.url);
  if(url.pathname === '/' && ['GET','HEAD'].includes(request.method)) {
    return new Response(request.method==='HEAD'?null:page,{headers:{
      'Content-Type':'text/html; charset=utf-8',
      'X-Robots-Tag':'noindex, nofollow',
      'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
      'X-Content-Type-Options':'nosniff'
    }});
  }
  if(url.pathname !== '/api/inquiry') return result(404);
  if(request.method!=='POST') return result(405);
  if(request.headers.get('origin')!==url.origin) return result(403);
  if(request.headers.get('content-type')?.split(';')[0]!=='application/json') return result(415);
  if(Number(request.headers.get('content-length'))>8192) return result(413);
  const raw = await request.text();
  if(raw.length>8192) return result(413);
  let data;
  try { data = JSON.parse(raw); } catch { return result(400); }
  if(data?.agreement!=='on'||!budgets.includes(data.budget)||!['0','1','2','3'].includes(data.program)) return result(400);
  const payload = {budget:data.budget,target:targets[data.program],agreement:true};
  for(const [key,max] of Object.entries({name:40,organization:80,details:1000,phoneNumber:16})) {
    const value = data[key];
    if(typeof value!=='string'||!value.trim()||value.length>max) return result(400);
    payload[key] = value.trim().replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    if(payload[key].length>1600) return result(400);
  }
  const phone = payload.phoneNumber.replace(/[ -]/g,'');
  if(!/^010\d{7,8}$/.test(phone)) return result(400);
  payload.phoneNumber = phone.replace(/^(010)(\d{3,4})(\d{4})$/,'$1-$2-$3');
  payload.details = '[Loop AI · 스테이지] '+payload.target+'\n'+payload.details;
  try {
    const response = await send('https://www.youthfinlab.com/api/education-inquiry',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
      headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)
    });
    return result(response.ok && (await response.json()).success===true ? 200 : 502);
  } catch { return result(502); }
}
export default {fetch: request=>handle(request)};
