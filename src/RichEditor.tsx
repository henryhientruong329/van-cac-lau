import {useEffect,useRef,useState} from 'react';
import {cleanRich,plainRich,richPlain,fonts} from './rich-text';
type Props={text:string;html?:string;onChange:(text:string,html:string)=>void;label:string};
export default function RichEditor({text,html,onChange,label}:Props){
 const editor=useRef<HTMLDivElement>(null),selection=useRef<Range|null>(null),last=useRef<string|undefined|null>(null);
 const [active,setActive]=useState({bold:false,italic:false,underline:false});
 useEffect(()=>{if(editor.current&&html!==last.current){editor.current.innerHTML=html?cleanRich(html):plainRich(text);last.current=html}},[html,text]);
 function capture(){const s=window.getSelection();if(s?.rangeCount&&editor.current?.contains(s.anchorNode)&&editor.current?.contains(s.focusNode)){selection.current=s.getRangeAt(0).cloneRange();setActive({bold:document.queryCommandState('bold'),italic:document.queryCommandState('italic'),underline:document.queryCommandState('underline')})}}
 function emit(){if(!editor.current)return;const value=cleanRich(editor.current.innerHTML);last.current=value;onChange(richPlain(value),value);capture()}
 function command(name:string,value?:string){editor.current?.focus();if(selection.current){const s=window.getSelection();s?.removeAllRanges();s?.addRange(selection.current)}document.execCommand('styleWithCSS',false,'true');document.execCommand(name,false,value);emit()}
 return <section className="rich-editor" aria-label={label}>
  <div className="writing-toolbar" role="toolbar" aria-label="Định dạng nội dung chương">
   {([['justifyLeft','Căn trái','≡ Trái'],['justifyCenter','Căn giữa','≡ Giữa'],['justifyRight','Căn phải','≡ Phải']] as const).map(([cmd,title,caption])=><button type="button" key={cmd} title={title} aria-label={title} onMouseDown={e=>e.preventDefault()} onClick={()=>command(cmd)}>{caption}</button>)}
   <label>Phông chữ<select defaultValue="Arial" aria-label="Phông chữ" onChange={e=>command('fontName',e.target.value)}>{fonts.map(f=><option key={f}>{f}</option>)}</select></label>
   <label>Cỡ chữ<select defaultValue="4" aria-label="Cỡ chữ" onChange={e=>command('fontSize',e.target.value)}>{[['1','12'],['2','14'],['3','16'],['4','18'],['5','24'],['6','32'],['7','48']].map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
   {(['bold','italic','underline'] as const).map((cmd,i)=><button type="button" key={cmd} className={'format-'+cmd} title={['In đậm (Ctrl+B)','In nghiêng (Ctrl+I)','Gạch chân (Ctrl+U)'][i]} aria-label={['In đậm','In nghiêng','Gạch chân'][i]} aria-pressed={active[cmd]} onMouseDown={e=>e.preventDefault()} onClick={()=>command(cmd)}>{['B','I','U'][i]}</button>)}
  </div>
  <div ref={editor} className="writing-content" contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label={label} onInput={emit} onMouseUp={capture} onKeyUp={capture} onBlur={capture} onPaste={e=>{e.preventDefault();command('insertHTML',e.clipboardData.getData('text/html')?cleanRich(e.clipboardData.getData('text/html')):plainRich(e.clipboardData.getData('text/plain')))}}/>
  <p className="writing-help">Bôi đen chữ cần định dạng. Đặt con trỏ trong đoạn để căn lề. Cỡ mặc định: 18 px.</p>
 </section>
}
