-- Registro y contador de visitas al catálogo público de productos.
-- Ejecutar en Supabase: SQL Editor. Es seguro ejecutarlo más de una vez.

create table if not exists public.visitas_catalogo (
  id uuid primary key default gen_random_uuid(),
  visitante_id text not null,
  producto_id text,
  created_at timestamptz not null default now()
);

create index if not exists visitas_catalogo_created_at_idx
  on public.visitas_catalogo (created_at desc);

create index if not exists visitas_catalogo_visitante_idx
  on public.visitas_catalogo (visitante_id);

alter table public.visitas_catalogo enable row level security;

-- Cualquier visitante (incluso sin iniciar sesión) puede registrar su visita.
drop policy if exists "visitas_insert_publico" on public.visitas_catalogo;
create policy "visitas_insert_publico" on public.visitas_catalogo
  for insert to anon, authenticated with check (true);

-- Solo usuarios autenticados pueden ver el registro completo (panel de administración).
drop policy if exists "auth_full" on public.visitas_catalogo;
create policy "auth_full" on public.visitas_catalogo
  for all to authenticated using (true) with check (true);

grant insert on public.visitas_catalogo to anon, authenticated;
grant select, update, delete on public.visitas_catalogo to authenticated;
