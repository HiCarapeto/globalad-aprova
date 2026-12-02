import { describe, expect, it } from "vitest";
import {
  conferirSenha,
  emailValido,
  gerarHashSenha,
  gerarToken,
  hashDoToken,
  normalizarEmail,
  problemaNaSenha,
} from "./seguranca";

describe("senha", () => {
  it("exige pelo menos 10 caracteres", () => {
    expect(problemaNaSenha("curta")).toMatch(/10 caracteres/);
    expect(problemaNaSenha("dezletras!")).toBeNull();
  });
  it("recusa senha só de espaços", () => {
    expect(problemaNaSenha("            ")).toMatch(/espaços/);
  });
  it("confere a repetição", () => {
    expect(problemaNaSenha("umasenhaboa", "outrasenha!")).toMatch(/iguais/);
  });
  it("guarda só o hash argon2id e confere certo", async () => {
    const hash = await gerarHashSenha("uma frase bem comprida");
    expect(hash).toMatch(/^\$argon2id\$/);
    expect(hash).not.toContain("uma frase");
    expect(await conferirSenha(hash, "uma frase bem comprida")).toBe(true);
    expect(await conferirSenha(hash, "outra frase qualquer")).toBe(false);
  });
  it("hash corrompido não derruba, só não confere", async () => {
    expect(await conferirSenha("lixo", "qualquer coisa")).toBe(false);
  });
});

describe("tokens", () => {
  it("gera tokens longos e diferentes", () => {
    const a = gerarToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(gerarToken()).not.toBe(a);
  });
  it("o hash é estável e não revela o token", () => {
    const t = gerarToken();
    expect(hashDoToken(t)).toBe(hashDoToken(t));
    expect(hashDoToken(t)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashDoToken(t)).not.toContain(t);
  });
});

describe("e-mail", () => {
  it("normaliza maiúsculas e espaços", () => expect(normalizarEmail("  Ana@Exemplo.COM ")).toBe("ana@exemplo.com"));
  it("valida o formato", () => {
    expect(emailValido("ana@exemplo.com")).toBe(true);
    expect(emailValido("ana@exemplo")).toBe(false);
    expect(emailValido("ana exemplo.com")).toBe(false);
  });
});
