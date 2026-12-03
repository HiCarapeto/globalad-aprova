import { describe, expect, it } from "vitest";
import { iniciais, validarCliente } from "./regras-clientes";

describe("validarCliente", () => {
  it("exige o nome", () => {
    expect(validarCliente({ nome: "  " })).toEqual({ ok: false, erro: "Informe o nome do cliente." });
  });

  it("normaliza @, cor, site e redes", () => {
    const r = validarCliente({
      nome: " Padaria Real ",
      arroba: "@padariareal",
      cor: "FF93BB",
      site: "padariareal.com.br/",
      redes: ["youtube", "instagram", "orkut"],
      aprovadorId: "",
    });
    expect(r).toEqual({
      ok: true,
      dados: {
        nome: "Padaria Real",
        arroba: "padariareal",
        segmento: null,
        cor: "#ff93bb",
        site: "https://padariareal.com.br",
        cidade: null,
        redes: ["instagram", "youtube"],
        aprovadorId: null,
        responsavelId: null,
      },
    });
  });

  it("aceita uma rede só (campo único)", () => {
    const r = validarCliente({ nome: "A", redes: "linkedin" });
    expect(r.ok && r.dados.redes).toEqual(["linkedin"]);
  });

  it("recusa cor, @ e site inválidos", () => {
    expect(validarCliente({ nome: "A", cor: "rosa" }).ok).toBe(false);
    expect(validarCliente({ nome: "A", arroba: "com espaço" }).ok).toBe(false);
    expect(validarCliente({ nome: "A", site: "nao é site" }).ok).toBe(false);
  });
});

describe("iniciais", () => {
  it("usa primeira e última palavra", () => expect(iniciais("Padaria Real do Centro")).toBe("PC"));
  it("usa duas letras de uma palavra", () => expect(iniciais("acme")).toBe("AC"));
});
