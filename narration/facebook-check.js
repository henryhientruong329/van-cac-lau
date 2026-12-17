async function query(url, headers, ms, options={}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url,{...options,headers,signal:ctrl.signal,redirect:'manual'});
    let data;
    try { data=await res.json(); } catch { if(ctrl.signal.aborted) throw Error('timeout'); }
    return {ok:res.ok,status:res.status,data};
  } catch { throw Error(ctrl.signal.aborted?'timeout':'network'); }
  finally { clearTimeout(timer); }
}
export async function checkPage(request, env, pageId) {
  const reply = (message, ok = false, status = 200) =>
    Response.json({message,ok}, {status,headers:{'Cache-Control':'private, no-store'}});
  const authorization = request.headers.get('Authorization') || '';
  const apikey = request.headers.get('apikey') || '';
  if (request.method !== 'POST' || !/^Bearer eyJ[\w.-]+$/.test(authorization) || !apikey)
    return reply('Vui lòng đăng nhập lại.',false,401);
  const base=String(env.SUPABASE_URL||'').trim().replace(/\/+$/,'');
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base))
    return reply('Kiểm tra SUPABASE_URL trong Cloudflare.',false,503);
  try {
    const admin=await query(base+'/rest/v1/rpc/vcl_is_admin',
      {authorization,apikey,'Content-Type':'application/json'},9000,{method:'POST',body:'{}'});
    if (admin.status===401) return reply('Supabase 401 · Đăng nhập lại và kiểm tra khóa công khai.',false,401);
    if (!admin.ok) return reply('Supabase · vcl_is_admin · HTTP '+admin.status,false,502);
    if (typeof admin.data!=='boolean') return reply('Supabase trả về dữ liệu không hợp lệ.',false,502);
    if (!admin.data) return reply('Cần quyền quản trị viên.',false,403);
  } catch(e) { return reply(e.message==='timeout'?'Supabase quá thời gian chờ.':'Worker không kết nối được với Supabase.',false,503); }
  if (env.FACEBOOK_PAGE_ID !== pageId) return reply('Kiểm tra FACEBOOK_PAGE_ID trong Cloudflare.');
  if (!env.FACEBOOK_PAGE_ACCESS_TOKEN) return reply('Thiếu FACEBOOK_PAGE_ACCESS_TOKEN trong Cloudflare.');
  try {
    const response = await query('https://graph.facebook.com/v27.0/me?fields=id,name',{
      Authorization:'Bearer '+env.FACEBOOK_PAGE_ACCESS_TOKEN
    },10000);
    const page = response.data || {};
    if (!response.ok) return reply(page.error?.code===190 ? 'Meta từ chối mã truy cập (190). Hãy thay mã Trang.' :
      'Meta chưa xác nhận kết nối. HTTP '+response.status+' · Mã '+Number(page.error?.code||0));
    if (page.id !== pageId) return reply('Mã truy cập không khớp với Trang Văn Các Lầu.');
    return reply(page.name+' · '+pageId,true);
  } catch { return reply('Chưa kết nối được với Meta. Hãy thử lại.'); }
}
