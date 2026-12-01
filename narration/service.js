import {paragraphs} from './paragraphs.js';

export async function narrate(request,env,ctx) {
  const url = new URL(request.url);
  const param = url.searchParams;
  const book = param.get('book');
  const voice = {male:'hcm-minhquan',female:'hcm-diemmy'}[param.get('voice')];
  if (!['GET','POST'].includes(request.method) || !['male','female'].includes(param.get('voice')) ||
      !/^[0-9a-f-]{36}$/i.test(book || '') ||
      !['chapter','part'].every(k => /^\d{1,6}$/.test(param.get(k) || '')))
    return new Response('Chỉ hỗ trợ nghe chương đã xuất bản.',{status:400});
  if (!env.VIETTEL_TTS_TOKEN) return new Response('Quản trị viên cần cấu hình VIETTEL_TTS_TOKEN để bật giọng đọc.',{status:503});
  const key = env.SUPABASE_SECRET_KEY;
  const headers = {apikey:key};
  if (!key.startsWith('sb_secret_')) headers.Authorization = 'Bearer '+key;
  const source = await fetch(env.SUPABASE_URL.replace(/\/$/,'')+'/rest/v1/vcl_books?id=eq.'+book+
    '&published=eq.true&archived=eq.false&select=data->chapters',{headers});
  if (!source.ok) throw Error();
  const rows = await source.json();
  const chapter = rows[0]?.chapters?.[Number(param.get('chapter'))]?.text || '';
  let text;
  if (request.method === 'POST') {
    text = (await request.text()).trim();
    const compact = value => value.normalize('NFD').replace(/[\s\u200b\ufeff*]/gu,'');
    if (!text || text.length > 6000 || !compact(text) || !compact(chapter).includes(compact(text)))
      return new Response('Nội dung trang đã thay đổi. Hãy mở lại chương.',{status:409});
  } else {
    text = paragraphs(chapter)[Number(param.get('part'))];
  }
  if (!text) return new Response('Chưa có nội dung đọc cho đoạn này.',{status:404});
  const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(voice+'|'+text));
  const hash = Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  const cacheKey = new Request(url.origin+'/internal-audio/'+hash);
  const cache = caches.default;
  const cached = await cache.match(cacheKey);
  if (cached) return cached;
  const audio = await fetch('https://viettelai.vn/tts/speech_synthesis',{
    method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(55000),
    body:JSON.stringify({text,voice,speed:1,tts_return_option:3,token:env.VIETTEL_TTS_TOKEN,without_filter:false})
  });
  if (!audio.ok || /json|text\//i.test(audio.headers.get('content-type') || ''))
    return new Response('Dịch vụ giọng đọc chưa sẵn sàng. Vui lòng kiểm tra token và hạn mức Viettel AI.',{status:502});
  const output = new Response(audio.body,{headers:{'Content-Type':'audio/mpeg','Cache-Control':'public, max-age=86400'}});
  ctx.waitUntil(cache.put(cacheKey,output.clone()));
  return output;
}
