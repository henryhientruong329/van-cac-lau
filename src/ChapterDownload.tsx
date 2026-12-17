import {useRef,useState} from 'react';
import {Download,X} from 'lucide-react';
import {db,getAccess} from './supabase';
import {authorizeChapterPdf} from './pdf-access';
import {normalizeVietnamese as vi} from './text';
type Book={id:string;title:string;author:string;cover?:string;chapters:{title:string;text:string;richHtml?:string;image?:string}[]};
type Scope='page'|'chapter'|'book';
export default function ChapterDownload({book,page,pages,member,onLogin}:{book:Book;page:number;pages:{ci:number;text:string;html:string}[];member:unknown;onLogin:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [scope,setScope]=useState<Scope>('page'),[number,setNumber]=useState('1'),[chapter,setChapter]=useState(0);
 const [busy,status]=useState(''),[error,report]=useState('');
 const n=Number(number)-1;
 const ci=scope==='page'?pages[n]?.ci:scope==='chapter'?chapter:0;
 function open(){
  if(!member){onLogin();return}
  setScope('page');setNumber(String(page+1));setChapter(pages[page]?.ci??0);report('');dialog.current?.showModal();
 }
 async function download(){
  if(busy||ci==null)return;
  report('');status('Đang kiểm tra tài khoản…');
  try{
   const current:Book=await authorizeChapterPdf(db(),getAccess,book,ci);
   const changed=current.chapters.length!==book.chapters.length||current.chapters.some((c,i)=>{
    const old=book.chapters[i];return c.title!==old.title||c.text!==old.text||c.richHtml!==old.richHtml;
   });
   if(changed)throw Error('Truyện vừa được cập nhật. Hãy mở lại truyện để đồng bộ số trang.');
   const {exportStory}=await import('./chapter-pdf');
   await exportStory(current,scope,ci,n,pages[n],status);
   dialog.current?.close();
  }catch(e){report(e instanceof Error?e.message:'Chưa tạo được PDF. Hãy thử lại.')}finally{status('')}
 }
 return <>
 <button className="vcl-export" onClick={open}><Download size={16}/>Xuất PDF</button>
 <dialog ref={dialog} className="vcl-pdf" aria-labelledby="vcl-pdf-title" onCancel={e=>{if(busy)e.preventDefault()}}>
 <form onSubmit={e=>{e.preventDefault();void download()}}>
 <button type="button" aria-label="Đóng" disabled={!!busy} onClick={()=>dialog.current?.close()}><X size={19}/></button>
 <small>VĂN CÁC LẦU</small><h2 id="vcl-pdf-title">Xuất PDF</h2>
 <p>{vi(book.title)} · {vi(book.author||'Chưa ghi tác giả')}</p>
 <fieldset disabled={!!busy}><legend>Chọn nội dung</legend>
 {(['page','chapter','book'] as const).map((s,i)=><label key={s}><input type="radio" name="scope" checked={scope===s} onChange={()=>{setScope(s);report('')}}/>{['Một trang','Một chương','Toàn bộ truyện'][i]}</label>)}
 {scope==='page'?<label>Trang <input aria-label="Số trang" type="number" min="1" max={pages.length} required value={number} onChange={e=>setNumber(e.target.value)}/> / {pages.length}</label>:scope==='chapter'?<select aria-label="Chọn chương" value={chapter} onChange={e=>setChapter(+e.target.value)}>{book.chapters.map((c,i)=><option key={i} value={i}>{i+1} · {vi(c.title)}</option>)}</select>:<p>{book.chapters.length} chương · {pages.length} trang đọc</p>}
 </fieldset>
 <p>{scope==='page'&&ci!=null?vi(book.chapters[ci].title)+' · ':''}Ảnh minh họa đi kèm nếu có. Số trang PDF có thể khác số trang đọc.</p>
 {error&&<p role="alert">{error}</p>}
 <button className="primary" type="submit" disabled={!!busy||ci==null} aria-live="polite">{busy||'Tải PDF'}</button>
 </form></dialog></>
}
