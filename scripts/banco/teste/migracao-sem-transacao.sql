-- Migração que falha no meio e SEM transação (teste): deixa a produção pela metade,
-- com preços alterados. É o caso em que o backup de antes é o caminho de volta.
ALTER TABLE produtos ADD COLUMN preco_antigo numeric(12, 2);
UPDATE produtos SET preco_antigo = preco, preco = round(preco * 1.1, 2) WHERE id <= 100;
ALTER TABLE produtos ADD CONSTRAINT produtos_sku_curto CHECK (length(sku) < 3);
