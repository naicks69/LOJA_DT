-- Papéis com o mínimo de permissão para o banco da DT Log (modelo).
--
-- Rodar UMA vez, como o usuário dono do banco (no Render, o usuário criado com o banco),
-- depois que as tabelas existirem:
--
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 \
--        -v senha_app="$SENHA_APP" -v senha_backup="$SENHA_BACKUP" -f scripts/banco/papeis.sql
--
-- As senhas vêm de variáveis de ambiente, nunca deste arquivo. Resultado:
--   dono       (já existe) cria e altera tabelas: só migrações usam este usuário
--   dt_app     o site: lê e grava linhas; não cria, não altera e não apaga tabelas
--   dt_backup  o backup: só leitura, e qualquer transação dele já começa somente leitura
--
-- Não depende de papéis reservados (pg_read_all_data etc.), que um banco gerenciado pode
-- não deixar conceder: funciona com um dono sem superusuário (testado assim).

\set ON_ERROR_STOP on

CREATE ROLE dt_app LOGIN PASSWORD :'senha_app' CONNECTION LIMIT 20;
-- Cada backup usa 2 conexões (a sessão que congela o instante + o pg_dump): 5 permite 2 ao mesmo tempo.
CREATE ROLE dt_backup LOGIN PASSWORD :'senha_backup' CONNECTION LIMIT 5;

-- Ninguém além do dono cria objetos no esquema public.
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO dt_app, dt_backup;

SELECT format('GRANT CONNECT ON DATABASE %I TO dt_app, dt_backup', current_database()) \gexec

-- Site: só linhas (SELECT/INSERT/UPDATE/DELETE) e uso das sequências.
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO dt_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO dt_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO dt_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO dt_app;
ALTER ROLE dt_app SET statement_timeout = '30s';

-- Backup: só leitura de tudo (inclusive tabelas criadas depois, pelas migrações do dono).
GRANT SELECT ON ALL TABLES IN SCHEMA public TO dt_backup;
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO dt_backup;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO dt_backup;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON SEQUENCES TO dt_backup;
ALTER ROLE dt_backup SET default_transaction_read_only = on;
