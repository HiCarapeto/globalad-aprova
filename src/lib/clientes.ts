import type { Usuario } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { criarPasta, DriveNaoConfigurado, driveConfigurado, FalhaNoDrive, renomearPasta } from "@/lib/google/drive";
import { validarCliente, type Entrada } from "@/lib/regras-clientes";
import type { Resultado } from "@/lib/usuarios";

const ok = (aviso?: string): Resultado => ({ ok: true, aviso });
const erro = (mensagem: string): Resultado => ({ ok: false, erro: mensagem });

/** Clientes que a pessoa vê: admin vê todos; os demais, só os atribuídos. */
export function clientesVisiveis(usuario: Pick<Usuario, "id" | "papel">) {
  return db().cliente.findMany({
    where: {
      excluidoEm: null,
      ...(usuario.papel === "admin" ? {} : { usuarios: { some: { usuarioId: usuario.id } } }),
    },
    orderBy: { nome: "asc" },
    include: {
      aprovador: { select: { id: true, nome: true } },
      responsavel: { select: { id: true, nome: true } },
    },
  });
}

export async function podeVerCliente(usuario: Pick<Usuario, "id" | "papel">, clienteId: string) {
  const cliente = await db().cliente.findFirst({
    where: {
      id: clienteId,
      excluidoEm: null,
      ...(usuario.papel === "admin" ? {} : { usuarios: { some: { usuarioId: usuario.id } } }),
    },
    select: { id: true },
  });
  return Boolean(cliente);
}

export function clientesExcluidos() {
  return db().cliente.findMany({ where: { excluidoEm: { not: null } }, orderBy: { excluidoEm: "desc" } });
}

export function obterCliente(id: string) {
  return db().cliente.findFirst({ where: { id, excluidoEm: null } });
}

/** Pessoas que podem ser aprovador (cliente) e responsável (equipe/admin). */
export async function opcoesDePessoas() {
  const ativos = await db().usuario.findMany({
    where: { status: { not: "desativado" } },
    orderBy: { nome: "asc" },
    select: { id: true, nome: true, email: true, papel: true },
  });
  return {
    aprovadores: ativos.filter((u) => u.papel === "cliente"),
    responsaveis: ativos.filter((u) => u.papel !== "cliente"),
  };
}

async function conferirPessoas(aprovadorId: string | null, responsavelId: string | null): Promise<string | null> {
  if (aprovadorId) {
    const u = await db().usuario.findUnique({ where: { id: aprovadorId } });
    if (!u || u.papel !== "cliente" || u.status === "desativado")
      return "O aprovador precisa ser um usuário ativo do tipo Cliente.";
  }
  if (responsavelId) {
    const u = await db().usuario.findUnique({ where: { id: responsavelId } });
    if (!u || u.papel === "cliente" || u.status === "desativado")
      return "O responsável precisa ser um usuário ativo da equipe ou admin.";
  }
  return null;
}

/** Garante que aprovador e responsável vejam o cliente. */
async function darAcesso(clienteId: string, usuarioIds: (string | null)[]) {
  for (const usuarioId of usuarioIds) {
    if (!usuarioId) continue;
    await db().usuarioCliente.upsert({
      where: { usuarioId_clienteId: { usuarioId, clienteId } },
      create: { usuarioId, clienteId },
      update: {},
    });
  }
}

function mensagemDoDrive(e: unknown): string {
  if (e instanceof DriveNaoConfigurado) return "O Google Drive ainda não está configurado: a pasta do cliente não foi criada.";
  if (e instanceof FalhaNoDrive) return `A pasta no Drive não foi criada: ${e.message}`;
  throw e;
}

/** Cria a pasta do cliente no Drive compartilhado. Devolve o aviso se não deu certo. */
async function tentarCriarPasta(clienteId: string, nome: string): Promise<string | undefined> {
  if (!driveConfigurado()) return "O Google Drive ainda não está configurado: a pasta do cliente não foi criada.";
  try {
    const pastaDriveId = await criarPasta(nome);
    await db().cliente.update({ where: { id: clienteId }, data: { pastaDriveId } });
    return undefined;
  } catch (e) {
    return mensagemDoDrive(e);
  }
}

export async function criarCliente(entrada: Entrada): Promise<Resultado & { id?: string }> {
  const v = validarCliente(entrada);
  if (!v.ok) return erro(v.erro);
  const problema = await conferirPessoas(v.dados.aprovadorId, v.dados.responsavelId);
  if (problema) return erro(problema);

  const cliente = await db().cliente.create({ data: v.dados });
  await darAcesso(cliente.id, [v.dados.aprovadorId, v.dados.responsavelId]);
  const aviso = await tentarCriarPasta(cliente.id, cliente.nome);
  return {
    ok: true,
    id: cliente.id,
    aviso: aviso ? `Cliente cadastrado. ${aviso}` : "Cliente cadastrado e pasta criada no Drive.",
  };
}

