import { createSign } from "node:crypto";
import { readFileSync } from "node:fs";
import { env } from "@/lib/env";

/**
 * Google Drive pela API REST, com a conta de serviço (sem SDK).
 * O sistema trabalha num único Drive compartilhado (GOOGLE_DRIVE_ID), com uma
 * pasta por cliente. A conta de serviço é membro desse Drive (Gerente de conteúdo).
 */

const ESCOPO = "https://www.googleapis.com/auth/drive";
const API = "https://www.googleapis.com/drive/v3";
const PASTA = "application/vnd.google-apps.folder";

export class DriveNaoConfigurado extends Error {
  constructor() {
    super("O Google Drive não está configurado (GOOGLE_DRIVE_ID e GOOGLE_CREDENCIAIS no .env).");
  }
}

export class FalhaNoDrive extends Error {}

type Credenciais = { client_email: string; private_key: string };

export function driveConfigurado(): boolean {
  const e = env();
  return Boolean(e.GOOGLE_DRIVE_ID && e.GOOGLE_CREDENCIAIS);
}

let credenciais: Credenciais | undefined;
function lerCredenciais(): Credenciais {
  if (credenciais) return credenciais;
  const caminho = env().GOOGLE_CREDENCIAIS;
  if (!caminho) throw new DriveNaoConfigurado();
  let dados: Partial<Credenciais>;
  try {
    dados = JSON.parse(readFileSync(caminho, "utf8"));
  } catch (e) {
    throw new FalhaNoDrive(`Não foi possível ler as credenciais do Google em ${caminho}: ${(e as Error).message}`);
  }
  if (!dados.client_email || !dados.private_key)
    throw new FalhaNoDrive(`O arquivo ${caminho} não parece ser a chave JSON de uma conta de serviço.`);
  credenciais = { client_email: dados.client_email, private_key: dados.private_key };
  return credenciais;
}

const b64url = (v: string | Buffer) => Buffer.from(v).toString("base64url");

/** Monta e assina o JWT que a conta de serviço troca por um token de acesso. */
export function montarAssercao(cred: Credenciais, agora: number, impersonar?: string): string {
  const cabecalho = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const corpo = b64url(
    JSON.stringify({
      iss: cred.client_email,
      scope: ESCOPO,
      aud: "https://oauth2.googleapis.com/token",
      iat: agora,
      exp: agora + 3600,
      ...(impersonar ? { sub: impersonar } : {}),
    }),
  );
  const assinatura = createSign("RSA-SHA256").update(`${cabecalho}.${corpo}`).sign(cred.private_key);
  return `${cabecalho}.${corpo}.${b64url(assinatura)}`;
}

let token: { valor: string; venceEm: number } | undefined;

async function tokenDeAcesso(): Promise<string> {
  const agora = Math.floor(Date.now() / 1000);
  if (token && token.venceEm - 60 > agora) return token.valor;
  const resposta = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: montarAssercao(lerCredenciais(), agora, env().GOOGLE_IMPERSONAR),
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const dados = (await resposta.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    error_description?: string;
  };
  if (!resposta.ok || !dados.access_token)
    throw new FalhaNoDrive(`O Google recusou a conta de serviço: ${dados.error_description ?? `HTTP ${resposta.status}`}`);
  token = { valor: dados.access_token, venceEm: agora + (dados.expires_in ?? 3600) };
  return token.valor;
}

async function chamar<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  if (!driveConfigurado()) throw new DriveNaoConfigurado();
  const separador = caminho.includes("?") ? "&" : "?";
  const resposta = await fetch(`${API}${caminho}${separador}supportsAllDrives=true`, {
    method: metodo,
    headers: {
      Authorization: `Bearer ${await tokenDeAcesso()}`,
      ...(corpo ? { "Content-Type": "application/json" } : {}),
    },
    body: corpo ? JSON.stringify(corpo) : undefined,
    signal: AbortSignal.timeout(20_000),
  });
  if (!resposta.ok) {
    const detalhe = (await resposta.json().catch(() => ({}))) as { error?: { message?: string } };
    console.error(`[drive] ${metodo} ${caminho}: HTTP ${resposta.status} ${detalhe.error?.message ?? ""}`);
    throw new FalhaNoDrive(
      resposta.status === 404
        ? "O Drive compartilhado não foi encontrado. Confira o GOOGLE_DRIVE_ID e se a conta de serviço é membro dele."
        : `O Google Drive respondeu com erro (HTTP ${resposta.status}): ${detalhe.error?.message ?? "sem detalhes"}`,
    );
  }
  return (await resposta.json()) as T;
}

/** Nome do Drive compartilhado: confirma que a configuração funciona. */
export async function conferirDrive(): Promise<{ id: string; name: string }> {
  return chamar("GET", `/drives/${encodeURIComponent(env().GOOGLE_DRIVE_ID ?? "")}?fields=id,name`);
}

