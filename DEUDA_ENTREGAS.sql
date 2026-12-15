-- Habilita el estado 'D' (Deuda) en el registro de entregas.
-- Ejecutar en Supabase: SQL Editor.

alter table registro_entregas drop constraint if exists registro_entregas_estado_check;
alter table registro_entregas
  add constraint registro_entregas_estado_check check (estado in ('P', 'D', 'E'));
