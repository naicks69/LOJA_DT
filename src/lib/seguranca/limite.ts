/**
 * Limite de requisições em memória, por janela deslizante.
 *
 * Vale para um processo Node só — é o caso do serviço atual no Render (uma instância). Se o site passar a
 * rodar em mais de uma instância, cada uma contaria à parte: troque o armazenamento por um compartilhado
 * (Redis, Valkey ou similar) mantendo esta mesma interface. Um reinício do servidor zera as contagens.
 */

export interface Regra {
  /** Quantas requisições cabem na janela. */
  limite: number;
  janelaMs: number;
}

export interface Item {
  chave: string;
  regra: Regra;
}

export interface Resultado {
  permitido: boolean;
  /** Regra que decidiu: a que bloqueou ou, se passou, a mais apertada. */
  regra: Regra;
  chave: string;
  restante: number;
  /** Em quanto tempo abre espaço de novo (ms). */
  reiniciaEmMs: number;
  /** Verdadeiro só no primeiro bloqueio seguido de uma chave — usado para não encher o registro. */
  primeiroBloqueio: boolean;
}

interface Registro {
  marcas: number[];
  avisado: boolean;
}

export class LimitadorJanela {
  private readonly mapa = new Map<string, Registro>();

  /**
   * @param maxChaves teto de chaves guardadas; passando dele, as mais antigas saem primeiro, para a memória
   *   não crescer sem fim com muitos endereços diferentes.
   */
  constructor(
    private readonly maxChaves = 20_000,
    private readonly agora: () => number = Date.now,
  ) {}

  private registro(chave: string, t: number, janelaMs: number): Registro {
    let reg = this.mapa.get(chave);
    if (reg) this.mapa.delete(chave); // reinsere no fim: a ordem do Map vira "usada por último"
    else reg = { marcas: [], avisado: false };
    this.mapa.set(chave, reg);
    const inicio = t - janelaMs;
    let i = 0;
    while (i < reg.marcas.length && reg.marcas[i] <= inicio) i++;
    if (i) reg.marcas.splice(0, i);
    return reg;
  }

  /**
   * Confere todas as regras e só conta a requisição se todas tiverem espaço (ex.: limite por endereço e
   * teto geral). Requisições bloqueadas não contam, para o bloqueio terminar quando a janela passa.
   */
  consumir(itens: Item[]): Resultado {
    if (!itens.length) throw new Error("consumir: nenhuma regra");
    const t = this.agora();
    const regs = itens.map((it) => this.registro(it.chave, t, it.regra.janelaMs));
    const reinicio = (r: Registro, it: Item) => (r.marcas.length ? Math.max(0, r.marcas[0] + it.regra.janelaMs - t) : it.regra.janelaMs);

    let bloqueio: Resultado | undefined;
    for (let i = 0; i < itens.length; i++) {
      const it = itens[i];
      const r = regs[i];
      if (r.marcas.length < it.regra.limite) continue;
      const espera = reinicio(r, it);
      if (!bloqueio || espera > bloqueio.reiniciaEmMs) {
        bloqueio = { permitido: false, regra: it.regra, chave: it.chave, restante: 0, reiniciaEmMs: espera, primeiroBloqueio: !r.avisado };
      }
    }
    if (bloqueio) {
      for (let i = 0; i < itens.length; i++) if (itens[i].chave === bloqueio.chave) regs[i].avisado = true;
      this.podar();
      return bloqueio;
    }

    let resultado: Resultado | undefined;
    for (let i = 0; i < itens.length; i++) {
      const it = itens[i];
      const r = regs[i];
      r.marcas.push(t);
      r.avisado = false;
      const restante = it.regra.limite - r.marcas.length;
      if (!resultado || restante < resultado.restante) {
        resultado = { permitido: true, regra: it.regra, chave: it.chave, restante, reiniciaEmMs: reinicio(r, it), primeiroBloqueio: false };
      }
    }
    this.podar();
    return resultado!;
  }

  private podar() {
    while (this.mapa.size > this.maxChaves) {
      const antiga = this.mapa.keys().next().value;
      if (antiga === undefined) break;
      this.mapa.delete(antiga);
    }
  }

  get tamanho(): number {
    return this.mapa.size;
  }

  limpar(): void {
    this.mapa.clear();
  }
}

export const MINUTO = 60_000;
export const HORA = 60 * MINUTO;
