-- Chạy sau 04-ADMIN-PORTAL.sql. Bài viết riêng, không thay đổi bảng truyện/Facebook.
begin;
create table if not exists public.vcl_articles(
 id uuid primary key default gen_random_uuid(),title text not null check(length(trim(title)) between 1 and 300),
 excerpt text not null default '' check(length(excerpt)<=1000),body text not null check(length(trim(body)) between 1 and 200000),
 rich_html text not null default '' check(length(rich_html)<=1000000),cover text not null default '' check(length(cover)<=3000),
 published boolean not null default false,created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
alter table public.vcl_articles enable row level security;
revoke all on public.vcl_articles from anon,authenticated;
grant select on public.vcl_articles to anon,authenticated;
grant insert,update,delete on public.vcl_articles to authenticated;
drop policy if exists vcl_articles_public on public.vcl_articles;
create policy vcl_articles_public on public.vcl_articles for select to anon,authenticated using(published);
drop policy if exists vcl_articles_admin_read on public.vcl_articles;
create policy vcl_articles_admin_read on public.vcl_articles for select to authenticated using(public.vcl_is_admin());
drop policy if exists vcl_articles_admin_insert on public.vcl_articles;
create policy vcl_articles_admin_insert on public.vcl_articles for insert to authenticated with check(public.vcl_is_admin());
drop policy if exists vcl_articles_admin_update on public.vcl_articles;
create policy vcl_articles_admin_update on public.vcl_articles for update to authenticated using(public.vcl_is_admin()) with check(public.vcl_is_admin());
drop policy if exists vcl_articles_admin_delete on public.vcl_articles;
create policy vcl_articles_admin_delete on public.vcl_articles for delete to authenticated using(public.vcl_is_admin());
create or replace function public.vcl_article_audit() returns trigger language plpgsql security definer set search_path=pg_catalog,public as $$
declare a public.vcl_articles;
begin
 if TG_OP='DELETE' then a:=old; else a:=new;end if;
 insert into public.vcl_audit(actor_id,action,target_id,details) values(auth.uid(),'article.'||lower(TG_OP),a.id::text,jsonb_build_object('title',a.title,'published',a.published));
 if TG_OP='DELETE' then return old;else return new;end if;
end $$;
drop trigger if exists vcl_article_audit_trigger on public.vcl_articles;
create trigger vcl_article_audit_trigger after insert or update or delete on public.vcl_articles for each row execute function public.vcl_article_audit();
revoke all on function public.vcl_article_audit() from public,anon,authenticated;
commit;
