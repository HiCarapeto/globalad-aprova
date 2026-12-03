"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

type Destino = {
  destino: "publicacao" | "logo";
  publicacaoId?: string;
  varianteId?: string | null;
  clienteId?: string;
  uso?: "peca" | "capa" | "prova";
};

type Envio = { nome: string; progresso: number; erro?: string; feito?: boolean };

async function postar<T>(url: string, corpo: unknown): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
  const dados = (await r.json().catch(() => ({}))) as T & { erro?: string };
  if (!r.ok) throw new Error(dados.erro ?? `Erro ${r.status}`);
  return dados;
}

/** PUT de um pedaço do arquivo na sessão do Drive, com progresso. */
function enviarPedaco(
  url: string,
  arquivo: File,
  inicio: number,
  aoProgredir: (enviados: number) => void,
): Promise<{ status: number; corpo: string; range: string | null }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    if (inicio > 0) xhr.setRequestHeader("Content-Range", `bytes ${inicio}-${arquivo.size - 1}/${arquivo.size}`);
    xhr.upload.onprogress = (e) => aoProgredir(inicio + e.loaded);
    xhr.onload = () => resolve({ status: xhr.status, corpo: xhr.responseText, range: xhr.getResponseHeader("Range") });
    xhr.onerror = () => reject(new Error("rede"));
    xhr.send(inicio > 0 ? arquivo.slice(inicio) : arquivo);
  });
}

/** Pergunta ao Drive quanto do arquivo já chegou (para retomar). */
async function jaRecebido(url: string, tamanho: number): Promise<number | "completo"> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Range", `bytes */${tamanho}`);
    xhr.onload = () => {
      if (xhr.status === 200 || xhr.status === 201) return resolve("completo");
      const m = /bytes=0-(\d+)/.exec(xhr.getResponseHeader("Range") ?? "");
      resolve(m ? Number(m[1]) + 1 : 0);
    };
    xhr.onerror = () => resolve(0);
    xhr.send();
  });
}

/** Envia um arquivo direto do navegador para o Drive e registra no Aprova. Devolve o id registrado. */
async function enviar(destino: Destino, arquivo: File, aoProgredir: (p: number) => void): Promise<string> {
  const { url } = await postar<{ url: string }>("/api/uploads", {
    ...destino,
    nome: arquivo.name,
    mimeType: arquivo.type,
    tamanho: arquivo.size,
  });
  let inicio = 0;
  for (let tentativa = 0; tentativa < 4; tentativa++) {
    try {
      const r = await enviarPedaco(url, arquivo, inicio, (n) => aoProgredir(n / arquivo.size));
      if (r.status === 200 || r.status === 201) {
        const { id } = JSON.parse(r.corpo) as { id: string };
        const registrado = await postar<{ id: string }>("/api/uploads/concluir", {
          ...destino,
          nome: arquivo.name,
          mimeType: arquivo.type,
          tamanho: arquivo.size,
          driveId: id,
        });
        return registrado.id;
      }
      if (r.status >= 400 && r.status < 500 && r.status !== 408) throw new Error(`O Drive recusou o envio (HTTP ${r.status}).`);
    } catch (e) {
      if ((e as Error).message !== "rede") throw e;
    }
    // Caiu a conexão ou o Drive pediu para tentar de novo: retoma de onde parou
    await new Promise((r) => setTimeout(r, 1000 * 2 ** tentativa));
    const recebido = await jaRecebido(url, arquivo.size);
    if (recebido === "completo") throw new Error("O envio terminou, mas a confirmação se perdeu. Recarregue a página.");
    inicio = recebido;
  }
  throw new Error("A conexão caiu várias vezes. Tente de novo.");
}

export function EnviarArquivos({
  destino,
  multiplo = true,
  aceita = "image/*,video/*",
  rotulo = "+ Enviar arquivos",
  aoConcluir,
}: {
  destino: Destino;
  multiplo?: boolean;
  aceita?: string;
  rotulo?: string;
  /** Chamado com o id de cada arquivo registrado */
  aoConcluir?: (id: string) => void;
}) {
  const router = useRouter();
  const campo = useRef<HTMLInputElement>(null);
  const [envios, setEnvios] = useState<Envio[]>([]);
  const ocupado = envios.some((e) => !e.feito && !e.erro);

  async function escolher(arquivos: FileList | null) {
    if (!arquivos?.length) return;
    const lista = [...arquivos].slice(0, multiplo ? 20 : 1);
    setEnvios(lista.map((a) => ({ nome: a.name, progresso: 0 })));
    // Um de cada vez, na ordem escolhida (a ordem vira a ordem das mídias)
    for (let i = 0; i < lista.length; i++) {
      const atualizar = (mudanca: Partial<Envio>) =>
        setEnvios((atual) => atual.map((e, j) => (j === i ? { ...e, ...mudanca } : e)));
      try {
        const id = await enviar(destino, lista[i], (p) => atualizar({ progresso: p }));
        atualizar({ progresso: 1, feito: true });
        aoConcluir?.(id);
      } catch (e) {
        atualizar({ erro: (e as Error).message });
      }
    }
    if (campo.current) campo.current.value = "";
    router.refresh();
  }

  return (
    <div className="enviar">
      <label className={`btn btn-secundario btn-sm${ocupado ? " desabilitado" : ""}`}>
        {ocupado ? "Enviando…" : rotulo}
        <input
          ref={campo}
          type="file"
          accept={aceita}
          multiple={multiplo}
          hidden
          disabled={ocupado}
          onChange={(e) => escolher(e.target.files)}
        />
      </label>
      {envios.length > 0 && (
        <ul className="envios" aria-live="polite">
          {envios.map((e, i) => (
            <li key={i} className={e.erro ? "erro" : e.feito ? "feito" : ""}>
              <span className="nome">{e.nome}</span>
              {e.erro ? (
                <span>{e.erro}</span>
              ) : (
                <progress value={e.progresso} max={1} aria-label={`Envio de ${e.nome}`} />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
