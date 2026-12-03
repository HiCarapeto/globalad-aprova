import { describe, expect, it } from "vitest";
import { acoesDaPauta, acoesDaVariante, proximoStatus, proximoStatusPauta, statusGeral } from "./fluxo";

const ctx = { pautaAprovada: true, alteracoesNaoEnviadas: false, jaEnviada: true };

describe("ações da peça", () => {
  it("só envia com a pauta aprovada", () => {
    expect(acoesDaVariante("em_producao", "equipe", { ...ctx, pautaAprovada: false })).not.toContain("enviar");
    expect(acoesDaVariante("em_producao", "equipe", ctx)).toContain("enviar");
  });
  it("peça aprovada só é reenviada se houver alterações", () => {
    expect(acoesDaVariante("aprovada", "equipe", ctx)).not.toContain("enviar");
    expect(acoesDaVariante("aprovada", "equipe", { ...ctx, alteracoesNaoEnviadas: true })).toContain("enviar");
  });
  it("cliente decide só o que está em aprovação", () => {
    expect(acoesDaVariante("em_aprovacao", "cliente", ctx)).toEqual(expect.arrayContaining(["aprovar", "ajuste", "reprovar"]));
    expect(acoesDaVariante("em_producao", "cliente", ctx)).toEqual([]);
  });
  it("equipe aprova em nome, publica e usa a gaveta", () => {
    expect(acoesDaVariante("em_aprovacao", "equipe", ctx)).toContain("aprovar_em_nome");
    expect(acoesDaVariante("aprovada", "equipe", ctx)).toEqual(expect.arrayContaining(["publicar", "gaveta"]));
    expect(acoesDaVariante("gaveta", "equipe", ctx)).toContain("agendar");
    expect(acoesDaVariante("gaveta", "cliente", ctx)).toContain("pedir_uso");
  });
  it("finais não têm ações", () => {
    for (const s of ["publicada", "cancelada", "reprovada"] as const) {
      expect(acoesDaVariante(s, "equipe", ctx)).toEqual([]);
      expect(acoesDaVariante(s, "cliente", ctx)).toEqual([]);
    }
  });
});

describe("transições", () => {
  it("aprovar vai para a gaveta em conteúdo de gaveta", () => {
    expect(proximoStatus("em_aprovacao", "aprovar", { gaveta: false })).toBe("aprovada");
    expect(proximoStatus("em_aprovacao", "aprovar", { gaveta: true })).toBe("gaveta");
  });
  it("retomar volta ao status de antes do stand by", () => {
    expect(proximoStatus("standby", "retomar", { gaveta: false, anterior: "aprovada" })).toBe("aprovada");
    expect(proximoStatus("standby", "retomar", { gaveta: false, anterior: null })).toBe("em_producao");
  });
  it("agendar escolhe se precisa de nova aprovação", () => {
    expect(proximoStatus("gaveta", "agendar", { gaveta: true, precisaAprovacao: true })).toBe("em_aprovacao");
    expect(proximoStatus("gaveta", "agendar", { gaveta: true })).toBe("aprovada");
  });
  it("pedido de ajuste na pauta volta para rascunho", () => {
    expect(proximoStatusPauta("ajuste_pauta")).toBe("rascunho");
    expect(acoesDaPauta("rascunho", "equipe")).toEqual(["enviar_pauta"]);
    expect(acoesDaPauta("em_aprovacao", "cliente")).toEqual(["aprovar_pauta", "ajuste_pauta", "reprovar_pauta"]);
  });
});

describe("status geral", () => {
  it("antes da pauta aprovada mostra a pauta", () => {
    expect(statusGeral("em_aprovacao", ["em_producao"]).rotulo).toBe("Pauta em aprovação");
  });
  it("em aprovação ganha de tudo, com resumo", () => {
    expect(statusGeral("aprovada", ["aprovada", "em_aprovacao", "aprovada"])).toEqual({
      chave: "em_aprovacao",
      rotulo: "Em aprovação",
      resumo: "2 de 3 redes aprovadas",
    });
  });
  it("reprovadas e canceladas não contam", () => {
    expect(statusGeral("aprovada", ["aprovada", "cancelada"]).rotulo).toBe("Aprovada");
    expect(statusGeral("aprovada", ["reprovada", "reprovada"]).rotulo).toBe("Reprovada");
    expect(statusGeral("aprovada", ["reprovada", "cancelada"]).rotulo).toBe("Cancelada");
  });
  it("publicada só quando todas", () => {
    expect(statusGeral("aprovada", ["publicada", "publicada"]).rotulo).toBe("Publicada");
    expect(statusGeral("aprovada", ["publicada", "aprovada"]).rotulo).toBe("Aprovada");
    expect(statusGeral("aprovada", ["gaveta"]).rotulo).toBe("Na gaveta");
  });
});
