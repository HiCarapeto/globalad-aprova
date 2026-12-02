import type { Papel, StatusUsuario } from "@/generated/prisma/client";

/** Regras de quem pode mudar o quê na tela de usuários (sem banco: testáveis). */

type Alvo = { id: string; papel: Papel; status: StatusUsuario };

export const PAPEIS: Papel[] = ["admin", "equipe", "cliente"];

export const ROTULO_PAPEL: Record<Papel, string> = {
  admin: "Admin",
  equipe: "Equipe",
  cliente: "Cliente",
};

export const ROTULO_STATUS: Record<StatusUsuario, string> = {
  convidado: "Convidado",
  ativo: "Ativo",
  desativado: "Desativado",
};

/** Devolve o motivo do bloqueio, ou null se pode. */
export function motivoParaNaoDesativar(alvo: Alvo, autorId: string, adminsAtivos: number): string | null {
  if (alvo.id === autorId) return "Você não pode desativar o seu próprio acesso.";
  if (alvo.status === "desativado") return "Este usuário já está desativado.";
  if (alvo.papel === "admin" && alvo.status === "ativo" && adminsAtivos <= 1)
    return "Este é o único admin ativo. Promova outra pessoa a admin antes de desativá-lo.";
  return null;
}

export function motivoParaNaoMudarPapel(
  alvo: Alvo,
  novoPapel: Papel,
  autorId: string,
  adminsAtivos: number,
): string | null {
  if (alvo.papel === novoPapel) return null;
  if (alvo.id === autorId) return "Você não pode mudar o seu próprio papel.";
  if (alvo.papel === "admin" && alvo.status === "ativo" && adminsAtivos <= 1)
    return "Este é o único admin ativo. Promova outra pessoa a admin antes.";
  return null;
}

/** Status ao reativar: volta a ativo se já tinha senha; senão, continua convidado. */
export function statusAoReativar(temSenha: boolean): StatusUsuario {
  return temSenha ? "ativo" : "convidado";
}