export async function atualizarCliente(id: string, entrada: Entrada): Promise<Resultado> {
  const atual = await obterCliente(id);
  if (!atual) return erro("Cliente não encontrado.");
  const v = validarCliente(entrada);
  if (!v.ok) return erro(v.erro);
  const problema = await conferirPessoas(v.dados.aprovadorId, v.dados.responsavelId);
  if (problema) return erro(problema);

  await db().cliente.update({ where: { id }, data: v.dados });
  await darAcesso(id, [v.dados.aprovadorId, v.dados.responsavelId]);

  // Mantém o nome da pasta igual ao do cliente
  if (atual.pastaDriveId && atual.nome !== v.dados.nome) {
    try {
      await renomearPasta(atual.pastaDriveId, v.dados.nome);
    } catch (e) {
      return ok(`Cliente salvo, mas a pasta no Drive não foi renomeada. ${mensagemDoDrive(e)}`);
    }
  }
  return ok("Cliente salvo.");
}

/** Tenta de novo criar a pasta de um cliente que ficou sem. */
export async function criarPastaDoCliente(id: string): Promise<Resultado> {
  const cliente = await obterCliente(id);
  if (!cliente) return erro("Cliente não encontrado.");
  if (cliente.pastaDriveId) return ok("O cliente já tem pasta no Drive.");
  const aviso = await tentarCriarPasta(cliente.id, cliente.nome);
  return aviso ? erro(aviso) : ok(`Pasta de ${cliente.nome} criada no Drive.`);
}

/** Exclusão lógica: o cliente vai para a lixeira; a pasta no Drive continua. */
export async function excluirCliente(id: string): Promise<Resultado> {
  const cliente = await obterCliente(id);
  if (!cliente) return erro("Cliente não encontrado.");
  await db().cliente.update({ where: { id }, data: { excluidoEm: new Date() } });
  return ok(`${cliente.nome} foi para a lixeira.`);
}

export async function restaurarCliente(id: string): Promise<Resultado> {
  const cliente = await db().cliente.findUnique({ where: { id } });
  if (!cliente?.excluidoEm) return erro("Este cliente não está na lixeira.");
  await db().cliente.update({ where: { id }, data: { excluidoEm: null } });
  return ok(`${cliente.nome} foi restaurado.`);
}

/**
 * Quem é aprovador ou responsável de um cliente não pode perder o acesso a ele.
 * Devolve a mensagem de bloqueio, ou null.
 */
export async function motivoParaNaoTirarAcesso(
  usuario: Pick<Usuario, "id" | "nome">,
  clienteIds: string[],
): Promise<string | null> {
  const preso = await db().cliente.findFirst({
    where: {
      excluidoEm: null,
      id: { notIn: clienteIds },
      OR: [{ aprovadorId: usuario.id }, { responsavelId: usuario.id }],
    },
    select: { nome: true, aprovadorId: true },
  });
  if (!preso) return null;
  const funcao = preso.aprovadorId === usuario.id ? "aprovador" : "responsável";
  return `${usuario.nome} é ${funcao} de ${preso.nome}. Troque o ${funcao} desse cliente antes de tirar o acesso.`;
}

/**
 * Define quais clientes uma pessoa vê (tela de usuários).
 * Não deixa tirar o acesso de quem é aprovador ou responsável daquele cliente.
 */
export async function definirClientesDoUsuario(usuarioId: string, clienteIds: string[]): Promise<Resultado> {
  const usuario = await db().usuario.findUnique({ where: { id: usuarioId } });
  if (!usuario) return erro("Usuário não encontrado.");
  if (usuario.papel === "admin") {
    await db().usuarioCliente.deleteMany({ where: { usuarioId } });
    return ok();
  }

  const validos = await db().cliente.findMany({
    where: { id: { in: clienteIds }, excluidoEm: null },
    select: { id: true },
  });
  const novos = new Set(validos.map((c) => c.id));

  const motivo = await motivoParaNaoTirarAcesso(usuario, [...novos]);
  if (motivo) return erro(motivo);

  await db().$transaction([
    db().usuarioCliente.deleteMany({
      // Clientes na lixeira não aparecem na tela: o acesso a eles fica como estava
      where: { usuarioId, clienteId: { notIn: [...novos] }, cliente: { excluidoEm: null } },
    }),
    db().usuarioCliente.createMany({
      data: [...novos].map((clienteId) => ({ usuarioId, clienteId })),
      skipDuplicates: true,
    }),
  ]);
  return ok();
}

/** Id da pasta do cliente no Drive, criando se ainda não existir. */
export async function garantirPastaDoCliente(clienteId: string): Promise<string> {
  const cliente = await db().cliente.findUnique({ where: { id: clienteId } });
  if (!cliente) throw new FalhaNoDrive("Cliente não encontrado.");
  if (cliente.pastaDriveId) return cliente.pastaDriveId;
  const pastaDriveId = await criarPasta(cliente.nome);
  await db().cliente.update({ where: { id: clienteId }, data: { pastaDriveId } });
  return pastaDriveId;
}
