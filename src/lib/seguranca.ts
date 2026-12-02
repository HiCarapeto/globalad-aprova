import { createHash, randomBytes } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";

/** Tamanho mínimo da senha (especificação: 10 caracteres). */
export const SENHA_MINIMA = 10;
export const SENHA_MAXIMA = 200;

/** Devolve a mensagem de erro, ou null se a senha serve. */
export function problemaNaSenha(senha: string, confirmacao?: string): string | null {
  if (senha.length < SENHA_MINIMA) return `A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.`;
  if (senha.length > SENHA_MAXIMA) return `A senha pode ter no máximo ${SENHA_MAXIMA} caracteres.`;
  if (!senha.trim()) return "A senha não pode ser só espaços.";
  if (confirmacao !== undefined && senha !== confirmacao) return "As duas senhas não são iguais.";
  return null;
}

// argon2id com os parâmetros recomendados pela OWASP (19 MiB, 2 iterações)
const OPCOES_ARGON2 = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export function gerarHashSenha(senha: string): Promise<string> {
  return hash(senha, OPCOES_ARGON2);
}

export async function conferirSenha(hashSalvo: string, senha: string): Promise<boolean> {
  try {
    return await verify(hashSalvo, senha);
  } catch {
    return false;
  }
}

// Hash de uma senha qualquer, usado quando o e-mail não existe: o login leva
// o mesmo tempo com ou sem usuário, e não dá para descobrir quem tem conta.
let hashFicticio: Promise<string> | undefined;
export async function gastarTempoDeVerificacao(senha: string) {
  hashFicticio ??= gerarHashSenha(randomBytes(16).toString("hex"));
  await conferirSenha(await hashFicticio, senha);
}

/** Token aleatório para links e cookies (256 bits, seguro em URL). */
export function gerarToken(): string {
  return randomBytes(32).toString("base64url");
}

/** O banco guarda só o hash SHA-256 do token. */
export function hashDoToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function normalizarEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function emailValido(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}
