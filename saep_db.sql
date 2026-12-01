-- Executado em transação pelo inicializador, que parametriza clinica.seed.
create table if not exists public.perfis (
 id uuid primary key references auth.users(id) on delete cascade,
 nome text not null check (btrim(nome) <> ''),
 sessao_hash text unique, ultima_atividade timestamptz
);
create table if not exists public.tutores (
 id uuid primary key default gen_random_uuid(),
 nome text not null check (btrim(nome) <> ''),
 telefone text not null check (telefone ~ '^[0-9]{10,11}$'),
 cpf_cifrado text not null, cpf_indice text not null unique
);
create table if not exists public.pets (
 id uuid primary key default gen_random_uuid(),
 nome text not null check (btrim(nome) <> ''),
 especie text not null check (btrim(especie) <> ''),
 raca text not null check (btrim(raca) <> ''),
 tutor_id uuid not null references public.tutores(id)
);
create table if not exists public.agendamentos (
 id uuid primary key default gen_random_uuid(),
 pet_id uuid not null references public.pets(id),
 data date not null, hora time not null, motivo text not null check (btrim(motivo) <> '')
);
create index if not exists pets_tutor on public.pets(tutor_id);
create index if not exists agenda_pet on public.agendamentos(pet_id);
create index if not exists agenda_ordem on public.agendamentos(data,hora);
alter table public.perfis enable row level security;
alter table public.tutores enable row level security;
alter table public.pets enable row level security;
alter table public.agendamentos enable row level security;
revoke all on public.perfis,public.tutores,public.pets,public.agendamentos from public,anon,authenticated;
grant select,insert,update on public.perfis,public.tutores,public.pets,public.agendamentos to service_role;

create or replace function public.validar_sessao(token_hash text, tocar boolean)
returns table(id uuid,nome text,ultima_atividade timestamptz)
language plpgsql security invoker set search_path = '' as $$
begin
 if tocar then
  return query update public.perfis p set ultima_atividade=clock_timestamp()
   where p.sessao_hash=token_hash and p.ultima_atividade > clock_timestamp()-interval '30 minutes'
   returning p.id,p.nome,p.ultima_atividade;
 else
  return query select p.id,p.nome,p.ultima_atividade from public.perfis p where p.sessao_hash=token_hash
   and p.ultima_atividade > clock_timestamp()-interval '30 minutes';
 end if;
end $$;
revoke all on function public.validar_sessao(text,boolean) from public,anon,authenticated;
grant execute on function public.validar_sessao(text,boolean) to service_role;

-- Cria conta e perfil na mesma transação do Supabase Auth.
create schema if not exists petpauta_privado;
revoke all on schema petpauta_privado from public, anon, authenticated;
create or replace function petpauta_privado.perfil_do_convidado()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
 if new.raw_app_meta_data->>'petpauta_funcionario' = 'true' then
  insert into public.perfis(id,nome) values(new.id,new.raw_user_meta_data->>'nome') on conflict(id) do nothing;
 end if;
 return new;
end $$;
revoke all on function petpauta_privado.perfil_do_convidado() from public, anon, authenticated;
create or replace trigger petpauta_perfil_do_convidado after insert or update of raw_app_meta_data on auth.users
for each row execute function petpauta_privado.perfil_do_convidado();

insert into public.perfis(id,nome)
select id,nome from jsonb_to_recordset(current_setting('clinica.seed')::jsonb->'perfis') as s(id uuid,nome text)
on conflict(id) do nothing;
insert into public.tutores(id,nome,telefone,cpf_cifrado,cpf_indice)
select id,nome,telefone,cpf_cifrado,cpf_indice from jsonb_to_recordset(current_setting('clinica.seed')::jsonb->'tutores')
as s(id uuid,nome text,telefone text,cpf_cifrado text,cpf_indice text) on conflict(id) do nothing;
insert into public.pets(id,nome,especie,raca,tutor_id) values
('20000000-0000-4000-8000-000000000001','Amora','Gato','Siamês','10000000-0000-4000-8000-000000000001'),
('20000000-0000-4000-8000-000000000002','Bento','Cão','Sem raça definida','10000000-0000-4000-8000-000000000002'),
('20000000-0000-4000-8000-000000000003','Pipa','Coelho','Mini lop','10000000-0000-4000-8000-000000000003')
on conflict(id) do nothing;
insert into public.agendamentos(id,pet_id,data,hora,motivo) values
('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',current_date+1,'09:00','Avaliação anual'),
('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002',current_date+3,'14:30','Vacinação'),
('30000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000003',current_date+5,'10:15','Retorno')
on conflict(id) do nothing;
