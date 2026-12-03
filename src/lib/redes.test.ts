import { describe, expect, it } from "vitest";
import { avisosDeTexto, contarCaracteres, contarHashtags, rotuloFormato, rotuloTitulo } from "./redes";

describe("regras por rede", () => {
  it("conta emoji simples como um caractere, como o protótipo", () => expect(contarCaracteres("oi 👋")).toBe(4));
  it("conta hashtags, sem confundir com &#38; ou palavra#", () => {
    expect(contarHashtags("#café com #pão_quente e #2026. Não conta: a#b, &#38;")).toBe(3);
  });
  it("avisa quando passa do limite do X", () => {
    expect(avisosDeTexto("x", "a".repeat(281))[0]).toMatch(/280/);
    expect(avisosDeTexto("x", "a".repeat(280))).toEqual([]);
  });
  it("avisa mais de 30 hashtags no Instagram", () => {
    const texto = Array.from({ length: 31 }, (_, i) => `#t${i}`).join(" ");
    expect(avisosDeTexto("instagram", texto).join()).toMatch(/31 hashtags/);
    expect(avisosDeTexto("facebook", texto)).toEqual([]);
  });
  it("rótulos que mudam com a rede", () => {
    expect(rotuloFormato("linkedin", "carrossel")).toBe("Documento (carrossel PDF)");
    expect(rotuloFormato("instagram", "carrossel")).toBe("Carrossel");
    expect(rotuloTitulo("youtube", "shorts")).toBe("Título do vídeo");
    expect(rotuloTitulo("linkedin", "enquete")).toMatch(/Pergunta/);
  });
});
