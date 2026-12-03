import { iniciais } from "@/lib/regras-clientes";

/** Círculo com a cor e as iniciais do cliente (o logo entra com os uploads, na etapa 4). */
export function AvatarCliente({ nome, cor }: { nome: string; cor: string | null }) {
  return (
    <span className="avatar" style={{ background: cor ?? "var(--surface-2)" }} aria-hidden="true">
      {iniciais(nome)}
    </span>
  );
}
