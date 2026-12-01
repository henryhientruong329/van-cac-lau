import { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { paragraphs } from '../narration/paragraphs.js';

type Voice = 'female' | 'male';
type Session = {audio: AudioContext; abort: AbortController};
const preference = 'vcl-southern-voice';

export default function ListenChapter({chapter,bookId,chapterIndex}: {chapter:{text:string};bookId:string;chapterIndex:number}) {
  const parts = useMemo(() => paragraphs(chapter.text),[chapter.text]);
  const [voice,setVoice] = useState<Voice>(() => {
    try { return localStorage.getItem(preference) === 'male' ? 'male' : 'female'; }
    catch { return 'female'; }
  });
  const [state,setState] = useState<'idle'|'loading'|'playing'|'paused'>('idle');
  const [notice,setNotice] = useState('');
  const cursor = useRef(0);
  const session = useRef<Session|null>(null);
  function release() {
    const current = session.current;
    session.current = null;
    if (current) { current.abort.abort(); void current.audio.close().catch(()=>{}); }
  }
  useEffect(() => () => release(), []);
  function start(selected: Voice) {
    release();
    setNotice('');
    setState('loading');
    const fail = () => {
      release(); setState('paused');
      setNotice('Chưa phát được giọng đọc. Kiểm tra kết nối rồi chọn Nghe tiếp.');
    };
    try {
      const audio = new AudioContext();
      const current = {audio,abort:new AbortController()};
      session.current = current;
      const render = async () => {
        try {
          const query = new URLSearchParams({book:bookId,chapter:String(chapterIndex),part:String(cursor.current),voice:selected});
          const response = await fetch('/api/narration?'+query,{signal:current.abort.signal});
          if (!response.ok) {
            const reason = await response.text();
            if (session.current === current) {
              fail();
              if(reason && reason.length < 200) setNotice(reason);
            }
            return;
          }
          const buffer = await audio.decodeAudioData(await response.arrayBuffer());
          if (session.current !== current) return;
          const source = audio.createBufferSource();
          source.buffer = buffer;
          source.connect(audio.destination);
          source.onended = () => {
            if (session.current !== current) return;
            if (++cursor.current < parts.length) render();
            else { release(); cursor.current = 0; setState('idle'); setNotice('Đã nghe hết chương.'); }
          };
          source.start();
          setState('playing');
        } catch { if (session.current === current) fail(); }
      };
      void audio.resume().then(() => { if(session.current === current) render(); })
        .catch(() => { if(session.current === current) fail(); });
    } catch { fail(); }
  }
  return <div className="chapter-listener">
    <label>Giọng đọc <select value={voice} onChange={e => {
      const selected = e.target.value as Voice;
      setVoice(selected);
      try { localStorage.setItem(preference,selected); } catch {}
      if (session.current) start(selected);
    }}>
      <option value="female">Diễm My · Nữ miền Nam</option><option value="male">Minh Quân · Nam miền Nam</option>
    </select></label>
    <button type="button" disabled={!parts.length} onClick={() => {
      if (session.current) { release(); setState('paused'); }
      else start(voice);
    }}><Volume2 size={18}/>{state === 'loading' || state === 'playing' ? 'Tạm dừng' : state === 'paused' ? 'Nghe tiếp' : 'Nghe truyện'}</button>
    {state !== 'idle' && <button type="button" onClick={() => {
      release(); cursor.current = 0; setState('idle'); setNotice('');
    }}>Dừng</button>}
    <small role="status">{state === 'loading' ? 'Đang chuẩn bị giọng đọc…' : notice}</small>
  </div>;
}
