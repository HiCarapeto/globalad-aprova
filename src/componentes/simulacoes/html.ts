/**
 * Simulações por rede, portadas do protótipo (docs/referencia/aprova-artefato.html,
 * funções simIG, simFB, simLI, simX, simTT, simYT e auxiliares).
 * Gera o mesmo HTML do protótipo; todo texto vindo de usuário passa por esc().
 */
import type { Formato, Rede } from "@/generated/prisma/enums";
import { FUSO } from "@/lib/datas";

export type MidiaSim = { tipo: "imagem" | "video"; src: string; poster?: string };

export type ClienteSim = {
  nome: string;
  arroba: string | null;
  cor: string | null;
  logoUrl: string | null;
  site: string | null;
  cidade: string | null;
};

export type DadosSim = {
  rede: Rede;
  formato: Formato;
  titulo: string;
  legenda: string;
  subtitulo: string;
  enqueteOpcoes: string[];
  enqueteDias: number | null;
  cta: string;
  link: string;
  impulsionar: boolean;
  /** Data de publicação em ISO, ou null (gaveta) */
  data: string | null;
  midias: MidiaSim[];
  cliente: ClienteSim;
};

export function esc(s: unknown): string {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** Legenda com #hashtags e @menções destacadas. */
export function capHTML(t: string): string {
  return esc(t).replace(/(^|\s)([#@][\wÀ-ÿ_.]+)/g, '$1<span class="tag">$2</span>');
}

const I = {
  heart:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20s-7-4.4-9.2-8.6C1.2 8.2 3 4.5 6.6 4.5c2.2 0 3.6 1.3 4.4 2.6.8-1.3 2.2-2.6 4.4-2.6 3.6 0 5.4 3.7 3.8 6.9C19 15.6 12 20 12 20z"/></svg>',
  heartF:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 20s-7-4.4-9.2-8.6C1.2 8.2 3 4.5 6.6 4.5c2.2 0 3.6 1.3 4.4 2.6.8-1.3 2.2-2.6 4.4-2.6 3.6 0 5.4 3.7 3.8 6.9C19 15.6 12 20 12 20z"/></svg>',
  comment:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 12a8 8 0 1 1-3.1-6.3A8 8 0 0 1 20 12z"/><path d="M20 20l-2.6-2.6"/></svg>',
  commentF:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3z"/></svg>',
  send:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 3L10 14"/><path d="M21 3l-7 18-4-7-7-4z"/></svg>',
  bookmark:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 3h12v18l-6-4-6 4z"/></svg>',
  bookmarkF:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 3h12v18l-6-4-6 4z"/></svg>',
  share:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 4l9 8-9 8v-5c-6 0-9 2-11 5 1-6 4-10 11-11z"/></svg>',
  shareO:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M13 5l8 7-8 7v-4c-5 0-8 1.5-10 4.5 1-5.5 4-9 10-10z"/></svg>',
  repost:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 9V7a2 2 0 0 1 2-2h12l-3-3M20 15v2a2 2 0 0 1-2 2H6l3 3"/></svg>',
  dots:'<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>',
  globe:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" style="width:12px;height:12px;vertical-align:-1px"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg>',
  thumb:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 11v9H4v-9zM7 11l4-8c1.5 0 2.5 1 2.5 2.5V9h5.2a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.5 20H7"/></svg>',
  thumbDown:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" style="transform:rotate(180deg)"><path d="M7 11v9H4v-9zM7 11l4-8c1.5 0 2.5 1 2.5 2.5V9h5.2a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.5 20H7"/></svg>',
  views:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  music:'<svg viewBox="0 0 24 24" fill="currentColor" style="width:14px;height:14px"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
  play:'<svg viewBox="0 0 24 24" fill="#fff" style="width:26px;height:26px"><path d="M8 5v14l11-7z"/></svg>',
  remix:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 7h11l-3-3M20 17H9l3 3"/></svg>',
};

// ---------- auxiliares ----------

function iniciais(nome: string) {
  return nome.trim().split(/\s+/).slice(0, 2).map((w) => w[0] ?? "").join("").toUpperCase() || "?";
}

function avatar(c: ClienteSim, tamanho: number) {
  const st = `width:${tamanho}px;height:${tamanho}px;--c:${esc(c.cor || "#444")};font-size:${Math.round(tamanho * 0.38)}px`;
  return `<span class="av" style="${st}">${c.logoUrl ? `<img src="${esc(c.logoUrl)}" alt="">` : esc(iniciais(c.nome))}</span>`;
}

const handle = (c: ClienteSim) => String(c.arroba || c.nome || "cliente").replace(/^@/, "").toLowerCase().replace(/\s+/g, "");

type Item = { tipo: "imagem" | "video" | "ph"; src?: string; poster?: string; rotulo?: string; hue?: number };

function midiasDe(d: DadosSim): Item[] {
  return d.midias.length ? d.midias : [{ tipo: "ph", rotulo: d.titulo || "Mídia não anexada", hue: 220 }];
}

function midiaHTML(m: Item, tap = false) {
  if (m.tipo === "video") {
    const poster = m.poster ? ` poster="${esc(m.poster)}"` : "";
    return tap
      ? `<video class="tapv" src="${esc(m.src)}"${poster} playsinline loop preload="none" muted></video><div class="playhint"><i>${I.play}</i></div>`
      : `<video src="${esc(m.src)}"${poster} controls playsinline preload="none"></video>`;
  }
  if (m.tipo === "imagem") return `<img src="${esc(m.src)}" alt="" loading="lazy">`;
  return `<div class="ph" style="--h:${Number(m.hue) || 220}"><span>${esc(m.rotulo || "Arte em produção")}</span></div>`;
}

function carrossel(d: DadosSim, i: number, proporcao: string | null, opcoes: { tap?: boolean; contador?: boolean } = {}) {
  const itens = midiasDe(d);
  const n = itens.length;
  i = Math.min(i, n - 1);
  return `<div class="car" data-n="${n}" ${proporcao ? `style="aspect-ratio:${proporcao}"` : ""}>
    <div class="car-track" style="transform:translateX(-${i * 100}%)">${itens.map((m) => `<div class="car-slide" style="position:relative">${midiaHTML(m, opcoes.tap)}</div>`).join("")}</div>
    ${n > 1 ? `<button type="button" class="car-btn prev" data-car="-1" aria-label="Anterior" ${i === 0 ? "hidden" : ""}>‹</button>
    <button type="button" class="car-btn next" data-car="1" aria-label="Próximo" ${i === n - 1 ? "hidden" : ""}>›</button>
    ${opcoes.contador !== false ? `<span class="car-count">${i + 1}/${n}</span>` : ""}` : ""}
  </div>`;
}

function pontos(d: DadosSim, i: number) {
  const n = midiasDe(d).length;
  if (n < 2) return "";
  return `<div class="dots">${Array.from({ length: n }, (_, k) => `<i class="${k === i ? "on" : ""}"></i>`).join("")}</div>`;
}

const semMidia = (d: DadosSim) => d.formato === "texto";
const minutosDeLeitura = (d: DadosSim) => Math.max(1, Math.round(String(d.legenda || "").split(/\s+/).length / 200));

function dataCurta(d: DadosSim) {
  if (!d.data) return "Sem data";
  return new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, day: "2-digit", month: "short" }).format(new Date(d.data));
}
function dataLonga(d: DadosSim) {
  if (!d.data) return "Sem data";
  return new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, day: "numeric", month: "long" }).format(new Date(d.data));
}
function hora(d: DadosSim) {
  if (!d.data) return "";
  return new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" }).format(new Date(d.data));
}

