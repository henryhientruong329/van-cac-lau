import { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { richPlain } from './rich-text';

export default function ListenChapter({chapter}: {chapter: {text:string; richHtml?:string}}) {
  const engine = window.speechSynthesis;
  const parts = useMemo(() => {
    const text = chapter.richHtml ? richPlain(chapter.richHtml) : chapter.text;
    // Short utterances also provide a natural restart point after a pause.
    return (text || '').replace(/\*\*/g, '').match(/[^\s][\s\S]{0,149}?(?:[.!?…]+(?=\s|$)|\n+|$)|[^\s][\s\S]{0,149}(?:\s|$)|\S{1,150}/gu) || [];
  }, [chapter.text, chapter.richHtml]);
  const [state, setState] = useState<'idle'|'playing'|'paused'>('idle');
  const [notice, setNotice] = useState('');
  const cursor = useRef(0);
  const active = useRef<SpeechSynthesisUtterance | null>(null);
  function cancel() {
    if (active.current) {
      active.current = null;
      engine.cancel();
    }
  }
  useEffect(() => () => cancel(), [engine]);
  function speak() {
    const speech = new SpeechSynthesisUtterance(parts[cursor.current]);
    speech.lang = 'vi-VN';
    const voice = engine.getVoices().find(v => /^vi(?:[-_]|$)/i.test(v.lang));
    if (voice) speech.voice = voice;
    active.current = speech;
    speech.onend = () => {
      if (active.current !== speech) return;
      if (++cursor.current < parts.length) speak();
      else {
        active.current = null;
        cursor.current = 0;
        setState('idle');
        setNotice('Đã nghe hết chương.');
      }
    };
    speech.onerror = () => {
      if (active.current !== speech) return;
      active.current = null;
      setState('paused');
      setNotice('Chưa phát được âm thanh. Hãy kiểm tra giọng đọc tiếng Việt trên thiết bị rồi bấm nghe tiếp.');
    };
    engine.speak(speech);
  }
  return <div className="chapter-listener">
    <button type="button" disabled={!engine || !window.SpeechSynthesisUtterance || !parts.length} onClick={() => {
      setNotice('');
      if (state === 'playing') { cancel(); setState('paused'); }
      else { setState('playing'); speak(); }
    }}><Volume2 size={18}/> {state === 'playing' ? 'Tạm dừng' : state === 'paused' ? 'Nghe tiếp' : 'Nghe truyện'}</button>
    {state !== 'idle' && <button type="button" onClick={() => {
      cancel(); cursor.current = 0; setState('idle'); setNotice('');
    }}>Dừng</button>}
    <small role="status">{!engine || !window.SpeechSynthesisUtterance ? 'Trình duyệt này chưa hỗ trợ đọc thành tiếng.' : notice}</small>
  </div>;
}
