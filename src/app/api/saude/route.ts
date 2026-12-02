import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Verificação de saúde: 200 se o app e o banco respondem, 503 se o banco não responde.
 * Usada pelo healthcheck do Docker e para conferir o deploy.
 */
export async function GET() {
  const inicio = Date.now();
  try {
    await db().$queryRaw`SELECT 1`;
    return Response.json(
      { ok: true, banco: "ok", ms: Date.now() - inicio },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (erro) {
    console.error("[saude] banco indisponível:", erro);
    return Response.json(
      { ok: false, banco: "indisponível" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
