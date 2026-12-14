-- Migração segura (teste): coluna nova com valor padrão e índice, numa transação.
BEGIN;
ALTER TABLE pedidos ADD COLUMN canal text NOT NULL DEFAULT 'site';
CREATE INDEX pedidos_canal ON pedidos (canal);
COMMIT;
