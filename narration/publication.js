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
export function storyLink(job){return `https://van-cac-lau.henryhientruong329.workers.dev/?book=${encodeURIComponent(job.book_id)}${job.kind==="chapter" && Number.isInteger(Number(job.chapter_count)) && Number(job.chapter_count)>0 ? "&chapter="+Number(job.chapter_count) : ""}`}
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
