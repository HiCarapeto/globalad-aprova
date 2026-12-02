import { describe, expect, it } from "vitest";
import { motivoParaNaoDesativar, motivoParaNaoMudarPapel, statusAoReativar } from "./regras-usuarios";

const admin = { id: "a1", papel: "admin" as const, status: "ativo" as const };
const equipe = { id: "e1", papel: "equipe" as const, status: "ativo" as const };

describe("desativar", () => {
  it("não deixa desativar a si mesmo", () => {
    expect(motivoParaNaoDesativar(admin, "a1", 2)).toMatch(/próprio/);
  });
  it("não deixa desativar o único admin ativo", () => {
    expect(motivoParaNaoDesativar(admin, "outro", 1)).toMatch(/único admin/);
  });
  it("deixa desativar um admin quando há outro", () => {
    expect(motivoParaNaoDesativar(admin, "outro", 2)).toBeNull();
  });
  it("deixa desativar alguém da equipe", () => {
    expect(motivoParaNaoDesativar(equipe, "a1", 1)).toBeNull();
  });
  it("avisa se já está desativado", () => {
    expect(motivoParaNaoDesativar({ ...equipe, status: "desativado" }, "a1", 1)).toMatch(/já está/);
  });
});

describe("mudar papel", () => {
  it("não deixa mudar o próprio papel", () => {
    expect(motivoParaNaoMudarPapel(admin, "equipe", "a1", 3)).toMatch(/próprio/);
  });
  it("salvar o mesmo papel sempre pode (ex.: só mudou o nome)", () => {
    expect(motivoParaNaoMudarPapel(admin, "admin", "a1", 1)).toBeNull();
  });
  it("não deixa rebaixar o único admin ativo", () => {
    expect(motivoParaNaoMudarPapel(admin, "equipe", "outro", 1)).toMatch(/único admin/);
  });
  it("deixa promover alguém a admin", () => {
    expect(motivoParaNaoMudarPapel(equipe, "admin", "a1", 1)).toBeNull();
  });
});

describe("reativar", () => {
  it("volta a ativo quem já tinha senha", () => expect(statusAoReativar(true)).toBe("ativo"));
  it("volta a convidado quem nunca criou senha", () => expect(statusAoReativar(false)).toBe("convidado"));
});
