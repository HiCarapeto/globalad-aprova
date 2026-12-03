import { describe, expect, it } from "vitest";
import { capHTML, simular, type DadosSim } from "./html";

const base: DadosSim = {
  rede: "instagram",
  formato: "estatico",
  titulo: "Natal",
  legenda: "Feliz Natal! #natal @padaria",
  subtitulo: "",
  enqueteOpcoes: [],
  enqueteDias: null,
  cta: "",
  link: "",
  impulsionar: false,
  data: "2026-12-20T13:00:00.000Z",
  midias: [{ tipo: "imagem", src: "/api/midias/1?miniatura=1" }],
  cliente: { nome: "Padaria Real", arroba: "padariareal", cor: "#f5b544", logoUrl: null, site: null, cidade: "São Paulo" },
};

describe("simulações", () => {
  it("destaca hashtags e menções", () => {
    expect(capHTML("oi #natal e @ana")).toBe('oi <span class="tag">#natal</span> e <span class="tag">@ana</span>');
  });

  it("escapa todo texto digitado (sem HTML injetado)", () => {
    const html = simular({
      ...base,
      legenda: '<img src=x onerror="alert(1)">',
      titulo: "<script>alert(1)</script>",
      cliente: { ...base.cliente, nome: "<b>x</b>", arroba: '"><svg onload=alert(1)>' },
    });
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<svg onload");
    expect(html).toContain("&lt;img src=x");
  });

  it("Instagram: perfil, cidade, data e legenda", () => {
    const html = simular(base);
    expect(html).toContain("sim-ig");
    expect(html).toContain("padariareal");
    expect(html).toContain("São Paulo");
    expect(html).toContain("20 de dezembro");
  });

  it("Reels e TikTok usam a tela vertical; Story tem barras", () => {
    expect(simular({ ...base, formato: "reels" })).toContain("sim-v");
    expect(simular({ ...base, rede: "tiktok", formato: "video" })).toContain("Para você");
    expect(simular({ ...base, formato: "story" })).toContain("st-bars");
  });

  it("carrossel mostra o item pedido e as setas certas", () => {
    const d = { ...base, midias: [1, 2, 3].map((n) => ({ tipo: "imagem" as const, src: `/m/${n}` })) };
    const html = simular(d, 1);
    expect(html).toContain("translateX(-100%)");
    expect(html).toContain("2/3");
    expect(html).not.toMatch(/data-car="-1"[^>]*hidden/);
  });

  it("sem mídia mostra o espaço reservado com o título", () => {
    expect(simular({ ...base, midias: [] })).toContain('class="ph"');
  });

  it("LinkedIn: enquete com as opções e a duração", () => {
    const html = simular({ ...base, rede: "linkedin", formato: "enquete", titulo: "Qual?", enqueteOpcoes: ["A", "B"], enqueteDias: 3 });
    expect(html).toContain("li-poll");
    expect(html).toContain('<span class="li-opt">A</span>');
    expect(html).toContain("3 dias restantes");
  });

  it("X avisa texto acima de 280 caracteres", () => {
    expect(simular({ ...base, rede: "x", formato: "texto", legenda: "a".repeat(281) })).toContain("acima do limite de 280");
  });

  it("YouTube usa o título do vídeo e o vídeo com capa", () => {
    const html = simular({ ...base, rede: "youtube", formato: "video", titulo: "Como fazer panetone", midias: [{ tipo: "video", src: "/v", poster: "/capa" }] });
    expect(html).toContain("Como fazer panetone");
    expect(html).toContain('poster="/capa"');
  });

  it("impulsionado mostra Patrocinado e o CTA", () => {
    const html = simular({ ...base, impulsionar: true, cta: "Compre já" });
    expect(html).toContain("Patrocinado");
    expect(html).toContain("Compre já");
  });
});
