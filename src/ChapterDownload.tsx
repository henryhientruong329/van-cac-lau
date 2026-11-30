import {useState} from 'react';
import {Download} from 'lucide-react';
import {db,getAccess} from './supabase';
import {authorizeChapterPdf} from './pdf-access';
export default function ChapterDownload({book,chapter,member,onLogin}:{book:any;chapter:number;member:any;onLogin:()=>void}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 async function download(){if(!member){onLogin();return}setBusy(true);setError('');try{
  const content=await authorizeChapterPdf(db(),getAccess,book,chapter);
  const {downloadChapterPdf}=await import('./chapter-pdf');await downloadChapterPdf(content,chapter);
 }catch(e:any){setError(e.message||'Chưa tạo được PDF. Vui lòng thử lại.')}finally{setBusy(false)}}
 return <div className="chapter-download"><button type="button" className="secondary" disabled={busy} onClick={download}><Download size={17}/>{busy?'Đang tạo PDF…':member?'Tải chương này · PDF':'Đăng nhập để tải chương · PDF'}</button><span>Chương {chapter+1} · Có ảnh minh họa nếu được đính kèm</span>{error&&<p role="alert">{error}</p>}</div>
}
