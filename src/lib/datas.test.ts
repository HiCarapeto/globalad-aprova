import { describe, expect, it } from "vitest";
import { chaveDoMes, deCampoLocal, intervaloDoMes, nomeDoMes, paraCampoLocal, somarMeses } from "./datas";

describe("datas no horário de Brasília", () => {
  it("campo local → UTC e volta", () => {
    const d = deCampoLocal("2026-12-10T10:00")!;
    expect(d.toISOString()).toBe("2026-12-10T13:00:00.000Z");
    expect(paraCampoLocal(d)).toBe("2026-12-10T10:00");
  });
  it("recusa valor inválido", () => {
    expect(deCampoLocal("10/12/2026")).toBeNull();
    expect(paraCampoLocal(null)).toBe("");
  });
  it("mês pelo horário de Brasília (23h do dia 31 ainda é o mesmo mês)", () => {
    expect(chaveDoMes(new Date("2027-01-01T01:30:00Z"))).toBe("2026-12");
  });
  it("intervalo do mês", () => {
    const i = intervaloDoMes("2026-12")!;
    expect(i.inicio.toISOString()).toBe("2026-12-01T03:00:00.000Z");
    expect(i.fim.toISOString()).toBe("2027-01-01T03:00:00.000Z");
    expect(intervaloDoMes("2026-13")).toBeNull();
  });
  it("navega entre meses", () => {
    expect(somarMeses("2026-12", 1)).toBe("2027-01");
    expect(somarMeses("2027-01", -1)).toBe("2026-12");
    expect(nomeDoMes("2026-03")).toBe("março de 2026");
  });
});
