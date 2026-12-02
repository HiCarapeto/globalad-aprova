import { describe, expect, it } from "vitest";
import { emailDeConvite, emailDeRedefinicao } from "./modelos";

describe("modelos de e-mail", () => {
  it("convite traz o link, a validade e escapa o nome", () => {
    const e = emailDeConvite({
      nome: "Ana <script>",
      para: "ana@exemplo.com",
      link: "https://aprova.exemplo.com/convite/abc",
      validadeHoras: 72,
    });
    expect(e.texto).toContain("https://aprova.exemplo.com/convite/abc");
    expect(e.texto).toContain("72 horas");
    expect(e.html).toContain("https://aprova.exemplo.com/convite/abc");
    expect(e.html).not.toContain("<script>");
  });
  it("redefinição diz que vale por 60 minutos", () => {
    const e = emailDeRedefinicao({ nome: "Ana", para: "a@b.com", link: "https://x/redefinir/t", validadeMinutos: 60 });
    expect(e.texto).toContain("60 minutos");
    expect(e.assunto).toMatch(/Redefinir/);
  });
});
