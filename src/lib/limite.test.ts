import { describe, expect, it } from "vitest";
import { LimiteDeTentativas } from "./limite";

describe("limite de tentativas", () => {
  it("bloqueia depois do máximo e libera quando a janela passa", () => {
    const limite = new LimiteDeTentativas(3, 1000);
    expect([1, 2, 3].map(() => limite.registrar("ana", 0))).toEqual([true, true, true]);
    expect(limite.registrar("ana", 10)).toBe(false);
    expect(limite.registrar("bia", 10)).toBe(true);
    expect(limite.registrar("ana", 1000)).toBe(true);
  });
  it("zerar libera na hora", () => {
    const limite = new LimiteDeTentativas(1, 1000);
    limite.registrar("ana", 0);
    expect(limite.registrar("ana", 1)).toBe(false);
    limite.zerar("ana");
    expect(limite.registrar("ana", 2)).toBe(true);
  });
});