// ---------- redes ----------

function simIG(d: DadosSim, c: ClienteSim, i: number) {
  if (d.formato === "reels") return simVertical(d, c, i, "reels");
  if (d.formato === "story") return simStory(d, c, i);
  return `<div class="sim sim-ig">
    <div class="ig-head"><span class="ring">${avatar(c, 32)}</span><div class="who2"><b>${esc(handle(c))}</b><div class="sm">${d.impulsionar ? "Patrocinado" : esc(c.cidade || "")}</div></div>${I.dots}</div>
    ${carrossel(d, i, "4/5")}
    ${d.impulsionar ? `<div class="ig-cta"><span>${esc(d.cta || "Saiba mais")}</span><span>›</span></div>` : ""}
    <div class="ig-actions">${I.heart}${I.comment}${I.send}<div>${pontos(d, i)}</div>${I.bookmark}</div>
    <div class="ig-body"><b>1.284 curtidas</b><div class="cap"><b>${esc(handle(c))}</b> ${capHTML(d.legenda)}</div>
    <span class="sm">Ver todos os 48 comentários</span><span class="sm" style="font-size:11px;text-transform:uppercase">${esc(dataLonga(d))}</span></div>
  </div>`;
}

function simStory(d: DadosSim, c: ClienteSim, i: number) {
  const n = midiasDe(d).length;
  return `<div class="sim sim-v">${carrossel(d, i, null, { tap: true, contador: false })}
    <div class="ov"><div><div class="st-bars">${Array.from({ length: n }, (_, k) => `<i class="${k <= i ? "on" : ""}"></i>`).join("")}</div>
      <div class="st-head">${avatar(c, 28)}<span>${esc(handle(c))}</span><span style="opacity:.7;font-weight:400">${d.impulsionar ? "Patrocinado" : "2 h"}</span></div></div>
      <div>${d.impulsionar ? `<div style="padding:0 12px"><div class="v-cta"><span>${esc(d.cta || "Saiba mais")}</span><span>›</span></div></div>` : ""}
      <div class="st-reply"><span>${d.rede === "facebook" ? "Responder…" : "Enviar mensagem"}</span>${I.heart}${I.send}</div></div></div></div>`;
}

