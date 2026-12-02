import { describe, expect, it } from "vitest";
import { lerEnv } from "./env";

const valido = {
  NODE_ENV: "production",
  DATABASE_URL: "postgresql://aprova:segredo@db:5432/aprova",
  APP_URL: "https://aprova.exemplo.com.br",
};

describe("lerEnv", () => {
  it("aceita uma configuração completa", () => {
    expect(lerEnv(valido).APP_URL).toBe("https://aprova.exemplo.com.br");
  });

  it("diz qual chave está faltando", () => {
    expect(() => lerEnv({ ...valido, DATABASE_URL: undefined })).toThrow(/DATABASE_URL/);
  });

  it("recusa banco que não seja PostgreSQL", () => {
    expect(() => lerEnv({ ...valido, DATABASE_URL: "mysql://u:s@db/aprova" })).toThrow(
      /postgresql:\/\//,
    );
  });

  it("recusa APP_URL sem protocolo", () => {
    expect(() => lerEnv({ ...valido, APP_URL: "aprova.exemplo.com.br" })).toThrow(/APP_URL/);
  });
});
