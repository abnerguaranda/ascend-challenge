-- Base compartida del reto. Se corre una vez en un proyecto nuevo de Supabase.
-- Solo entra la cuenta del grupo (abnerguaranda@users.noreply.github.com). Nadie más puede leer ni escribir, aunque tenga la clave pública.

create table if not exists public.docs (
  coll text not null check (coll ~ '^[a-z]{1,30}$'),
  id text not null check (id ~ '^[A-Za-z0-9_.-]{1,80}$'),
  data jsonb not null default '{}'::jsonb check (pg_column_size(data) < 200000),
  deleted boolean not null default false,
  updated_at timestamptz not null default clock_timestamp(),
  primary key (coll, id)
);
create index if not exists docs_updated on public.docs (updated_at);

create or replace function public.docs_touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := clock_timestamp(); return new; end $$;
revoke all on function public.docs_touch() from public, anon, authenticated;
drop trigger if exists docs_touch on public.docs;
create trigger docs_touch before insert or update on public.docs for each row execute function public.docs_touch();

-- Guarda cómo estaba cada registro antes de un cambio, por si alguien borra o edita por error. La app no lo lee.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.docs_history (at timestamptz not null default now(), coll text, id text, data jsonb, deleted boolean);
create or replace function private.docs_keep() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.data is distinct from new.data or old.deleted is distinct from new.deleted then
    insert into private.docs_history (coll, id, data, deleted) values (old.coll, old.id, old.data, old.deleted);
  end if;
  return null;
end $$;
drop trigger if exists docs_keep on public.docs;
create trigger docs_keep after update on public.docs for each row execute function private.docs_keep();

alter table public.docs enable row level security;
revoke all on public.docs from anon, authenticated;
grant select, insert, update on public.docs to authenticated;

drop policy if exists grupo_lee on public.docs;
drop policy if exists grupo_agrega on public.docs;
drop policy if exists grupo_cambia on public.docs;
create policy grupo_lee on public.docs for select to authenticated using ((select auth.jwt() ->> 'email') = 'abnerguaranda@users.noreply.github.com');
create policy grupo_agrega on public.docs for insert to authenticated with check ((select auth.jwt() ->> 'email') = 'abnerguaranda@users.noreply.github.com');
create policy grupo_cambia on public.docs for update to authenticated using ((select auth.jwt() ->> 'email') = 'abnerguaranda@users.noreply.github.com') with check ((select auth.jwt() ->> 'email') = 'abnerguaranda@users.noreply.github.com');

-- Fotos y PDF, en una carpeta privada
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('reto', 'reto', false, 20971520, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists grupo_ve_archivos on storage.objects;
drop policy if exists grupo_sube_archivos on storage.objects;
create policy grupo_ve_archivos on storage.objects for select to authenticated using (bucket_id = 'reto' and (select auth.jwt() ->> 'email') = 'abnerguaranda@users.noreply.github.com');
create policy grupo_sube_archivos on storage.objects for insert to authenticated with check (bucket_id = 'reto' and (select auth.jwt() ->> 'email') = 'abnerguaranda@users.noreply.github.com');

-- Nadie más puede registrarse en este proyecto: solo existe la cuenta del grupo
create or replace function private.solo_grupo() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.email is distinct from 'abnerguaranda@users.noreply.github.com' then raise exception 'Registro cerrado'; end if;
  return new;
end $$;
drop trigger if exists solo_grupo on auth.users;
create trigger solo_grupo before insert or update of email on auth.users for each row execute function private.solo_grupo();
