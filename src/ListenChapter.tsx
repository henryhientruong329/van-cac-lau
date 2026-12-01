import { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { richPlain } from './rich-text';

type Voice = 'female' | 'male';
type Session = {audio: AudioContext; worker: Worker};
const preference = 'vcl-southern-voice';

export default function ListenChapter({chapter}: {chapter: {text:string; richHtml?:string}}) {
  const parts = useMemo(() => {
    const text = chapter.richHtml ? richPlain(chapter.richHtml) : chapter.text;
    return (text || '').replace(/\*\*/g,'').match(/(?:\S+\s*){1,100}/gu) || [];
  }, [chapter.text, chapter.richHtml]);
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
    if (current) { current.worker.terminate(); void current.audio.close().catch(()=>{}); }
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
      const worker = new Worker('/southern-voice/render.js',{type:'module'});
      let audio: AudioContext;
      try { audio = new AudioContext(); } catch (error) { worker.terminate(); throw error; }
      const current = {worker,audio};
      session.current = current;
      const render = () => worker.postMessage({text:parts[cursor.current],voice:selected});
      worker.onerror = () => { if (session.current === current) fail(); };
      worker.onmessage = async ({data}) => {
        if (session.current !== current) return;
        try {
          if (!data) throw Error();
          const buffer = await audio.decodeAudioData(data);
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
      <option value="female">Nữ miền Nam</option><option value="male">Nam miền Nam</option>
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
