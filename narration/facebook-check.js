export async function checkPage(request, env, pageId) {
  const reply = (message, ok = false, status = 200) =>
    Response.json({message,ok}, {status,headers:{'Cache-Control':'private, no-store'}});
  const authorization = request.headers.get('Authorization') || '';
  const apikey = request.headers.get('apikey') || '';
  if (request.method !== 'POST' || !/^Bearer eyJ[\w.-]+$/.test(authorization) || !apikey)
    return reply('Vui lòng đăng nhập lại.',false,401);
  try {
    const admin = await fetch(env.SUPABASE_URL.replace(/\/$/,'')+'/rest/v1/rpc/vcl_is_admin',{
      method:'POST',headers:{authorization,apikey,'Content-Type':'application/json'},
      body:'{}',signal:AbortSignal.timeout(8000),redirect:'error'
    });
    if (!admin.ok || await admin.json() !== true) return reply('Cần quyền quản trị viên.',false,403);
  } catch { return reply('Chưa xác minh được tài khoản Supabase.',false,503); }
  if (env.FACEBOOK_PAGE_ID !== pageId) return reply('Kiểm tra FACEBOOK_PAGE_ID trong Cloudflare.');
  if (!env.FACEBOOK_PAGE_ACCESS_TOKEN) return reply('Thiếu FACEBOOK_PAGE_ACCESS_TOKEN trong Cloudflare.');
  try {
    const response = await fetch('https://graph.facebook.com/v27.0/me?fields=id,name',{
      headers:{Authorization:'Bearer '+env.FACEBOOK_PAGE_ACCESS_TOKEN},signal:AbortSignal.timeout(10000),redirect:'error'
    });
    const page = await response.json();
    if (!response.ok) return reply(page.error?.code===190 ? 'Meta từ chối mã truy cập (190). Hãy thay mã Trang.' :
      'Meta chưa xác nhận kết nối. HTTP '+response.status+' · Mã '+Number(page.error?.code||0));
    if (page.id !== pageId) return reply('Mã truy cập không khớp với Trang Văn Các Lầu.');
    return reply(page.name+' · '+pageId,true);
  } catch { return reply('Chưa kết nối được với Meta. Hãy thử lại.'); }
}
