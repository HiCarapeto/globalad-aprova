import { describe, expect, it } from "vitest";
import { nomeDePasta, validarPauta, validarRedes, validarVariante } from "./regras-publicacoes";

describe("pauta", () => {
  it("exige título e data (ou gaveta)", () => {
    expect(validarPauta({ titulo: "" }).ok).toBe(false);
    expect(validarPauta({ titulo: "Natal" })).toMatchObject({ ok: false, erro: expect.stringMatching(/gaveta/) });
    const g = validarPauta({ titulo: "Natal", gaveta: "on", dataBase: "2026-12-24T10:00" });
    expect(g.ok && g.dados.dataBase).toBeNull();
  });
  it("converte a data do horário de Brasília", () => {
    const r = validarPauta({ titulo: "Natal", dataBase: "2026-12-24T10:00", categoria: "Data comemorativa" });
    expect(r.ok && r.dados.dataBase?.toISOString()).toBe("2026-12-24T13:00:00.000Z");
  });
  it("só aceita categoria e KPI da lista", () => {
    expect(validarPauta({ titulo: "A", gaveta: "on", categoria: "Outra" }).ok).toBe(false);
    expect(validarPauta({ titulo: "A", gaveta: "on", kpi: "Alcance" }).ok).toBe(true);
  });
  it("redes: pelo menos uma, na ordem padrão", () => {
    expect(validarRedes({ redes: [] }).ok).toBe(false);
    expect(validarRedes({ redes: ["youtube", "instagram"] })).toEqual({ ok: true, dados: ["instagram", "youtube"] });
  });
});

describe("variante", () => {
  it("formato precisa ser da rede", () => {
    expect(validarVariante("instagram", { formato: "enquete" }).ok).toBe(false);
    expect(validarVariante("instagram", { formato: "reels" }).ok).toBe(true);
  });
  it("legenda e data vazias herdam o Modelo", () => {
    const r = validarVariante("instagram", { formato: "estatico", usarModelo: "on", legenda: "ignorada", usarDataBase: "on" });
    expect(r.ok && r.dados.legenda).toBeNull();
    expect(r.ok && r.dados.dataPublicacao).toBeNull();
    const p = validarVariante("instagram", { formato: "estatico", legenda: "Só do Instagram" });
    expect(p.ok && p.dados.legenda).toBe("Só do Instagram");
  });
  it("enquete do LinkedIn: pergunta, 2 a 4 opções de até 30 caracteres", () => {
    expect(validarVariante("linkedin", { formato: "enquete", enqueteOpcoes: "A\nB" }).ok).toBe(false);
    expect(validarVariante("linkedin", { formato: "enquete", titulo: "Qual?", enqueteOpcoes: "A" }).ok).toBe(false);
    const r = validarVariante("linkedin", { formato: "enquete", titulo: "Qual?", enqueteOpcoes: " A \n\nB\n", enqueteDias: "3" });
    expect(r.ok && r.dados.enqueteOpcoes).toEqual(["A", "B"]);
    expect(r.ok && r.dados.enqueteDias).toBe(3);
  });
  it("impulsionamento aceita valor com vírgula", () => {
    const r = validarVariante("facebook", { formato: "estatico", impulsionar: "on", impulsoValor: "1.500,50", impulsoDias: "7" });
    expect(r.ok && r.dados.impulsoValor).toBe("1500.50");
    expect(validarVariante("facebook", { formato: "estatico", impulsionar: "on", impulsoDias: "0" }).ok).toBe(false);
  });
  it("links ganham https", () => {
    const r = validarVariante("x", { formato: "texto", link: "loja.com.br/natal" });
    expect(r.ok && r.dados.link).toBe("https://loja.com.br/natal");
  });
});

describe("nome de pasta", () => {
  it("tira barras e limita o tamanho", () => {
    expect(nomeDePasta(" Natal / Ano Novo ")).toBe("Natal - Ano Novo");
    expect(nomeDePasta("")).toBe("Sem título");
  });
});
