import { revalidatePath } from "next/cache";
import { DriveNaoConfigurado, FalhaNoDrive } from "@/lib/google/drive";
import { obterSessao } from "@/lib/sessao";
import { concluirUpload, UploadRecusado, type PedidoUpload } from "@/lib/uploads";

export const dynamic = "force-dynamic";

/** Registra no banco o arquivo que o navegador acabou de enviar ao Drive. */
export async function POST(pedido: Request) {
  const sessao = await obterSessao();
  if (!sessao) return Response.json({ erro: "Entre de novo." }, { status: 401 });
  try {
    const corpo = (await pedido.json()) as PedidoUpload & { driveId: string };
    const r = await concluirUpload(sessao.usuario, corpo);
    if (corpo.publicacaoId) revalidatePath(`/publicacoes/${corpo.publicacaoId}`);
    if (corpo.clienteId) revalidatePath(`/clientes/${corpo.clienteId}`);
    return Response.json(r);
  } catch (e) {
    if (e instanceof UploadRecusado || e instanceof DriveNaoConfigurado || e instanceof FalhaNoDrive)
      return Response.json({ erro: e.message }, { status: 400 });
    console.error("[upload] erro ao concluir:", e);
    return Response.json({ erro: "Não foi possível registrar o arquivo." }, { status: 500 });
  }
}
