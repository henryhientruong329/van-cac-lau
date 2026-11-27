import {useEffect,useState} from 'react';
import {normalizeVietnamese} from './text';
type Props={chapters:{title:string}[];pages:{ci:number}[];page:number;onNavigate:(page:number)=>void};
export default function ReaderNavigation({chapters,pages,page,onNavigate}:Props){
 const [target,setTarget]=useState(String(page+1));
 const [error,setError]=useState('');
 useEffect(()=>{setTarget(String(page+1));setError('')},[page]);
 const current=pages[page]?.ci??0;
 return <nav className="reader-navigation" aria-label="Đi tới chương hoặc trang">
  <label className="chapter-picker"><span>Chọn chương</span><select aria-label="Chọn chương để đọc" value={current} disabled={!pages.length} onChange={e=>{const start=pages.findIndex(p=>p.ci===Number(e.target.value));if(start>=0){onNavigate(start);setError('')}}}>
   {chapters.map((c,i)=>{const first=pages.findIndex(p=>p.ci===i);return <option key={i} value={i} disabled={first<0}>{normalizeVietnamese(c.title)||`Chương ${i+1}`} · trang {first+1}</option>})}
  </select></label>
  <form className="page-jump" noValidate onSubmit={e=>{e.preventDefault();const n=Number(target);if(!/^\d+$/.test(target)||!Number.isSafeInteger(n)||n<1||n>pages.length){setError(`Nhập số trang từ 1 đến ${pages.length}.`);return}onNavigate(n-1);setError('')}}>
   <label htmlFor="reader-page-target">Đến trang</label><div><input id="reader-page-target" type="number" inputMode="numeric" min={1} max={pages.length} step={1} value={target} onChange={e=>{setTarget(e.target.value);setError('')}} aria-invalid={!!error} aria-describedby="reader-page-help"/><span>/ {pages.length}</span><button type="submit" disabled={!pages.length}>Đi tới</button></div>
  </form>
  <span id="reader-page-help" className={error?'reader-jump-error':'reader-jump-help'} role={error?'alert':undefined}>{error||'Số trang tính từ đầu tác phẩm. Nhấn Enter hoặc Đi tới.'}</span>
 </nav>
}
