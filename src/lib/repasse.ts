import { baixarArquivo, baixarMiniatura } from "@/lib/google/drive";

/**
 * Repassa um arquivo do Drive para o navegador, sem gravar na VPS.
 * Com ?miniatura=1, usa a miniatura do Drive (rápida, para listas).
 */
export async function repassarDoDrive(driveId: string, pedido: Request): Promise<Response> {
  const url = new URL(pedido.url);
  if (url.searchParams.get("miniatura") === "1") {
    const mini = await baixarMiniatura(driveId).catch(() => null);
    if (mini?.body)
      return new Response(mini.body, {
        headers: {
          "Content-Type": mini.headers.get("content-type") ?? "image/jpeg",
          "Cache-Control": "private, max-age=3600",
        },
      });
  }
  const resposta = await baixarArquivo(driveId, pedido.headers.get("range"));
  if (!resposta.ok && resposta.status !== 206) {
    console.error(`[midia] Drive respondeu HTTP ${resposta.status} para ${driveId}`);
    return new Response("Arquivo indisponível no Drive.", { status: 502 });
  }
  const cabecalhos = new Headers({ "Cache-Control": "private, max-age=3600", "Accept-Ranges": "bytes" });
  for (const h of ["content-type", "content-length", "content-range"]) {
    const v = resposta.headers.get(h);
    if (v) cabecalhos.set(h, v);
  }
  return new Response(resposta.body, { status: resposta.status, headers: cabecalhos });
}
