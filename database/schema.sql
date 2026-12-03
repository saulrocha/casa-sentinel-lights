-- Casa Segura IoT - Trilha A (Domotica e Acessibilidade)
-- Esquema do banco de dados (Supabase / PostgreSQL)

-- Historico de telemetria enviada pelo ESP32
create table leituras (
  id bigint generated always as identity primary key,
  created_at timestamptz default now(),
  presenca boolean,
  luz int,
  escuro boolean,
  lampada boolean,
  alarme_armado boolean
);

-- Historico de comandos enviados pelo app (quem acionou e quando)
create table comandos (
  id bigint generated always as identity primary key,
  created_at timestamptz default now(),
  comando text not null,       -- 'lampada' ou 'alarme'
  valor boolean not null,      -- ligar (true) ou desligar (false)
  usuario text default 'admin',
  executado boolean default false
);

-- Politicas de acesso abertas: adequadas apenas para demonstracao academica
alter table leituras enable row level security;
alter table comandos enable row level security;

create policy "leituras_todos" on leituras for all using (true) with check (true);
create policy "comandos_todos" on comandos for all using (true) with check (true);

-- Atualizacao em tempo real no app
alter publication supabase_realtime add table leituras;
alter publication supabase_realtime add table comandos;
