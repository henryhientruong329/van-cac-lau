import DOMPurify from 'dompurify';
import {inlineParts,textPages} from './text';
export const fonts=['Arial','Times New Roman','Georgia','Verdana','Tahoma','Courier New'];
const sizes:Record<string,string>={'1':'12px','2':'14px','3':'16px','4':'18px','5':'24px','6':'32px','7':'48px'};
export function cleanRich(html:string):string{
 const root=document.createElement('div');
 root.innerHTML=DOMPurify.sanitize(html,{ALLOWED_TAGS:['p','div','br','span','b','strong','i','em','u','font'],ALLOWED_ATTR:['style','face','size'],ALLOW_DATA_ATTR:false,ALLOW_ARIA_ATTR:false});
 for(const element of root.querySelectorAll<HTMLElement>('*')){
  const old=element.style;const style=document.createElement('span').style;
  const face=(element.getAttribute('face')||old.fontFamily).replace(/["']/g,'').trim();
  if(fonts.includes(face))style.fontFamily=face;
  const size=sizes[element.getAttribute('size')||'']||old.fontSize;
  if(/^\d+(\.\d+)?px$/.test(size)&&parseFloat(size)>=10&&parseFloat(size)<=48)style.fontSize=`${parseFloat(size)/18}em`;
  else if(/^\d+(\.\d+)?em$/.test(size)&&parseFloat(size)>=.55&&parseFloat(size)<=2.67)style.fontSize=size;
  if(['left','center','right','justify'].includes(old.textAlign))style.textAlign=old.textAlign;
  if(['bold','700','600'].includes(old.fontWeight))style.fontWeight='bold';
  if(old.fontStyle==='italic')style.fontStyle='italic';
  if(old.textDecoration.includes('underline'))style.textDecoration='underline';
  for(const a of Array.from(element.attributes))element.removeAttribute(a.name);
  if(style.cssText)element.setAttribute('style',style.cssText);
 }
 return root.innerHTML;
}
export function plainRich(text:string):string{
 const escape=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 return text.replace(/\r\n?/g,'\n').split('\n').map(line=>`<div>${inlineParts(line).map(p=>p.bold?`<strong>${escape(p.text)}</strong>`:escape(p.text)).join('')||'<br>'}</div>`).join('');
}
export function richPlain(html:string):string{
 const root=document.createElement('div');root.innerHTML=cleanRich(html);
 for(const br of root.querySelectorAll('br'))br.replaceWith('\n');
 for(const el of root.querySelectorAll('div,p'))el.append('\n');
 return (root.textContent||'').trim();
}
export function chapterPages(c:{text:string;richHtml?:string}):{text:string;html:string}[]{
 if(!c.richHtml)return textPages(c.text).map(text=>({text,html:''}));
 const root=document.createElement('div');root.innerHTML=cleanRich(c.richHtml);
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);const tokens:{node:Node;start:number;end:number}[]=[];
 let node:Node|null;while((node=walker.nextNode()))for(const m of (node.textContent||'').matchAll(/\S+\s*/gu))tokens.push({node,start:m.index!,end:m.index!+m[0].length});
 if(!tokens.length)return [{text:'',html:root.innerHTML}];
 const pages=[];
 for(let i=0;i<tokens.length;i+=140){const a=tokens[i],b=tokens[Math.min(i+139,tokens.length-1)];const range=document.createRange();range.setStart(a.node,a.start);range.setEnd(b.node,b.end);
  let fragment:Node=range.cloneContents();let ancestor=range.commonAncestorContainer;if(ancestor.nodeType===Node.TEXT_NODE)ancestor=ancestor.parentNode!;
  while(ancestor!==root){const wrapper=ancestor.cloneNode(false);wrapper.appendChild(fragment);fragment=wrapper;ancestor=ancestor.parentNode!}
  const box=document.createElement('div');box.appendChild(fragment);pages.push({text:richPlain(box.innerHTML),html:box.innerHTML});
 }
 return pages;
}