/** Cria uma pasta (na raiz do Drive compartilhado, ou dentro de outra) e devolve o id. */
export async function criarPasta(nome: string, paiId?: string): Promise<string> {
  const pasta = await chamar<{ id: string }>("POST", "/files?fields=id", {
    name: nome,
    mimeType: PASTA,
    parents: [paiId ?? env().GOOGLE_DRIVE_ID],
  });
  return pasta.id;
}

/** Nome seguro para a consulta do Drive (aspas e barras escapadas). */
function literal(texto: string) {
  return `'${texto.replaceAll("\\", "\\\\").replaceAll("'", "\\'")}'`;
}

/** Devolve a subpasta com este nome dentro de paiId, criando se não existir. */
export async function garantirSubpasta(nome: string, paiId: string): Promise<string> {
  const q = `name = ${literal(nome)} and ${literal(paiId)} in parents and mimeType = '${PASTA}' and trashed = false`;
  const busca = await chamar<{ files: { id: string }[] }>(
    "GET",
    `/files?fields=files(id)&pageSize=1&includeItemsFromAllDrives=true&corpora=drive&driveId=${encodeURIComponent(
      env().GOOGLE_DRIVE_ID ?? "",
    )}&q=${encodeURIComponent(q)}`,
  );
  return busca.files[0]?.id ?? (await criarPasta(nome, paiId));
}

/**
 * Abre uma sessão de upload retomável no Drive. O navegador envia o arquivo
 * direto para o endereço devolvido, sem passar pela VPS. O cabeçalho Origin
 * libera o envio a partir do navegador (CORS).
 */
export async function abrirSessaoDeUpload(p: {
  nome: string;
  mimeType: string;
  tamanho: number;
  paiId: string;
  origem: string;
}): Promise<string> {
  if (!driveConfigurado()) throw new DriveNaoConfigurado();
  const resposta = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true&fields=id",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${await tokenDeAcesso()}`,
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Type": p.mimeType,
        "X-Upload-Content-Length": String(p.tamanho),
        Origin: p.origem,
      },
      body: JSON.stringify({ name: p.nome, parents: [p.paiId] }),
      signal: AbortSignal.timeout(20_000),
    },
  );
  const endereco = resposta.headers.get("location");
  if (!resposta.ok || !endereco) {
    const detalhe = await resposta.text().catch(() => "");
    console.error(`[drive] sessão de upload: HTTP ${resposta.status} ${detalhe.slice(0, 300)}`);
    throw new FalhaNoDrive(`O Google Drive não abriu o envio (HTTP ${resposta.status}).`);
  }
  return endereco;
}

export type ArquivoDrive = {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  parents?: string[];
  trashed?: boolean;
  thumbnailLink?: string;
  imageMediaMetadata?: { width?: number; height?: number };
  videoMediaMetadata?: { width?: number; height?: number; durationMillis?: string };
};

export function obterArquivo(id: string): Promise<ArquivoDrive> {
  return chamar(
    "GET",
    `/files/${encodeURIComponent(id)}?fields=id,name,mimeType,size,parents,trashed,thumbnailLink,imageMediaMetadata(width,height),videoMediaMetadata(width,height,durationMillis)`,
  );
}

/**
 * Busca o conteúdo do arquivo no Drive para repassar ao navegador (sem gravar
 * na VPS). Repassa o cabeçalho Range, para vídeo poder avançar e voltar.
 */
export async function baixarArquivo(id: string, range?: string | null): Promise<Response> {
  if (!driveConfigurado()) throw new DriveNaoConfigurado();
  return fetch(`${API}/files/${encodeURIComponent(id)}?alt=media&supportsAllDrives=true`, {
    headers: { Authorization: `Bearer ${await tokenDeAcesso()}`, ...(range ? { Range: range } : {}) },
  });
}

/** Miniatura gerada pelo Drive (imagens e vídeos), no tamanho pedido. */
export async function baixarMiniatura(id: string, tamanho = 480): Promise<Response | null> {
  const arquivo = await obterArquivo(id);
  if (!arquivo.thumbnailLink) return null;
  const url = arquivo.thumbnailLink.replace(/=s\d+$/, `=s${tamanho}`);
  const resposta = await fetch(url, { headers: { Authorization: `Bearer ${await tokenDeAcesso()}` } });
  return resposta.ok ? resposta : null;
}

export async function renomearPasta(id: string, nome: string): Promise<void> {
  await chamar("PATCH", `/files/${encodeURIComponent(id)}?fields=id`, { name: nome });
}

/** Endereço da pasta no Drive (para a equipe abrir). */
export function linkDaPasta(id: string): string {
  return `https://drive.google.com/drive/folders/${encodeURIComponent(id)}`;
}
