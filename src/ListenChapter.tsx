import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { spokenLine, markLine } from './spoken-line';

type Voice = 'female' | 'male';
type Session = {audio: AudioContext; abort: AbortController; nextPage?:number; render?:()=>void};
const preference = 'vcl-southern-voice';

export default function ListenChapter({page,pageText,hasNext,onTurn,bookId,chapterIndex}: {
  page:number; pageText:string; hasNext:boolean; onTurn:(page:number)=>void; bookId:string; chapterIndex:number
}) {
  const clearMark = useRef<(() => void) | null>(null);
  const visible = useRef({page,hasNext,onTurn});
  const [voice,setVoice] = useState<Voice>(() => {
    try { return localStorage.getItem(preference) === 'male' ? 'male' : 'female'; }
    catch { return 'female'; }
  });
  const [state,setState] = useState<'idle'|'loading'|'playing'|'paused'>('idle');
  const [notice,setNotice] = useState('');
  const cursor = useRef(0);
  const session = useRef<Session|null>(null);
  useLayoutEffect(() => {
    const changed = visible.current.page !== page;
    visible.current = {page,hasNext,onTurn};
    if (!changed) return;
    cursor.current = 0;
    setNotice('');
    const current = session.current;
    if (current && current.nextPage === page) {
      current.nextPage = undefined;
      current.render?.();
    } else {
      release();
      setState('idle');
    }
  }, [page,hasNext,onTurn]);
  function release() {
    clearMark.current?.();
    clearMark.current = null;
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
      const current: Session = {audio,abort:new AbortController()};
      session.current = current;
      let ahead: {text:string; audio:Promise<AudioBuffer>} | undefined;
      async function loadLine(text:string, offset:number) {
        const query = new URLSearchParams({book:bookId,chapter:String(chapterIndex),part:String(offset),voice:selected});
        const response = await fetch('/api/narration?'+query,{method:'POST',body:text,signal:current.abort.signal});
        if (!response.ok) throw new Error((await response.text()).slice(0,200));
        return audio.decodeAudioData(await response.arrayBuffer());
      }
      const render = async () => {
        try {
          const root = document.getElementById('reader-story-text');
          const line = root && spokenLine(root,cursor.current);
          if (!root || !line) throw Error('empty page');
          const text = line.range.toString();
          const pending = ahead;
          ahead = undefined;
          const buffer = await (pending?.text === text ? pending.audio : loadLine(text,cursor.current));
          if (session.current !== current) return;
          const source = audio.createBufferSource();
          source.buffer = buffer;
          source.connect(audio.destination);
          source.onended = () => {
            if (session.current !== current) return;
            const shown = visible.current;
            clearMark.current?.();
            cursor.current += line.count;
            if (!line.last) render();
            else if (shown.hasNext) {
              cursor.current = 0;
              current.nextPage = shown.page + 1;
              setState('loading');
              shown.onTurn(current.nextPage);
            }
            else { release(); cursor.current = 0; setState('idle'); setNotice('Đã nghe hết chương.'); }
          };
          clearMark.current = markLine(root,line.range);
          source.start();
          setState('playing');
          if (!line.last) {
            const offset = cursor.current + line.count;
            const next = spokenLine(root,offset);
            if (next) {
              const text = next.range.toString();
              const prepared = loadLine(text,offset);
              // Playback handles failures when it reaches this line.
              void prepared.catch(() => {});
              ahead = {text,audio:prepared};
            }
          }
        } catch (error) {
          if (session.current === current) {
            fail();
            if (error instanceof Error && /[À-ỹ]/u.test(error.message)) setNotice(error.message);
          }
        }
      };
      current.render = render;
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
    <button type="button" disabled={!pageText.trim()} onClick={() => {
      if (session.current) { release(); setState('paused'); }
      else start(voice);
    }}><Volume2 size={18}/>{state === 'loading' || state === 'playing' ? 'Tạm dừng' : state === 'paused' ? 'Nghe tiếp' : 'Nghe truyện'}</button>
    {state !== 'idle' && <button type="button" onClick={() => {
      release(); cursor.current = 0; setState('idle'); setNotice('');
    }}>Dừng</button>}
    <small role="status">{state === 'loading' ? 'Đang chuẩn bị giọng đọc…' : notice}</small>
  </div>;
}
