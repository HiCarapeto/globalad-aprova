import type { Papel, TipoToken, Usuario } from "@/generated/prisma/client";
import { definirClientesDoUsuario, motivoParaNaoTirarAcesso } from "@/lib/clientes";
import { db } from "@/lib/db";
import { FalhaNoEnvio, enviarEmail } from "@/lib/email/enviar";
import { emailDeConvite, emailDeRedefinicao } from "@/lib/email/modelos";
import {
  motivoParaNaoDesativar,
  motivoParaNaoMudarPapel,
  PAPEIS,
  statusAoReativar,
} from "@/lib/regras-usuarios";
import {
  emailValido,
  gerarHashSenha,
  hashDoToken,
  normalizarEmail,
  problemaNaSenha,
} from "@/lib/seguranca";
import { encerrarTodasAsSessoes } from "@/lib/sessao";
import { buscarToken, emitirLink, invalidarLinks, VALIDADE_MS } from "@/lib/tokens";

/** Resultado das operações da tela: ok, ou a mensagem para o usuário. */
export type Resultado = { ok: true; aviso?: string } | { ok: false; erro: string };

const ok = (aviso?: string): Resultado => ({ ok: true, aviso });
const erro = (mensagem: string): Resultado => ({ ok: false, erro: mensagem });

function adminsAtivos() {
  return db().usuario.count({ where: { papel: "admin", status: "ativo" } });
}

export function listarUsuarios() {
  return db().usuario.findMany({
    orderBy: [{ status: "asc" }, { nome: "asc" }],
    include: { clientes: { where: { cliente: { excluidoEm: null } }, select: { clienteId: true } } },
  });
}

async function enviarConvite(usuario: Usuario): Promise<string | undefined> {
  const link = await emitirLink(usuario.id, "convite");
  try {
    await enviarEmail(
      emailDeConvite({
        nome: usuario.nome,
        para: usuario.email,
        link,
        validadeHoras: VALIDADE_MS.convite / 3_600_000,
      }),
    );
    return undefined;
  } catch (e) {
    if (e instanceof FalhaNoEnvio) return "O e-mail de convite não saiu. Tente “Reenviar convite” daqui a pouco.";
    throw e;
  }
}

export async function convidarUsuario(dados: {
  nome: string;
  email: string;
  papel: string;
  clienteIds?: string[];
}): Promise<Resultado> {
  const nome = dados.nome.trim();
  const email = normalizarEmail(dados.email);
  const papel = dados.papel as Papel;
  if (!nome) return erro("Informe o nome.");
  if (nome.length > 120) return erro("O nome pode ter no máximo 120 caracteres.");
  if (!emailValido(email)) return erro("Informe um e-mail válido.");
  if (!PAPEIS.includes(papel)) return erro("Escolha o papel.");
  if (await db().usuario.findUnique({ where: { email } })) return erro("Já existe um usuário com este e-mail.");

  const usuario = await db().usuario.create({ data: { nome, email, papel, status: "convidado" } });
  if (dados.clienteIds?.length) await definirClientesDoUsuario(usuario.id, dados.clienteIds);
  const aviso = await enviarConvite(usuario);
  return aviso ? ok(`Usuário criado. ${aviso}`) : ok(`Convite enviado para ${email}.`);
}

export async function reenviarConvite(id: string): Promise<Resultado> {
  const usuario = await db().usuario.findUnique({ where: { id } });
  if (!usuario) return erro("Usuário não encontrado.");
  if (usuario.status !== "convidado") return erro("Só dá para reenviar o convite de quem ainda não criou a senha.");
  const aviso = await enviarConvite(usuario);
  return aviso ? erro(aviso) : ok(`Convite reenviado para ${usuario.email}.`);
}

