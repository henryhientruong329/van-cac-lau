import {test} from 'node:test';import assert from 'node:assert/strict';import ts from 'typescript';
import {readFile,writeFile,unlink} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {execFileSync} from 'node:child_process';
const richPath=new URL('../src/pdf-rich-runtime.mjs',import.meta.url),pdfPath=new URL('../src/pdf-runtime.mjs',import.meta.url);
const compile=s=>ts.transpileModule(s,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
await writeFile(richPath,compile((await readFile(new URL('../src/rich-text.ts',import.meta.url),'utf8')).replace("'./text'","'./text.ts'")));
await writeFile(pdfPath,compile((await readFile(new URL('../src/chapter-pdf.ts',import.meta.url),'utf8')).replace("'./text'","'./text.ts'").replace("'./rich-text'","'./pdf-rich-runtime.mjs'")));
const {renderChapterPdf,pdfFilename}=await import(pdfPath.href);await unlink(richPath);await unlink(pdfPath);
const normal=(await readFile(new URL('../public/pdf-fonts/VanCacLau-Regular.ttf',import.meta.url))).toString('base64');const bold=(await readFile(new URL('../public/pdf-fonts/VanCacLau-Bold.ttf',import.meta.url))).toString('base64');
const logo={data:'data:image/jpeg;base64,'+(await readFile(new URL('./fixtures/pdf-logo.jpg',import.meta.url))).toString('base64'),width:300,height:200};const art={data:'data:image/jpeg;base64,'+(await readFile(new URL('./fixtures/pdf-art.jpg',import.meta.url))).toString('base64'),width:1000,height:400};
test('PDF contains full Vietnamese chapter, attached image, logo and copyright on every page',async()=>{
 const book={title:'Nhất Niệm Hạ Phàm',author:'Henry',chapters:[{title:'Chương 4 · Cánh cửa thiên mệnh',text:('Thanh Dao đứng giữa núi rừng, lắng nghe tiếng suối và lời hẹn của A Ninh.\n\n').repeat(180)}]};
 const doc=renderChapterPdf(book,0,{normal,bold,logo,illustration:art});assert.ok(doc.getNumberOfPages()>2);const path=join(tmpdir(),'vcl-chapter-pdf-qa-'+process.pid+'.pdf');await writeFile(path,new Uint8Array(doc.output('arraybuffer')));
 const text=execFileSync('pdftotext',['-layout',path,'-'],{encoding:'utf8'});assert.match(text,/Nhất Niệm Hạ Phàm/);assert.match(text,/Cánh cửa thiên mệnh/);assert.equal((text.match(/Thanh Dao đứng giữa núi rừng/g)||[]).length,180);const pages=text.split('\f').filter(p=>p.trim());assert.equal(pages.length,doc.getNumberOfPages());for(const p of pages){assert.match(p,/© \d{4} Văn Các Lầu/);assert.match(p,/VĂN CÁC LẦU/);assert.match(p,/Trang \d+ \/ \d+/)}
 const images=execFileSync('pdfimages',['-list',path],{encoding:'utf8'});assert.ok(images.split('\n').length>=doc.getNumberOfPages()+3);assert.ok(pdfFilename('A/B: Truyện',0).endsWith('-chuong-1.pdf'));await unlink(path);
});
