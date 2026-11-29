// Văn Các Lầu: server-only Facebook publisher. No public publishing endpoint.
const PAGE = '1469158019612711';
function config(env) {
  if (env.FACEBOOK_PAGE_ID !== PAGE || !env.FACEBOOK_PAGE_ACCESS_TOKEN ||
      !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(env.SUPABASE_URL || '') ||
      !env.SUPABASE_SECRET_KEY || env.SUPABASE_SECRET_KEY.startsWith('sb_publishable_'))
    throw Error('Thiếu hoặc sai cấu hình Facebook/Supabase trong Cloudflare.');
}
async function rpc(env, name, body = {}) {
  const key = env.SUPABASE_SECRET_KEY;
  const headers = {'Content-Type':'application/json', apikey:key};
  if (!key.startsWith('sb_secret_')) headers.Authorization = `Bearer ${key}`;
  const res = await fetch(`${env.SUPABASE_URL.replace(/\/$/,'')}/rest/v1/rpc/${name}`, {
    method:'POST', headers, body:JSON.stringify(body), signal:AbortSignal.timeout(15000)
  });
  if (!res.ok) throw Error(`Supabase ${name}: HTTP ${res.status}`);
  return res.status === 204 ? null : res.json();
}
// Extractive summary: select representative sentences from this chapter only.
export function summarizeChapter(value) {
  const text=String(value||'').normalize('NFC').replace(/\*\*/g,'').replace(/\r\n?/g,'\n').trim();
  if(!text)return '';
  const sentences=(text.match(/[^.!?…\n]+(?:[.!?…]+[”’"']*|$)/gu)||[]).map(x=>x.trim()).filter(x=>x.length>=25);
  const candidates=sentences.length?sentences:[text.replace(/\s+/g,' ')];
  const stop=new Set('và là của có một những các đã đang sẽ thì mà với trong trên dưới đến từ cho được không cũng này đó ấy khi nhưng lại vào ra đi người nàng chàng hắn tôi ta nó họ anh cô ông bà chỉ còn như rất hơn rồi để về qua cùng phải mình'.split(' '));
  const words=s=>s.toLocaleLowerCase('vi').match(/[\p{L}\p{N}]+/gu)||[];
  const freq=new Map();
  for(const sentence of candidates)for(const w of new Set(words(sentence).filter(w=>w.length>1&&!stop.has(w))))freq.set(w,(freq.get(w)||0)+1);
  const ranked=candidates.map((sentence,index)=>{const terms=[...new Set(words(sentence).filter(w=>w.length>1&&!stop.has(w)))];return {sentence,index,score:terms.reduce((n,w)=>n+Math.log(1+(freq.get(w)||0)),0)/Math.sqrt(Math.max(1,terms.length))}}).sort((a,b)=>b.score-a.score||a.index-b.index);
  const chosen=[];let length=0;
  for(const item of ranked){if(chosen.length>=3)break;if(chosen.some(x=>x.sentence===item.sentence))continue;if(item.sentence.length>580||length+item.sentence.length+2>600)continue;chosen.push(item);length+=item.sentence.length+2}
  if(!chosen.length){const s=ranked[0].sentence;return s.length<=600?s:s.slice(0,597).replace(/\s+\S*$/u,'')+'…'}
  return chosen.sort((a,b)=>a.index-b.index).map(x=>x.sentence).join(' ');
}
export function messageFor(job) {
  const title = String(job.title || 'Tác phẩm mới').normalize('NFC').slice(0,200);
  const isChapter=job.kind==='chapter';
  // Never fall back to the whole book's introduction for a chapter notification.
  const summary = isChapter?summarizeChapter(job.chapter_text):String(job.summary||'').normalize('NFC').trim().slice(0,600);
  const chapterTitle=String(job.chapter_title||'').normalize('NFC').trim().slice(0,200);
  return [isChapter?'📚 CHƯƠNG MỚI | VĂN CÁC LẦU':'📖 TÁC PHẨM MỚI | VĂN CÁC LẦU',
    title, isChapter?`Đã cập nhật đến chương ${job.chapter_count}.`:'',
    isChapter&&chapterTitle?chapterTitle:'',
    summary?(isChapter?'Tóm tắt chương (trích ý chính):\n'+summary:summary):'',
    'Mời bạn ghé Văn Các Lầu và tiếp tục hành trình qua từng trang truyện.'].filter(Boolean).join('\n\n');
}
export async function publishPending(env) {
  config(env);
  // A claim is never automatically reused: uncertain network results require review.
  for (let i=0;i<5;i++) {
    const job = await rpc(env,'vcl_fb_claim');
    if (!job) break;
    let result;
    try {
      const pageResponse = await fetch(`https://graph.facebook.com/v27.0/me?fields=id,name`, {
        headers:{Authorization:`Bearer ${env.FACEBOOK_PAGE_ACCESS_TOKEN}`}, signal:AbortSignal.timeout(15000)
      });
      const page = await pageResponse.json();
      if (!pageResponse.ok || page.id !== PAGE) {
        result = {p_status:'failed',p_detail:'Token hết hạn, thiếu quyền hoặc không thuộc đúng Fanpage.'};
      } else if (!await rpc(env,'vcl_fb_public',{p_book:job.book_id})) {
        result = {p_status:'skipped',p_detail:'Truyện đã ẩn, lưu trữ hoặc xóa.'};
      } else {
        const link = `https://van-cac-lau.henryhientruong329.workers.dev/?book=${encodeURIComponent(job.book_id)}`;
        try {
          const response = await fetch(`https://graph.facebook.com/v27.0/${PAGE}/feed`, {
            method:'POST', headers:{Authorization:`Bearer ${env.FACEBOOK_PAGE_ACCESS_TOKEN}`,'Content-Type':'application/json'},
            body:JSON.stringify({message:messageFor(job),link}), signal:AbortSignal.timeout(20000)
          });
          const data = await response.json();
          result = response.ok && data.id ? {p_status:'sent',p_detail:String(data.id)} :
            {p_status:response.status >= 500 ? 'uncertain' : 'failed',p_detail:`Meta HTTP ${response.status}; code ${Number(data.error?.code)||0}; subcode ${Number(data.error?.error_subcode)||0}`};
        } catch {
          result = {p_status:'uncertain',p_detail:'Không xác nhận được kết quả từ Meta. Kiểm tra Fanpage trước khi gửi lại.'};
        }
      }
    } catch {
      result = {p_status:'failed',p_detail:'Kiểm tra kết nối chưa thành công; chưa gửi bài đến Meta.'};
    }
    // If saving the result fails, the claim remains processing and cannot be posted twice by another run.
    await rpc(env,'vcl_fb_finish',{p_id:job.id,...result});
    console.log(`Facebook job ${job.id}: ${result.p_status}`);
    if (result.p_status === 'failed' || result.p_status === 'uncertain') break;
  }
}
export default {
  async fetch(request,env) { return env.ASSETS.fetch(request); },
  async scheduled(controller,env,ctx) { ctx.waitUntil(publishPending(env)); }
};
