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

/** Cria uma pasta na raiz do Drive compartilhado e devolve o id. */
export async function criarPasta(nome: string): Promise<string> {
  const pasta = await chamar<{ id: string }>("POST", "/files?fields=id", {
    name: nome,
    mimeType: PASTA,
    parents: [env().GOOGLE_DRIVE_ID],
  });
  return pasta.id;
}

export async function renomearPasta(id: string, nome: string): Promise<void> {
  await chamar("PATCH", `/files/${encodeURIComponent(id)}?fields=id`, { name: nome });
}

/** Endereço da pasta no Drive (para a equipe abrir). */
export function linkDaPasta(id: string): string {
  return `https://drive.google.com/drive/folders/${encodeURIComponent(id)}`;
}
