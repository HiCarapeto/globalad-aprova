import type { Formato, Rede, StatusPauta, StatusVariante } from "@/generated/prisma/enums";

/** Peça pronta para a tela (datas em ISO, para atravessar para o navegador). */
export type PecaVista = {
  id: string;
  publicacaoId: string;
  titulo: string;
  rede: Rede;
  formato: Formato;
  status: StatusVariante;
  statusPauta: StatusPauta;
  data: string | null;
  dataTexto: string;
  hora: string;
  cliente: { id: string; nome: string; cor: string | null };
  miniatura: string | null;
  video: boolean;
  versao: number | null;
  nota: string | null;
  pedidoUso: boolean;
  href: string;
};

/** Para onde a equipe pode arrastar a peça no kanban, e com que ação. */
export type Alvo = { acao: string; abrir?: boolean; confirmar?: string };
