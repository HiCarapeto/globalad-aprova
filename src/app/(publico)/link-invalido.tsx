import Link from "next/link";

export function LinkInvalido({ tipo }: { tipo: "convite" | "redefinicao" }) {
  return (
    <>
      <h2>Link vencido ou já usado</h2>
      {tipo === "convite" ? (
        <p>
          Este convite venceu ou já foi usado. Se você já criou a sua senha, é só entrar. Se não, peça um novo convite
          ao atendimento da Global AD.
        </p>
      ) : (
        <p>Este link venceu ou já foi usado. Peça um novo na tela de “Esqueci minha senha”.</p>
      )}
      <p className="rodape-form">
        <Link href="/entrar">Ir para o login</Link>
        {tipo === "redefinicao" && (
          <>
            {" · "}
            <Link href="/esqueci-senha">Pedir um novo link</Link>
          </>
        )}
      </p>
    </>
  );
}
