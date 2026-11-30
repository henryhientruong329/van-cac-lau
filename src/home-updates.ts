export type HomeUpdate={id:string;kind:'book'|'chapter'|'article'|'discover';target_id:string;title:string;excerpt:string;image:string;chapter_count:number|null;occurred_at:string};
export function updateLabel(kind:HomeUpdate['kind']){return {book:'Truyện mới',chapter:'Chương mới cập nhật',article:'Bài viết mới',discover:'Khám phá tác phẩm'}[kind]}
export function shortUpdate(text:string){return text.replace(/<[^>]*>/g,' ').replace(/\*\*/g,'').replace(/\s+/g,' ').trim().slice(0,210)}