function simVertical(d: DadosSim, c: ClienteSim, i: number, tipo: "reels" | "tiktok" | "shorts" | "fbreels") {
  const tt = tipo === "tiktok", yt = tipo === "shorts", fb = tipo === "fbreels";
  const topo = tt
    ? `<div class="v-top"><span class="dim">Seguindo</span><span>Para você</span></div>`
    : yt
      ? `<div class="v-top" style="justify-content:flex-start">Shorts</div>`
      : `<div class="v-top" style="justify-content:flex-start">Reels</div>`;
  const seguir = tt ? '<span class="fl red">Seguir</span>' : yt ? '<span class="fl yt">Inscrever-se</span>' : '<span class="fl">Seguir</span>';
  const trilho = tt
    ? `${avatar(c, 40)}<span>${I.heartF}18,4 mil</span><span>${I.commentF}326</span><span>${I.bookmarkF}1.102</span><span>${I.share}890</span>`
    : yt
      ? `<span>${I.thumb}12 mil</span><span>${I.thumbDown}Não gostei</span><span>${I.commentF}214</span><span>${I.share}Compartilhar</span><span>${I.remix}Remix</span>`
      : fb
        ? `<span>${I.thumb}2,3 mil</span><span>${I.comment}84</span><span>${I.shareO}41</span><span>${I.dots}</span>`
        : `<span>${I.heart}4.812</span><span>${I.comment}96</span><span>${I.send}</span><span>${I.dots}</span>`;
  return `<div class="sim sim-v">${carrossel(d, i, null, { tap: true })}
    <div class="ov">${topo}
      <div class="v-bottom"><div class="v-info">
        <div class="v-who">${tt ? "" : avatar(c, 30)}<span>${fb ? esc(c.nome) : (tt ? "" : "@") + esc(handle(c))}</span>${tt ? "" : seguir}</div>
        ${d.impulsionar ? `<span class="v-sponsor">Patrocinado</span>` : ""}
        ${yt && d.titulo ? `<b>${esc(d.titulo)}</b>` : ""}
        <div class="cap">${capHTML(d.legenda)}</div>
        ${yt ? "" : `<div style="display:flex;gap:6px;align-items:center;font-size:12.5px">${I.music}<span>Áudio original · ${esc(handle(c))}</span></div>`}
        ${d.impulsionar ? `<div class="v-cta"><span>${esc(d.cta || "Saiba mais")}</span><span>›</span></div>` : ""}
      </div><div class="v-rail">${trilho}</div></div>
    </div></div>`;
}

