import { narrate } from './narration/service.js';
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
export function photoFor(job) {
  const candidates=job.kind==='chapter'?[job.chapter_image,job.book_cover]:[job.book_cover];
  for(const candidate of candidates){try{const u=new URL(String(candidate||''));if(u.protocol==='https:'&&!u.username&&!u.password)return u.href}catch{}}
  return '';
}
export function plainText(value){return String(value||'').normalize('NFC').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,'').replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/\*\*/g,'').trim()}
export function storyLink(job){return `https://van-cac-lau.henryhientruong329.workers.dev/?book=${encodeURIComponent(job.book_id)}`}
export function messageFor(job) {
  const title=plainText(job.title||'Tác phẩm mới').slice(0,200),isChapter=job.kind==='chapter';
  const summary=summarizeChapter(plainText(isChapter?job.chapter_text:job.summary));
  const chapterTitle=plainText(job.chapter_title).slice(0,200),author=plainText(job.author).slice(0,120);
  return [isChapter?'📚 CHƯƠNG MỚI | VĂN CÁC LẦU':'📖 TRUYỆN MỚI | VĂN CÁC LẦU',title,
    author?'Tác giả: '+author:'',isChapter?`Đã cập nhật đến chương ${job.chapter_count}.`:'',
    isChapter&&chapterTitle?chapterTitle:'',summary?(isChapter?'Trong chương mới (trích ý chính):\n':'Khám phá câu chuyện:\n')+summary:'',
    'Đọc tiếp tại Văn Các Lầu:\n'+storyLink(job),
    'Một trang sách, một hành trình mới. Mời bạn ghé đọc và chia sẻ cảm nhận!',
    '© Văn Các Lầu'].filter(Boolean).join('\n\n');
}
export async function publishPending(env) {
  console.log('Văn Các Lầu | Facebook Photos | cron started');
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
        const image=photoFor(job);
        if(!image){
          result={p_status:'failed',p_detail:'Thiếu ảnh HTTPS hợp lệ. Truyện mới cần ảnh bìa; chương mới cần ảnh chương hoặc ảnh bìa. Bổ sung ảnh rồi xử lý lại có kiểm tra.'};
        } else if(!plainText(job.kind==='chapter'?job.chapter_text:job.summary)){
          result={p_status:'failed',p_detail:'Thiếu nội dung tóm tắt trong hàng đợi. Kiểm tra đã chạy SQL 07 và 10; không lấy lời mở đầu thay chương mới.'};
        } else try {
          const response = await fetch(`https://graph.facebook.com/v27.0/${PAGE}/photos`, {
            method:'POST', headers:{Authorization:`Bearer ${env.FACEBOOK_PAGE_ACCESS_TOKEN}`,'Content-Type':'application/json'},
            body:JSON.stringify({url:image,caption:messageFor(job),published:true}), signal:AbortSignal.timeout(20000)
          });
          const data = await response.json();
          result = response.ok && (data.post_id||data.id) ? {p_status:'sent',p_detail:String(data.post_id||data.id)} :
            {p_status:response.ok || response.status >= 500 ? 'uncertain' : 'failed',p_detail:`Meta HTTP ${response.status}; code ${Number(data.error?.code)||0}; subcode ${Number(data.error?.error_subcode)||0}`};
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
  async fetch(request,env,ctx) {
    if (new URL(request.url).pathname !== '/api/narration') return env.ASSETS.fetch(request);
    try { return await narrate(request,env,ctx); }
    catch { return new Response('Tạm thời chưa tải được giọng đọc.',{status:502}); }
  },
  async scheduled(controller,env,ctx) { ctx.waitUntil(publishPending(env)); }
};
