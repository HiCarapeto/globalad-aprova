import { describe, expect, it } from "vitest";
import { lerEnv } from "./env";

const valido = {
  NODE_ENV: "production",
  DATABASE_URL: "postgresql://aprova:segredo@db:5432/aprova",
  APP_URL: "https://aprova.exemplo.com.br",
  EMAIL_REMETENTE: "Global AD Aprova <aprova@exemplo.com.br>",
  RESEND_API_KEY: "re_teste",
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

  it("exige a chave do Resend em produção", () => {
    expect(() => lerEnv({ ...valido, RESEND_API_KEY: "" })).toThrow(/RESEND_API_KEY/);
  });

  it("dispensa a chave do Resend em desenvolvimento", () => {
    expect(lerEnv({ ...valido, NODE_ENV: "development", RESEND_API_KEY: "" }).RESEND_API_KEY).toBeUndefined();
  });

  it("tira a barra do fim da APP_URL", () => {
    expect(lerEnv({ ...valido, APP_URL: "https://aprova.exemplo.com.br/" }).APP_URL).toBe(
      "https://aprova.exemplo.com.br",
    );
  });

  it("recusa remetente sem e-mail", () => {
    expect(() => lerEnv({ ...valido, EMAIL_REMETENTE: "Global AD" })).toThrow(/EMAIL_REMETENTE/);
  });

  it("recusa APP_URL sem protocolo", () => {
    expect(() => lerEnv({ ...valido, APP_URL: "aprova.exemplo.com.br" })).toThrow(/APP_URL/);
  });
});
