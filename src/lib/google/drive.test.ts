import { generateKeyPairSync, createVerify } from "node:crypto";
import { describe, expect, it } from "vitest";
import { montarAssercao } from "./drive";

describe("assinatura da conta de serviço", () => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const cred = {
    client_email: "aprova-drive@projeto.iam.gserviceaccount.com",
    private_key: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
  };

  it("monta um JWT RS256 válido com escopo do Drive", () => {
    const jwt = montarAssercao(cred, 1_000_000);
    const [cab, corpo, assinatura] = jwt.split(".");
    expect(JSON.parse(Buffer.from(cab, "base64url").toString())).toEqual({ alg: "RS256", typ: "JWT" });
    const claims = JSON.parse(Buffer.from(corpo, "base64url").toString());
    expect(claims).toMatchObject({
      iss: cred.client_email,
      scope: "https://www.googleapis.com/auth/drive",
      aud: "https://oauth2.googleapis.com/token",
      iat: 1_000_000,
      exp: 1_003_600,
    });
    expect(claims.sub).toBeUndefined();
    const ok = createVerify("RSA-SHA256").update(`${cab}.${corpo}`).verify(publicKey, Buffer.from(assinatura, "base64url"));
    expect(ok).toBe(true);
  });

  it("inclui o usuário quando há delegação", () => {
    const corpo = montarAssercao(cred, 1, "aprova@globalad.com.br").split(".")[1];
    expect(JSON.parse(Buffer.from(corpo, "base64url").toString()).sub).toBe("aprova@globalad.com.br");
  });
});

describe("chamadas ao Drive (com respostas simuladas)", () => {
  it("troca a chave por token, cria a pasta no Drive compartilhado e trata 404", async () => {
    const { mkdtempSync, writeFileSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const { vi } = await import("vitest");

    const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const dir = mkdtempSync(join(tmpdir(), "aprova-"));
    const arquivo = join(dir, "google.json");
    writeFileSync(
      arquivo,
      JSON.stringify({
        client_email: "aprova-drive@p.iam.gserviceaccount.com",
        private_key: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
      }),
    );
    Object.assign(process.env, {
      DATABASE_URL: "postgresql://u:s@localhost:5432/b",
      APP_URL: "http://localhost:3000",
      EMAIL_REMETENTE: "Aprova <aprova@exemplo.com>",
      GOOGLE_DRIVE_ID: "0AdriveTeste",
      GOOGLE_CREDENCIAIS: arquivo,
    });

    const chamadas: { url: string; init?: RequestInit }[] = [];
    const respostas = [
      new Response(JSON.stringify({ access_token: "tok", expires_in: 3600 })),
      new Response(JSON.stringify({ id: "pasta123" })),
      new Response(JSON.stringify({ error: { message: "File not found" } }), { status: 404 }),
    ];
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      chamadas.push({ url, init });
      return respostas.shift()!;
    });

    const { criarPasta, renomearPasta, FalhaNoDrive } = await import("./drive");
    expect(await criarPasta("Padaria Real")).toBe("pasta123");

    expect(chamadas[0].url).toBe("https://oauth2.googleapis.com/token");
    expect(chamadas[1].url).toContain("/drive/v3/files?fields=id&supportsAllDrives=true");
    expect((chamadas[1].init?.headers as Record<string, string>).Authorization).toBe("Bearer tok");
    expect(JSON.parse(String(chamadas[1].init?.body))).toEqual({
      name: "Padaria Real",
      mimeType: "application/vnd.google-apps.folder",
      parents: ["0AdriveTeste"],
    });

    // O token fica em cache; o 404 vira uma mensagem clara
    await expect(renomearPasta("x", "Novo")).rejects.toThrow(FalhaNoDrive);
    expect(chamadas).toHaveLength(3);
    vi.unstubAllGlobals();
  });
});
