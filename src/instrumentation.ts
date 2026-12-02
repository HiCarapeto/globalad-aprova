// Roda uma vez quando o servidor sobe: valida o .env antes de atender qualquer pedido.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { env } = await import("./lib/env");
    env();
  }
}
