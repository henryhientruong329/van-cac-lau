import {test} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import ts from 'typescript';
import {readFile,writeFile,unlink} from 'node:fs/promises';
const dom=new JSDOM('<!doctype html><html><body></body></html>');
globalThis.window=dom.window;globalThis.document=dom.window.document;globalThis.Node=dom.window.Node;globalThis.NodeFilter=dom.window.NodeFilter;
// Transpile in src so relative application imports resolve as in the build.
const path=new URL('../src/rich-text.test-runtime.mjs',import.meta.url);
const source=await readFile(new URL('../src/rich-text.ts',import.meta.url),'utf8');
await writeFile(path,ts.transpileModule(source.replace("from './text'","from './text.ts'"),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText);
const {cleanRich,plainRich,richPlain,chapterPages}=await import(path.href);await unlink(path);
test('legacy plain text remains literal; bold markdown and paragraphs survive',()=>{const html=plainRich('**Chương một**\n\n<script>alert(1)</script>');assert.match(html,/<strong>Chương một<\/strong>/);assert.ok(!html.includes('<script>'));assert.match(richPlain(html),/Chương một\n/);assert.match(richPlain(html),/<script>alert\(1\)<\/script>/)});
test('unsafe pasted HTML and CSS removed while supported formatting survives',()=>{const html=cleanRich('<p onclick="x()" style="text-align:center;position:fixed;background:url(https://bad.test);font-family:Georgia;font-size:24px"><b>Chữ</b><i>nghiêng</i><u>gạch</u><img src=x onerror=x()><script>alert(1)</script></p>');assert.match(html,/text-align: center/);assert.match(html,/font-family: Georgia/);assert.match(html,/<b>Chữ/);assert.ok(!/onclick|position|url\(|<img|<script/.test(html));assert.equal(cleanRich(html),html)});
test('formatted pagination preserves words, alignment and font across page boundaries',()=>{const words=Array.from({length:310},(_,i)=>`từ${i}`);const html='<div style="text-align:right"><span style="font-family:Georgia"><b>'+words.join(' ')+'</b></span></div>';const pages=chapterPages({text:words.join(' '),richHtml:html});assert.equal(pages.length,3);assert.deepEqual(pages.flatMap(p=>p.text.match(/\S+/g)),words);for(const p of pages){assert.match(p.html,/text-align: right/);assert.match(p.html,/font-family: Georgia/);assert.match(p.html,/<b>/)}});
test('ordinary old chapters keep pagination and empty chapters still have a page',()=>{assert.equal(chapterPages({text:'chữ '.repeat(300)}).length,3);assert.equal(chapterPages({text:''}).length,1)});
