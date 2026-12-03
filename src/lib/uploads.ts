import type { Usuario } from "@/generated/prisma/client";
import { garantirPastaDoCliente, podeVerCliente } from "@/lib/clientes";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { abrirSessaoDeUpload, obterArquivo, type ArquivoDrive } from "@/lib/google/drive";
import { garantirPastaDaPublicacao, publicacaoEditavel } from "@/lib/publicacoes";

/** Limites de envio (decisão da etapa 4: até 2 GB por arquivo). */
export const TAMANHO_MAXIMO = 2 * 1024 * 1024 * 1024;
export const TAMANHO_MAXIMO_LOGO = 5 * 1024 * 1024;

export type PedidoUpload = {
  destino: "publicacao" | "logo";
  publicacaoId?: string;
  varianteId?: string | null;
  clienteId?: string;
  /** prova = print da aprovação em nome do cliente */
  uso?: "peca" | "capa" | "prova";
  nome: string;
  mimeType: string;
  tamanho: number;
};

type Quem = Pick<Usuario, "id" | "papel">;

export class UploadRecusado extends Error {}

function tipoDe(mimeType: string): "imagem" | "video" | null {
  if (/^image\/(jpeg|png|webp|gif|heic|heif)$/i.test(mimeType)) return "imagem";
  if (/^video\/(mp4|quicktime|webm|x-m4v)$/i.test(mimeType)) return "video";
  return null;
}

/** Confere o pedido e devolve a pasta de destino no Drive. */
async function pastaDeDestino(usuario: Quem, p: PedidoUpload): Promise<string> {
  if (usuario.papel === "cliente") throw new UploadRecusado("Sem permissão para enviar arquivos.");
  if (p.destino === "logo") {
    if (usuario.papel !== "admin") throw new UploadRecusado("Só o admin troca o logo do cliente.");
    if (!p.clienteId || !(await podeVerCliente(usuario, p.clienteId))) throw new UploadRecusado("Cliente não encontrado.");
    return garantirPastaDoCliente(p.clienteId);
  }
  if (!p.publicacaoId || !(await publicacaoEditavel(usuario, p.publicacaoId)))
    throw new UploadRecusado("Publicação não encontrada.");
  if (p.varianteId) {
    const v = await db().variante.findFirst({
      where: { id: p.varianteId, publicacaoId: p.publicacaoId, excluidoEm: null },
    });
    if (!v) throw new UploadRecusado("Rede não encontrada.");
  } else if (p.uso === "capa") {
    throw new UploadRecusado("A capa é de uma rede específica.");
  }
  return garantirPastaDaPublicacao(p.publicacaoId);
}

/** Abre a sessão de upload no Drive para o navegador enviar o arquivo. */
export async function iniciarUpload(usuario: Quem, p: PedidoUpload): Promise<string> {
  const tipo = tipoDe(p.mimeType);
  if (!tipo) throw new UploadRecusado("Envie imagens (JPG, PNG, WebP, GIF, HEIC) ou vídeos (MP4, MOV, WebM).");
  if ((p.destino === "logo" || p.uso === "capa" || p.uso === "prova") && tipo !== "imagem")
    throw new UploadRecusado(
      p.destino === "logo" ? "O logo precisa ser uma imagem." : p.uso === "prova" ? "A prova precisa ser uma imagem (print)." : "A capa precisa ser uma imagem.",
    );
  const maximo = p.destino === "logo" ? TAMANHO_MAXIMO_LOGO : TAMANHO_MAXIMO;
  if (!Number.isFinite(p.tamanho) || p.tamanho <= 0 || p.tamanho > maximo)
    throw new UploadRecusado(`O arquivo passa do limite de ${p.destino === "logo" ? "5 MB" : "2 GB"}.`);
  const nome = String(p.nome ?? "").slice(0, 200) || "arquivo";
  const pasta = await pastaDeDestino(usuario, p);
  return abrirSessaoDeUpload({
    nome,
    mimeType: p.mimeType,
    tamanho: p.tamanho,
    paiId: pasta,
    origem: new URL(env().APP_URL).origin,
  });
}

/**
 * Registra o arquivo que o navegador acabou de enviar. Confere no Drive que ele
 * está na pasta certa (o navegador não consegue registrar arquivo de outro lugar).
 */
export async function concluirUpload(usuario: Quem, p: PedidoUpload & { driveId: string }): Promise<{ id: string }> {
  const pasta = await pastaDeDestino(usuario, p);
  let arquivo: ArquivoDrive;
  try {
    arquivo = await obterArquivo(p.driveId);
  } catch {
    throw new UploadRecusado("O arquivo enviado não foi encontrado no Drive.");
  }
  if (arquivo.trashed || !arquivo.parents?.includes(pasta)) throw new UploadRecusado("O arquivo não está na pasta esperada.");
  const tipo = tipoDe(arquivo.mimeType);
  if (!tipo) throw new UploadRecusado("O Drive não reconheceu o arquivo como imagem ou vídeo.");

  if (p.destino === "logo") {
    await db().cliente.update({ where: { id: p.clienteId! }, data: { logoDriveId: arquivo.id } });
    return { id: arquivo.id };
  }

  const varianteId = p.varianteId || null;
  const uso = p.uso === "capa" ? "capa" : p.uso === "prova" ? "prova" : "peca";
  if (uso === "capa") {
    // Uma capa por rede: a nova substitui a anterior
    await db().midia.updateMany({
      where: { publicacaoId: p.publicacaoId!, varianteId, uso: "capa", excluidoEm: null },
      data: { excluidoEm: new Date() },
    });
  }
  const ultima = await db().midia.aggregate({
    where: { publicacaoId: p.publicacaoId!, varianteId, uso, excluidoEm: null },
    _max: { ordem: true },
  });
  const meta = arquivo.videoMediaMetadata ?? arquivo.imageMediaMetadata;
  const midia = await db().midia.create({
    data: {
      publicacaoId: p.publicacaoId!,
      varianteId,
      driveId: arquivo.id,
      tipo,
      uso,
      ordem: (ultima._max.ordem ?? -1) + 1,
      nome: arquivo.name,
      mimeType: arquivo.mimeType,
      tamanho: BigInt(arquivo.size ?? 0),
      largura: meta?.width ?? null,
      altura: meta?.height ?? null,
      duracaoMs: arquivo.videoMediaMetadata?.durationMillis ? Number(arquivo.videoMediaMetadata.durationMillis) : null,
      criadoPorId: usuario.id,
    },
  });
  return { id: midia.id };
}
