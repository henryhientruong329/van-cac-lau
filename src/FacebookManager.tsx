import {useEffect,useState} from 'react';
import {adminCall,db} from './supabase';
import './facebook-manager.css';

const labels:Record<string,string> = {
  failed:'Thất bại', pending:'Chờ đăng', processing:'Đang xử lý',
  sent:'Đã gửi', uncertain:'Cần kiểm tra', skipped:'Đã bỏ qua'
};
type Job = {id:number; kind:string; chapter_count:number; title:string; status:string;
  detail:string; created_at:string; finished_at:string|null};
type Connection = {ok:boolean; message:string};

async function check():Promise<Connection> {
  const {data:{session}} = await db().auth.getSession();
  if (!session) throw Error('Vui lòng đăng nhập lại.');
  const response = await fetch('/api/facebook/check',{
    method:'POST',headers:{Authorization:'Bearer '+session.access_token,
      apikey:window.VAN_CAC_LAU_CONFIG!.supabasePublishableKey},signal:AbortSignal.timeout(22000)
  });
  if (!response.headers.get('content-type')?.includes('application/json'))
    throw Error('Kiểm tra bản triển khai worker.js và đường dẫn /api/facebook/check.');
  return response.json();
}

export default function FacebookManager(){
  const [jobs,setJobs]=useState<Job[]>([]);
  const [enabled,setEnabled]=useState<boolean|null>(null);
  const [status,setStatus]=useState('');
  const [offset,setOffset]=useState(0);
  const [version,setVersion]=useState(0);
  const [busy,setBusy]=useState(false);
  const [connection,setConnection]=useState<Connection>();
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  useEffect(()=>{
    let active=true;
    setBusy(true);
    setError('');
    setJobs([]);
    adminCall('vcl_fb_history',{p_status:status,p_offset:offset}).then(data=>{
      if(active){setJobs(data.items);setEnabled(data.enabled)}
    }).catch(e=>{if(active)setError('Chưa tải được lịch sử. Kiểm tra SQL 11 và quyền quản trị. '+e.message)})
      .finally(()=>{if(active)setBusy(false)});
    return ()=>{active=false};
  },[status,offset,version]);

  async function verify(job?:Job){
    if (busy) return;
    if (job && !confirm('Anh đã kiểm tra Fanpage và xác nhận bài này chưa xuất hiện? Đưa bài #'+job.id+' – '+job.title+
      (job.kind==='chapter'?' · Chương '+job.chapter_count:'')+' vào hàng đợi để đăng công khai với nội dung và ảnh đã lưu?')) return;
    setBusy(true);
    setError('');
    setNotice('');
    setConnection(undefined);
    try {
      const result=await check();
      setConnection(result);
      if(job && result.ok){
        await adminCall('vcl_fb_retry',{p_job:job.id,p_finished:job.finished_at});
        setNotice('Bài #'+job.id+' đã vào hàng đợi. Chọn Tất cả và làm mới sau lần chạy theo lịch.');
        setVersion(v=>v+1);
      }
    }catch(e){setError(e instanceof Error?e.message:'Chưa hoàn thành. Hãy làm mới để kiểm tra.')}
    finally{setBusy(false)}
  }
  return <section className="fb-manager">
    <div className="fb-connection">
      <div><strong>Văn Các Lầu</strong>
        <p>Tự động đăng · {enabled===null?'Chưa rõ':enabled?'Đang bật':'Đang tắt'}</p>
        <p role="status" className={connection?.ok?'fb-ok':'fb-note'}>{connection?.message||'Kiểm tra mã Trang đang lưu trong Cloudflare.'}</p>
        <small>Kiểm tra tên và ID Trang. Quyền đăng được Meta xác nhận khi gửi bài.</small>
      </div>
      <button className="primary" disabled={busy} onClick={()=>verify()}>Kiểm tra kết nối</button>
    </div>
    <div className="fb-tools"><h2>Lịch sử đăng bài</h2>
      <select aria-label="Trạng thái bài đăng" disabled={busy} value={status} onChange={e=>{setOffset(0);setStatus(e.target.value)}}>
        <option value="">Tất cả</option>
        {Object.entries(labels).map(([key,value])=><option value={key} key={key}>{value}</option>)}
      </select>
      <button className="secondary" disabled={busy} onClick={()=>setVersion(v=>v+1)}>Làm mới</button>
    </div>
    {error&&<p role="alert" className="admin-error">{error}</p>}
    {notice&&<p role="status" className="admin-success">{notice}</p>}
    {busy&&<p role="status">Đang xử lý…</p>}
    {!error&&!busy&&!jobs.length&&<p>Chưa có bài trong danh sách này.</p>}
    {jobs.slice(0,20).map(job=><article key={job.id}>
      <div><small>#{job.id} · {new Date(job.created_at).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})} (giờ Việt Nam)</small>
        <h3>{job.title} · {job.kind==='chapter'?'Chương '+job.chapter_count:'Tác phẩm mới'}</h3>
        {job.detail&&<p>{job.status==='sent'?'Mã Facebook · ':''}{job.detail}</p>}
        {job.status==='uncertain'&&<p>Kiểm tra trực tiếp trên Fanpage trước khi xử lý.</p>}
      </div>
      <strong className={'fb-'+job.status}>{labels[job.status]}</strong>
      {job.status==='failed'&&<button className="secondary" disabled={busy||!enabled} onClick={()=>verify(job)}>Đăng lại</button>}
    </article>)}
    <div className="fb-tools">
      {offset>0&&<button className="secondary" disabled={busy} onClick={()=>setOffset(offset-20)}>Trang trước</button>}
      {jobs.length>20&&<button className="secondary" disabled={busy} onClick={()=>setOffset(offset+20)}>Trang sau</button>}
    </div>
  </section>
}
