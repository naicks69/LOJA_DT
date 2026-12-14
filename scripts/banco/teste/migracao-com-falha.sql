-- Migração que falha (teste), dentro de uma transação: no ensaio ela falha e a produção
-- nem é tocada.
BEGIN;
ALTER TABLE clientes ADD COLUMN apelido text;
UPDATE clientes SET apelido = left(nome, 10) WHERE id <= 100;
ALTER TABLE pedidos ADD CONSTRAINT pedidos_total_alto CHECK (total > 100000);
COMMIT;
