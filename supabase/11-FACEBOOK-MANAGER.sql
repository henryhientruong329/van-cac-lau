begin;
create or replace function public.vcl_fb_history(p_status text default '', p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,public as $$
begin
 if public.vcl_is_admin() is not true then raise exception 'Chỉ dành cho quản trị viên'; end if;
 return jsonb_build_object(
   'enabled', (select enabled from public.vcl_fb_settings where id),
   'items', (select coalesce(jsonb_agg(q order by q.id desc),'[]'::jsonb) from (
     select id, kind, chapter_count, title, status, detail, created_at, finished_at
     from public.vcl_fb_jobs where p_status='' or status=p_status
     order by id desc limit 21 offset greatest(0,p_offset)
   ) q));
end $$;

create or replace function public.vcl_fb_retry(p_job bigint, p_finished timestamptz)
returns void language plpgsql security definer set search_path=pg_catalog,public as $$
declare j public.vcl_fb_jobs;
begin
 if public.vcl_is_admin() is not true then raise exception 'Chỉ dành cho quản trị viên'; end if;
 if not exists(select from public.vcl_fb_settings where enabled) then raise exception 'Tự động đăng đang tắt'; end if;
 select * into j from public.vcl_fb_jobs where id=p_job for update;
 if not found or j.status <> 'failed' or j.finished_at is distinct from p_finished then
   raise exception 'Trạng thái đã đổi. Hãy làm mới danh sách.';
 end if;
 if not exists(select from public.vcl_books where id=j.book_id and published and not archived
    and (j.kind='new' or jsonb_array_length(data->'chapters')>=j.chapter_count)) then
   raise exception 'Tác phẩm hoặc chương hiện chưa công khai.';
 end if;
 insert into public.vcl_audit(actor_id,action,target_id,details)
 values(auth.uid(),'facebook.retry',j.id::text,jsonb_build_object('title',j.title,'detail',j.detail));
 update public.vcl_fb_jobs set status='pending',detail='',claimed_at=null,finished_at=null where id=j.id;
end $$;
revoke all on function public.vcl_fb_history(text,integer),public.vcl_fb_retry(bigint,timestamptz) from public,anon;
grant execute on function public.vcl_fb_history(text,integer),public.vcl_fb_retry(bigint,timestamptz) to authenticated;
commit;