function simFB(d: DadosSim, c: ClienteSim, i: number) {
  if (d.formato === "story") return simStory(d, c, i);
  if (d.formato === "reels") return simVertical(d, c, i, "fbreels");
  const itens = midiasDe(d);
  const fundo = semMidia(d) && [...(d.legenda || "")].length <= 130;
  const blocoMidia = semMidia(d)
    ? fundo
      ? `<div class="fb-textbg">${esc(d.legenda || "")}</div>`
      : ""
    : d.formato === "carrossel" && itens.length > 1
      ? `<div class="fbcar">${itens.map((m, k) => `<div class="fbcard"><div class="sq">${midiaHTML(m)}</div><div class="ft"><span>${esc(d.titulo || c.nome)}</span><span class="sm">${k + 1}/${itens.length}</span></div></div>`).join("")}</div>`
      : carrossel(d, i, d.formato === "video" ? "16/9" : "1/1");
  return `<div class="sim sim-fb">
    <div class="fb-head">${avatar(c, 40)}<div class="who2"><b>${esc(c.nome)}</b><div class="sm">${d.impulsionar ? "Patrocinado" : esc(`${dataCurta(d)} às ${hora(d)}`)} · ${I.globe}</div></div>${I.dots}</div>
    ${fundo ? "" : `<div class="fb-text cap" ${semMidia(d) ? 'style="font-size:16px"' : ""}>${capHTML(d.legenda)}</div>`}
    ${blocoMidia}
    ${d.impulsionar ? `<div class="fb-cta"><div style="min-width:0"><div class="sm">${esc((d.link || c.site || "").replace(/^https?:\/\//, "").toUpperCase())}</div><b style="font-size:14px">${esc(d.titulo || "")}</b></div><span class="b">${esc(d.cta || "Saiba mais")}</span></div>` : ""}
    <div class="fb-stats"><span><span class="reacts"><i style="background:#1877f2"></i><i style="background:#f33e58"></i></span> 342</span><span>27 comentários · 12 compartilhamentos</span></div>
    <div class="fb-acts"><span>${I.thumb}Curtir</span><span>${I.comment}Comentar</span><span>${I.shareO}Compartilhar</span></div>
  </div>`;
}

function liGrade(d: DadosSim) {
  const itens = midiasDe(d);
  const n = itens.length;
  const mostrar = itens.slice(0, 4);
  if (n === 1) return `<div class="lig"><div style="aspect-ratio:1.91/1">${midiaHTML(itens[0])}</div></div>`;
  if (n === 2) return `<div class="lig lig2">${mostrar.map((m) => `<div>${midiaHTML(m)}</div>`).join("")}</div>`;
  return `<div class="lig lig3"><div class="big">${midiaHTML(mostrar[0])}</div><div class="row${Math.min(n, 4) - 1}">${mostrar
    .slice(1)
    .map((m, k) => `<div>${midiaHTML(m)}${k === 2 && n > 4 ? `<span class="more">+${n - 4}</span>` : ""}</div>`)
    .join("")}</div></div>`;
}

function liDocumento(d: DadosSim, i: number) {
  const n = midiasDe(d).length;
  i = Math.min(i, n - 1);
  return `<div class="li-docv">${carrossel(d, i, "4/5", { contador: false })}
    <div class="li-doc-top"><b>${esc(d.titulo || "Documento")}</b><span> • ${n} página${n > 1 ? "s" : ""}</span></div>
    <div class="li-doc-bot"><span>${i + 1} / ${n}</span><i class="li-prog"><i style="width:${((i + 1) / n) * 100}%"></i></i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></div></div>`;
}

const DURACAO: Record<string, string> = { "1": "1 dia", "3": "3 dias", "7": "1 semana", "14": "2 semanas" };

function simLI(d: DadosSim, c: ClienteSim, i: number) {
  const f = d.formato;
  const dias = DURACAO[String(d.enqueteDias ?? 7)] ?? "1 semana";
  let corpo = "";
  if (f === "artigo")
    corpo = `<div class="li-art">${d.midias.length ? `<div class="li-art-img">${midiaHTML(midiasDe(d)[0])}</div>` : ""}<div class="li-art-b"><b>${esc(d.titulo || "Título do artigo")}</b><span class="sm">${esc(c.nome)} · ${minutosDeLeitura(d)} min de leitura</span></div></div>`;
  else if (f === "enquete")
    corpo = `<div class="li-poll"><b>${esc(d.titulo || "Pergunta da enquete")}</b><span class="sm">O autor pode ver como você vota. <u>Saiba mais</u></span>
      ${(d.enqueteOpcoes.length ? d.enqueteOpcoes : ["Opção 1", "Opção 2"]).slice(0, 4).map((o) => `<span class="li-opt">${esc(o)}</span>`).join("")}
      <span class="sm">0 votos · ${dias} restante${dias.startsWith("1 ") ? "" : "s"}</span></div>`;
  else if (f === "evento")
    corpo = `<div class="li-event"><div class="ev-cover">${midiaHTML(d.midias.length ? midiasDe(d)[0] : { tipo: "ph", rotulo: d.titulo || "Capa do evento", hue: 215 })}</div>
      <div class="ev-b"><span class="sm" style="color:#b24020;font-weight:600">${esc(d.subtitulo || "Data a definir")}</span><b>${esc(d.titulo || "Nome do evento")}</b><span class="sm">Evento de ${esc(c.nome)} · 48 participantes</span><span class="ev-btn">Ver evento</span></div></div>`;
  else if (f === "carrossel") corpo = liDocumento(d, i);
  else if (f === "multiimagem") corpo = liGrade(d);
  else if (f === "texto") corpo = "";
  else corpo = carrossel(d, i, f === "video" ? "16/9" : f === "videovertical" ? "4/5" : "1.91/1");
  const texto = f === "artigo" ? d.subtitulo : d.legenda;
  return `<div class="sim sim-li">
    <div class="li-head">${avatar(c, 46)}<div class="who2"><b>${esc(c.nome)}</b><div class="sm">12.408 seguidores</div><div class="sm">${d.impulsionar ? "Promovido" : "2 h · " + I.globe}</div></div><span class="follow">+ Seguir</span></div>
    ${texto ? `<div class="li-text cap">${capHTML(texto)}</div>` : ""}
    ${corpo}
    ${d.impulsionar && !["enquete", "evento"].includes(f) ? `<div class="fb-cta"><b style="font-size:13px;min-width:0">${esc(d.titulo || "")}</b><span class="b" style="border:1px solid var(--sim-link);background:none;color:var(--sim-link);border-radius:99px">${esc(d.cta || "Saiba mais")}</span></div>` : ""}
    <div class="li-stats"><span><span class="reacts"><i style="background:#378fe9"></i><i style="background:#df704d"></i><i style="background:#6dae4f"></i></span> 186</span><span>14 comentários · 9 compartilhamentos</span></div>
    <div class="li-acts"><span>${I.thumb}Gostei</span><span>${I.comment}Comentar</span><span>${I.repost}Compartilhar</span><span>${I.send}Enviar</span></div>
  </div>`;
}

function simX(d: DadosSim, c: ClienteSim, i: number) {
  const itens = midiasDe(d).slice(0, 4);
  const n = itens.length;
  const midia = semMidia(d)
    ? ""
    : d.formato === "carrossel" && n > 1
      ? `<div class="x-media"><div class="x-grid n${n}">${itens.map((m) => `<div>${midiaHTML(m)}</div>`).join("")}</div></div>`
      : `<div class="x-media">${carrossel(d, i, "16/9")}</div>`;
  const tamanho = [...(d.legenda || "")].length;
  return `<div class="sim sim-x"><div class="x-post">${avatar(c, 40)}<div style="min-width:0">
    <div class="x-top"><b>${esc(c.nome)}</b><span class="sm">@${esc(handle(c))} · ${esc(dataCurta(d))}</span></div>
    <div class="x-text cap">${capHTML(d.legenda)}</div>
    ${midia}
    ${d.impulsionar ? `<div class="sm" style="margin-top:6px">Promovido</div>` : ""}
    <div class="x-acts"><span>${I.comment}38</span><span>${I.repost}112</span><span>${I.heart}904</span><span>${I.views}21 mil</span><span>${I.bookmark}</span></div>
    ${tamanho > 280 ? `<div class="sm" style="color:#e0245e;margin-top:6px">Texto com ${tamanho} caracteres: acima do limite de 280 de contas sem assinatura.</div>` : ""}
  </div></div></div>`;
}

function simYT(d: DadosSim, c: ClienteSim, i: number) {
  if (d.formato === "shorts") return simVertical(d, c, i, "shorts");
  return `<div class="sim sim-yt"><div class="yt-player">${carrossel(d, i, "16/9")}<div class="yt-prog"><i></i></div></div>
    <div class="yt-body">
      ${d.impulsionar ? `<div class="yt-ad"><span><b>Patrocinado</b> · ${esc(c.nome)}</span><span class="b">${esc(d.cta || "Saiba mais")}</span></div>` : ""}
      <div class="yt-title">${esc(d.titulo || "Título do vídeo")}</div>
      <div class="sm">3,2 mil visualizações · há 1 dia</div>
      <div class="yt-ch">${avatar(c, 36)}<div class="who2"><b>${esc(c.nome)}</b><div class="sm">8,4 mil inscritos</div></div><span class="yt-sub">Inscrever-se</span></div>
      <div class="yt-pills"><span>${I.thumb}214</span><span>${I.shareO}Compartilhar</span><span>${I.bookmark}Salvar</span></div>
      <div class="yt-desc cap">${capHTML(d.legenda)}</div>
    </div></div>`;
}

/** HTML da simulação da rede, com o item i do carrossel visível. */
export function simular(d: DadosSim, i = 0): string {
  const c = d.cliente;
  switch (d.rede) {
    case "instagram":
      return simIG(d, c, i);
    case "facebook":
      return simFB(d, c, i);
    case "linkedin":
      return simLI(d, c, i);
    case "x":
      return simX(d, c, i);
    case "tiktok":
      return simVertical(d, c, i, "tiktok");
    case "youtube":
      return simYT(d, c, i);
  }
}
