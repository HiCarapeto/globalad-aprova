/**
 * Limite de tentativas em memória (uma janela por chave).
 * Basta para um único contêiner do app; se um dia houver vários, mover para o banco.
 */
type Janela = { inicio: number; tentativas: number };

export class LimiteDeTentativas {
  private janelas = new Map<string, Janela>();

  constructor(
    private readonly maximo: number,
    private readonly duracaoMs: number,
  ) {}

  /** Registra uma tentativa. Devolve false se a chave passou do limite. */
  registrar(chave: string, agora = Date.now()): boolean {
    this.limpar(agora);
    const janela = this.janelas.get(chave);
    if (!janela || agora - janela.inicio >= this.duracaoMs) {
      this.janelas.set(chave, { inicio: agora, tentativas: 1 });
      return true;
    }
    janela.tentativas += 1;
    return janela.tentativas <= this.maximo;
  }

  /** Esquece a chave (por exemplo, depois de um login certo). */
  zerar(chave: string) {
    this.janelas.delete(chave);
  }

  private limpar(agora: number) {
    if (this.janelas.size < 5000) return;
    for (const [chave, janela] of this.janelas) {
      if (agora - janela.inicio >= this.duracaoMs) this.janelas.delete(chave);
    }
  }
}

const QUINZE_MINUTOS = 15 * 60 * 1000;

/** Login: 10 tentativas por e-mail e 30 por IP a cada 15 minutos. */
export const limiteLoginPorEmail = new LimiteDeTentativas(10, QUINZE_MINUTOS);
export const limiteLoginPorIp = new LimiteDeTentativas(30, QUINZE_MINUTOS);
/** "Esqueci minha senha": 3 e-mails por endereço e 10 por IP a cada 15 minutos. */
export const limiteRedefinicaoPorEmail = new LimiteDeTentativas(3, QUINZE_MINUTOS);
export const limiteRedefinicaoPorIp = new LimiteDeTentativas(10, QUINZE_MINUTOS);