export async function atualizarUsuario(
  id: string,
  dados: { nome: string; papel: string; clienteIds?: string[] },
  autorId: string,
): Promise<Resultado> {
  const alvo = await db().usuario.findUnique({ where: { id } });
  if (!alvo) return erro("Usuário não encontrado.");
  const nome = dados.nome.trim();
  const papel = dados.papel as Papel;
  if (!nome) return erro("Informe o nome.");
  if (nome.length > 120) return erro("O nome pode ter no máximo 120 caracteres.");
  if (!PAPEIS.includes(papel)) return erro("Escolha o papel.");
  const motivo = motivoParaNaoMudarPapel(alvo, papel, autorId, await adminsAtivos());
  if (motivo) return erro(motivo);

  // Aprovador precisa continuar Cliente; responsável não pode virar Cliente
  if (papel !== alvo.papel) {
    const funcao = await db().cliente.findFirst({
      where: {
        excluidoEm: null,
        OR: [
          ...(papel !== "cliente" ? [{ aprovadorId: id }] : []),
          ...(papel === "cliente" ? [{ responsavelId: id }] : []),
        ],
      },
      select: { nome: true, aprovadorId: true },
    });
    if (funcao) {
      const qual = funcao.aprovadorId === id ? "aprovador" : "responsável";
      return erro(`${alvo.nome} é ${qual} de ${funcao.nome}. Troque o ${qual} desse cliente antes de mudar o papel.`);
    }
  }

  // Confere tudo antes de salvar qualquer coisa
  if (dados.clienteIds && papel !== "admin") {
    const bloqueio = await motivoParaNaoTirarAcesso(alvo, dados.clienteIds);
    if (bloqueio) return erro(bloqueio);
  }

  await db().usuario.update({ where: { id }, data: { nome, papel } });
  if (dados.clienteIds) {
    const r = await definirClientesDoUsuario(id, papel === "admin" ? [] : dados.clienteIds);
    if (!r.ok) return erro(r.erro);
  }
  return ok("Usuário atualizado.");
}

export async function desativarUsuario(id: string, autorId: string): Promise<Resultado> {
  const alvo = await db().usuario.findUnique({ where: { id } });
  if (!alvo) return erro("Usuário não encontrado.");
  const motivo = motivoParaNaoDesativar(alvo, autorId, await adminsAtivos());
  if (motivo) return erro(motivo);
  await db().usuario.update({ where: { id }, data: { status: "desativado" } });
  await encerrarTodasAsSessoes(id);
  await invalidarLinks(id);
  return ok(`${alvo.nome} foi desativado e saiu de todos os dispositivos.`);
}

export async function reativarUsuario(id: string): Promise<Resultado> {
  const alvo = await db().usuario.findUnique({ where: { id } });
  if (!alvo) return erro("Usuário não encontrado.");
  if (alvo.status !== "desativado") return erro("Este usuário não está desativado.");
  const status = statusAoReativar(Boolean(alvo.hashSenha));
  await db().usuario.update({ where: { id }, data: { status } });
  return ok(
    status === "ativo"
      ? `${alvo.nome} foi reativado e já pode entrar com a senha de antes.`
      : `${alvo.nome} foi reativado. Use “Reenviar convite” para ele criar a senha.`,
  );
}

/**
 * "Esqueci minha senha": manda o link só se a conta existe e está ativa,
 * mas a resposta para a tela é sempre a mesma (não revela quem tem conta).
 */
export async function pedirRedefinicao(emailInformado: string): Promise<void> {
  const email = normalizarEmail(emailInformado);
  if (!emailValido(email)) return;
  const usuario = await db().usuario.findUnique({ where: { email } });
  if (!usuario || usuario.status !== "ativo") return;
  const link = await emitirLink(usuario.id, "redefinicao");
  await enviarEmail(
    emailDeRedefinicao({
      nome: usuario.nome,
      para: usuario.email,
      link,
      validadeMinutos: VALIDADE_MS.redefinicao / 60_000,
    }),
  ).catch((e) => {
    if (!(e instanceof FalhaNoEnvio)) throw e;
  });
}

/**
 * Define a senha a partir de um link (convite ou redefinição) e consome o link.
 * Na redefinição, encerra as sessões abertas em outros dispositivos.
 */
export async function definirSenhaPorLink(
  token: string,
  tipo: TipoToken,
  senha: string,
  confirmacao: string,
): Promise<{ ok: true; usuarioId: string } | { ok: false; erro: string }> {
  const problema = problemaNaSenha(senha, confirmacao);
  if (problema) return { ok: false, erro: problema };

  const registro = await buscarToken(token, tipo);
  if (!registro) return { ok: false, erro: "Este link venceu ou já foi usado. Peça um novo." };

  const hashSenha = await gerarHashSenha(senha);
  const consumido = await db().$transaction(async (tx) => {
    // Marca como usado só se ninguém usou antes (dois cliques ao mesmo tempo)
    const { count } = await tx.token.updateMany({
      where: { hashToken: hashDoToken(token), usadoEm: null },
      data: { usadoEm: new Date() },
    });
    if (count !== 1) return false;
    await tx.usuario.update({
      where: { id: registro.usuarioId },
      data: { hashSenha, status: "ativo" },
    });
    return true;
  });
  if (!consumido) return { ok: false, erro: "Este link venceu ou já foi usado. Peça um novo." };

  if (tipo === "redefinicao") await encerrarTodasAsSessoes(registro.usuarioId);
  await invalidarLinks(registro.usuarioId);
  return { ok: true, usuarioId: registro.usuarioId };
}
