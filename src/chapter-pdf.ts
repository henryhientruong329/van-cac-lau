import {jsPDF} from 'jspdf';
import {normalizeVietnamese,inlineParts} from './text';
import {richPlain} from './rich-text';
type Chapter={title:string;text:string;image?:string;richHtml?:string};
type PdfBook={title:string;author:string;chapters:Chapter[]};
export function pdfFilename(title:string,chapter:number){return normalizeVietnamese(title).replace(/[\\/:*?"<>|\x00-\x1f]/g,'-').trim().slice(0,100)+`-chuong-${chapter+1}.pdf`}
async function fontBytes(path:string){const r=await fetch(path,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('Không tải được phông PDF. Hãy tải lại trang và thử lại.');const bytes=new Uint8Array(await r.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(binary)}
async function pdfImage(path:string){
 const url=new URL(path,window.location.href);if(!['https:','http:'].includes(url.protocol))throw Error('Đường dẫn ảnh không hợp lệ.');
 const r=await fetch(url,{mode:'cors',signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('Không tải được ảnh.');const blob=await r.blob();if(blob.size>12*1024*1024||!blob.type.startsWith('image/'))throw Error('Ảnh không hợp lệ hoặc lớn hơn 12 MB.');
 const object=URL.createObjectURL(blob);try{const img=new Image();img.src=object;await img.decode();const ratio=Math.min(1,1800/img.width,1800/img.height);const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*ratio));canvas.height=Math.max(1,Math.round(img.height*ratio));const ctx=canvas.getContext('2d');if(!ctx)throw Error('Không xử lý được ảnh.');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);return {data:canvas.toDataURL('image/jpeg',.92),width:canvas.width,height:canvas.height}}finally{URL.revokeObjectURL(object)}
}
export async function buildChapterPdf(book:PdfBook,index:number){
 const chapter=book.chapters[index];if(!chapter)throw Error('Không tìm thấy chương.');
 const [normal,bold,logo,illustration]=await Promise.all([fontBytes('./pdf-fonts/VanCacLau-Regular.ttf'),fontBytes('./pdf-fonts/VanCacLau-Bold.ttf'),pdfImage('./van-cac-lau-logo.png'),chapter.image?pdfImage(chapter.image).catch(()=>{throw Error('Ảnh minh họa chương chưa tải được nên chưa tạo PDF. Nếu dùng link ngoài, hãy tải ảnh lên Văn Các Lầu rồi thử lại.')}):Promise.resolve(null)]);
 return renderChapterPdf(book,index,{normal,bold,logo,illustration});
}
export function renderChapterPdf(book:PdfBook,index:number,{normal,bold,logo,illustration}:{normal:string;bold:string;logo:{data:string;width:number;height:number};illustration:{data:string;width:number;height:number}|null}){
 const chapter=book.chapters[index];if(!chapter)throw Error('Không tìm thấy chương.');
 const doc=new jsPDF({unit:'mm',format:'a4',compress:true});
 doc.addFileToVFS('VCL-Regular.ttf',normal);doc.addFont('VCL-Regular.ttf','VCL','normal');doc.addFileToVFS('VCL-Bold.ttf',bold);doc.addFont('VCL-Bold.ttf','VCL','bold');
 doc.setProperties({title:normalizeVietnamese(book.title)+' — '+normalizeVietnamese(chapter.title),author:normalizeVietnamese(book.author),creator:'Văn Các Lầu'});
 let y=36;
 function lines(text:string,size=12,bold=false){doc.setFont('VCL',bold?'bold':'normal');doc.setFontSize(size);const leading=size*.3528*1.65;const wrapped:string[]=doc.splitTextToSize(normalizeVietnamese(text),170);for(const line of wrapped){if(y+leading>270){doc.addPage();y=36}doc.text(line,20,y);y+=leading}y+=3}
 lines(book.title,17,true);lines(chapter.title,14,true);if(book.author)lines('Tác giả: '+book.author,10);
 if(illustration){const w=Math.min(170,illustration.width/illustration.height*95),h=w*illustration.height/illustration.width;if(y+h>268){doc.addPage();y=36}doc.addImage(illustration.data,'JPEG',(210-w)/2,y,w,h,'chapter-image');y+=h+8}
 const plain=chapter.richHtml?richPlain(chapter.richHtml):inlineParts(chapter.text).map(p=>p.text).join('');
 for(const paragraph of plain.replace(/\r\n?/g,'\n').split(/\n/))if(paragraph.trim())lines(paragraph.trim());else y+=3;
 const total=doc.getNumberOfPages(),year=new Date().getFullYear();
 for(let p=1;p<=total;p++){doc.setPage(p);const logoW=Math.min(24,16*logo.width/logo.height),logoH=logoW*logo.height/logo.width;doc.addImage(logo.data,'JPEG',20,8,logoW,logoH,'vcl-logo');doc.setFont('VCL','bold');doc.setFontSize(11);doc.setTextColor(36,76,67);doc.text('VĂN CÁC LẦU',49,18);doc.setDrawColor(180,160,105);doc.line(20,28,190,28);doc.line(20,277,190,277);doc.setFont('VCL','normal');doc.setFontSize(9);doc.text(`© ${year} Văn Các Lầu. Bảo lưu mọi quyền.`,20,283);doc.text(`Trang ${p} / ${total}`,190,283,{align:'right'});doc.setFontSize(7);doc.text('van-cac-lau.henryhientruong329.workers.dev',20,289);doc.setTextColor(30,30,30)}
 return doc;
}
export async function downloadChapterPdf(book:PdfBook,index:number){const doc=await buildChapterPdf(book,index);doc.save(pdfFilename(book.title,index))}

export async function exportStory(book:PdfBook & {cover?:string},scope:'page'|'chapter'|'book',ci:number,n:number,page:{text:string;html:string}|undefined,progress:(message:string)=>void){
 const vi=normalizeVietnamese;
 const title=vi(book.title).trim(),author=vi(book.author||'').trim();
 if(!author)throw Error('Tác phẩm còn thiếu tên tác giả. Vui lòng báo quản trị viên bổ sung trước khi xuất.');
 const suffix=scope==='page'?'Trang '+(n+1):scope==='chapter'?'Chương '+(ci+1):'Toàn bộ truyện';
 progress('Đang tải phông chữ và logo…');
 const [normal,bold,logo]=await Promise.all([fontBytes('./pdf-fonts/VanCacLau-Regular.ttf'),fontBytes('./pdf-fonts/VanCacLau-Bold.ttf'),pdfImage('./van-cac-lau-logo.png')]);
 const doc=new jsPDF({unit:'mm',format:'a4',compress:true,putOnlyUsedFonts:true});
 for(const [style,data] of [['normal',normal],['bold',bold]]){
  doc.addFileToVFS(style+'.ttf',data);doc.addFont(style+'.ttf','VCL',style);
 }
 doc.setProperties({title:title+' — '+suffix,author,creator:'Văn Các Lầu',subject:'© Văn Các Lầu'});
 let y=36;
 function next(){doc.addPage();y=36}
 function write(text:string,size=12,heading=false){
  doc.setFont('VCL',heading?'bold':'normal').setFontSize(size);
  if(heading)doc.setTextColor(26,73,65);else doc.setTextColor(40,43,47);
  const step=size*.56;
  for(const line of doc.splitTextToSize(vi(text),168)){
   if(y>268)next();
   doc.text(line,21,y);y+=step;
  }
  y+=2;
 }
 async function picture(url:string,key:string,max:number,label:string){
  const img=await pdfImage(url).catch(()=>{throw Error('Không tải được '+label+'. Hãy kiểm tra ảnh hoặc tải ảnh lên thư viện rồi thử lại.')});
  const ratio=Math.min(168/img.width,max/img.height);
  const [w,h]=[img.width*ratio,img.height*ratio];
  if(y+h>267)next();
  doc.addImage(img.data,'JPEG',(210-w)/2,y,w,h,key);y+=h+9;
 }
 if(scope==='book'){
  y=50;write(title,23,true);write('Tác giả: '+author,13);write(book.chapters.length+' chương',11);
  if(book.cover)await picture(book.cover,'cover',145,'ảnh bìa');
 }
 const indices=scope==='book'?book.chapters.map((_,i)=>i):[ci];
 for(const i of indices){
  const c=book.chapters[i];
  progress('Đang tạo chương '+(i+1)+' / '+book.chapters.length+'…');
  await new Promise(r=>setTimeout(r,0));
  if(scope==='book')next();
  write(title,17,true);
  write((vi(c.title)||'Chương '+(i+1))+(scope==='page'?'  ·  '+suffix:''),14,true);
  write('Tác giả: '+author,10);
  if(c.image)await picture(c.image,'chapter-'+i,scope==='page'?65:95,'ảnh minh họa chương '+(i+1));
  const text=scope==='page'?(page!.html?page!.text:page!.text.replace(/\*\*/g,'')):c.richHtml?richPlain(c.richHtml):inlineParts(c.text).map(p=>p.text).join('');
  for(const para of text.replace(/\r\n?/g,'\n').split('\n'))if(para.trim())write(para.trim());else y+=2;
 }
 const count=doc.getNumberOfPages();
 for(let p=1;p<=count;p++){
  doc.setPage(p);
  const r=Math.min(24/logo.width,16/logo.height);
  doc.addImage(logo.data,'JPEG',20,7,r*logo.width,r*logo.height,'logo');
  doc.setDrawColor(181,150,87).line(20,27,190,27).line(20,275,190,275);
  doc.setFont('VCL','bold').setFontSize(11).setTextColor(26,73,65);
  doc.text('VĂN CÁC LẦU',49,17);
  doc.setFont('VCL','normal').setFontSize(9);
  doc.text(suffix,190,17,{align:'right'});
  doc.text('© '+new Date().getFullYear()+' Văn Các Lầu. Bảo lưu mọi quyền.',20,281);
  doc.text('Trang '+p+' / '+count,190,281,{align:'right'});
  doc.setFontSize(8);doc.text('Tác giả: '+author.replace(/\s+/g,' '),20,287,{maxWidth:169});
 }
 doc.save(pdfFilename(title,ci).replace(/-chuong-\d+\.pdf$/, '-'+(scope==='page'?'trang-'+(n+1):scope==='chapter'?'chuong-'+(ci+1):'toan-bo')+'.pdf'));
}
