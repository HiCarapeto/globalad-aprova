import { DriveNaoConfigurado, FalhaNoDrive } from "@/lib/google/drive";
import { obterSessao } from "@/lib/sessao";
import { iniciarUpload, UploadRecusado, type PedidoUpload } from "@/lib/uploads";

export const dynamic = "force-dynamic";

/** Abre a sessão de upload no Drive; o navegador envia o arquivo direto para o Google. */
export async function POST(pedido: Request) {
  const sessao = await obterSessao();
  if (!sessao) return Response.json({ erro: "Entre de novo." }, { status: 401 });
  try {
    const corpo = (await pedido.json()) as PedidoUpload;
    const url = await iniciarUpload(sessao.usuario, corpo);
    return Response.json({ url });
  } catch (e) {
    if (e instanceof UploadRecusado || e instanceof DriveNaoConfigurado || e instanceof FalhaNoDrive)
      return Response.json({ erro: e.message }, { status: 400 });
    console.error("[upload] erro ao iniciar:", e);
    return Response.json({ erro: "Não foi possível iniciar o envio." }, { status: 500 });
  }
}
