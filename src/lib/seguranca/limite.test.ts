import { describe, expect, it } from "vitest";
import { LimitadorJanela, MINUTO } from "./limite";

const relogio = (inicio = 1_000_000) => {
  let t = inicio;
  return { agora: () => t, andar: (ms: number) => (t += ms) };
};

describe("limite de requisições (janela deslizante)", () => {
  it("permite até o limite e bloqueia a seguinte", () => {
    const r = relogio();
    const l = new LimitadorJanela(100, r.agora);
    const item = [{ chave: "ip:login:1.2.3.4", regra: { limite: 3, janelaMs: MINUTO } }];
    expect(l.consumir(item).restante).toBe(2);
    expect(l.consumir(item).restante).toBe(1);
    expect(l.consumir(item).permitido).toBe(true);
    const b = l.consumir(item);
    expect(b.permitido).toBe(false);
    expect(b.reiniciaEmMs).toBe(MINUTO);
  });

  it("libera de novo quando a janela passa e não conta pedidos bloqueados", () => {
    const r = relogio();
    const l = new LimitadorJanela(100, r.agora);
    const item = [{ chave: "k", regra: { limite: 2, janelaMs: MINUTO } }];
    l.consumir(item);
    r.andar(30_000);
    l.consumir(item);
    for (let i = 0; i < 50; i++) expect(l.consumir(item).permitido).toBe(false);
    r.andar(30_001); // a primeira marca saiu da janela
    expect(l.consumir(item).permitido).toBe(true);
    expect(l.consumir(item).permitido).toBe(false);
  });

  it("avisa só no primeiro bloqueio seguido (para não encher o registro)", () => {
    const r = relogio();
    const l = new LimitadorJanela(100, r.agora);
    const item = [{ chave: "k", regra: { limite: 1, janelaMs: MINUTO } }];
    l.consumir(item);
    expect(l.consumir(item).primeiroBloqueio).toBe(true);
    expect(l.consumir(item).primeiroBloqueio).toBe(false);
    r.andar(MINUTO + 1);
    l.consumir(item);
    expect(l.consumir(item).primeiroBloqueio).toBe(true);
  });

  it("teto geral bloqueia mesmo com endereços diferentes (IP forjado ou ataque distribuído)", () => {
    const r = relogio();
    const l = new LimitadorJanela(1000, r.agora);
    const geral = { chave: "geral:login", regra: { limite: 5, janelaMs: MINUTO } };
    for (let i = 0; i < 5; i++) expect(l.consumir([geral, { chave: `ip:login:10.0.0.${i}`, regra: { limite: 3, janelaMs: MINUTO } }]).permitido).toBe(true);
    const b = l.consumir([geral, { chave: "ip:login:10.0.0.99", regra: { limite: 3, janelaMs: MINUTO } }]);
    expect(b.permitido).toBe(false);
    expect(b.chave).toBe("geral:login");
  });

  it("não conta no teto geral um pedido barrado pelo limite do cliente", () => {
    const r = relogio();
    const l = new LimitadorJanela(1000, r.agora);
    const geral = { chave: "g", regra: { limite: 10, janelaMs: MINUTO } };
    const cliente = { chave: "c", regra: { limite: 2, janelaMs: MINUTO } };
    l.consumir([geral, cliente]);
    l.consumir([geral, cliente]);
    for (let i = 0; i < 20; i++) l.consumir([geral, cliente]);
    // o teto geral ainda tem 8 vagas para outros clientes
    expect(l.consumir([geral, { chave: "outro", regra: cliente.regra }]).permitido).toBe(true);
  });

  it("memória limitada: chaves mais antigas saem primeiro", () => {
    const l = new LimitadorJanela(50);
    for (let i = 0; i < 500; i++) l.consumir([{ chave: `ip:${i}`, regra: { limite: 5, janelaMs: MINUTO } }]);
    expect(l.tamanho).toBeLessThanOrEqual(50);
  });
});
