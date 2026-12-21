/**
 * @fileoverview O resumo falado da família (29/11/2026; veio do testes/relatos_visitas/t4_ida_e_volta.html).
 *
 * "Antes de bater na porta": a família e as últimas visitas, em partes, a família primeiro (para quem vai pela
 * primeira vez, acompanhando quem já conhece). A voz é a do próprio celular (speechSynthesis), que no Android costuma
 * funcionar sem internet. Na tela, Anterior, Ouvir/Pausar e Próxima; no fone, os botões de música (MediaSession):
 * 1 toque pausa ou continua, 2 toques vão para a próxima parte, 3 toques voltam. Para os botões do fone chegarem ao
 * app, ele toca um som mudo em laço enquanto o resumo ou o Modo Bolso estão em uso.
 * Os toques (30/11/2026): no Moto E7 o sistema não manda comandos, só uma tecla por toque (testes/fone). O app conta os
 * toques e decide 0,7 s depois do último; os comandos do sistema (iPhone, Bluetooth) também valem, sem contar em dobro.
 * Cada comando do fone é falado: "pausa", "continua", "próxima", "anterior"; nas pontas, "início" e "fim".
 */

import {esc} from '../telas/comum.js';
import {paraFalar} from '../core/numeros_falados.js';

const temVoz = typeof window !== 'undefined' && 'speechSynthesis' in window;
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/** O estado do leitor (uma visita por vez). */
export const leitor = {partes: [], parte: 0, falando: false, vez: 0, nome: ''};

/** Avisa quem desenha o tocador ("mudou"). */
export const eventos = new EventTarget();
const avisarMudou = () => eventos.dispatchEvent(new Event('mudou'));

/**
 * O que os botões do fone fazem no Modo Bolso ("alternar", "proxima", "anterior"). null: o padrão, a leitura.
 * @type {?function(string): void}
 */
let comandoDoFone = null;

/** @param {?function(string): void} fn null volta ao padrão. */
export function definirFone(fn) {
  comandoDoFone = fn;
}

/**
 * Quem está com o fone agora (a ajuda guarda e devolve ao fechar, 11/12/2026).
 * @return {{fn: ?function(string): void, ligado: boolean}}
 */
export function estadoDoFone() {
  return {fn: comandoDoFone, ligado};
}

/**
 * Silêncio na casa da família (30/11/2026): enquanto devolver true (da Chegada à Saída), nada é lido em voz alta, nem
 * pela faixa, nem pelo fone, nem pelo tocador.
 * @type {function(): boolean}
 */
let silencio = () => false;

/** @param {function(): boolean} fn */
export function definirSilencio(fn) {
  silencio = fn;
}

/** O que falar em cada comando, se não houver a fala gravada. */
const TEXTO_DAS_FALAS = {pausa: 'Pausa.', continua: 'Continua.', proxima: 'Próxima.', anterior: 'Anterior.',
  inicio: 'Início.', fim: 'Fim.'};

/**
 * Toca uma fala gravada (sons/falas/); o Modo Bolso informa. null: a voz do celular.
 * @type {?function(string): !Promise<boolean>}
 */
let falaGravada = null;

/** @param {?function(string): !Promise<boolean>} fn Devolve false se a fala não está pronta. */
export function definirFalas(fn) {
  falaGravada = fn;
}

/** @param {string} nome @return {!Promise<void>} */
async function dizer(nome) {
  if (!(falaGravada && await falaGravada(nome))) {
    await falarTexto(TEXTO_DAS_FALAS[nome]);
  }
}

/**
 * Um comando do fone, falado. Nas pontas da lista, não repete a parte: diz "início" ou "fim" e espera (1 toque continua).
 * @param {string} qual "alternar", "proxima" ou "anterior".
 */
export async function executar(qual) {
  if (!leitor.partes.length || silencio()) {
    return;
  }
  const lendo = leitor.falando;
  const alvo = leitor.parte + (qual === 'proxima' ? 1 : qual === 'anterior' ? -1 : 0);
  pausar();
  const vez = leitor.vez;
  let fala = qual;
  let segue = true;
  if (qual === 'alternar') {
    fala = lendo ? 'pausa' : 'continua';
    segue = !lendo;
  } else if (alvo < 0 || alvo >= leitor.partes.length) {
    fala = alvo < 0 ? 'inicio' : 'fim';
    segue = false;
  }
  if (segue) {
    leitor.parte = alvo; // um comando logo em seguida parte daqui
  }
  await dizer(fala);
  if (segue && vez === leitor.vez) {
    lerDesde(alvo);
  }
}

/** @param {string} qual "alternar", "proxima" ou "anterior". */
function pedidoDoFone(qual) {
  if (!ligado) {
    return; // saiu da tela entre o toque e a contagem
  }
  if (comandoDoFone) {
    comandoDoFone(qual);
  } else {
    executar(qual);
  }
}

/** O fone comanda o resumo ou o Modo Bolso (som mudo ligado). */
let ligado = false;
/** Toques com menos que isto entre um e outro são do mesmo comando (o Moto E7 chegou a 0,56 s). */
const ENTRE_TOQUES_MS = 700;
/** Tecla e comando do sistema com menos que isto entre si são o mesmo toque. */
const MESMO_TOQUE_MS = 150;
const toques = {n: 0, relogio: 0, em: 0, origem: ''};

/** @param {string} origem "tecla" ou "sistema". @return {boolean} É o mesmo toque que já veio pelo outro caminho. */
function repetido(origem) {
  const agora = performance.now();
  const igual = toques.origem && toques.origem !== origem && agora - toques.em < MESMO_TOQUE_MS;
  if (!igual) {
    toques.em = agora;
    toques.origem = origem;
  }
  return igual;
}

/** Um toque simples no botão do fone: espera para saber se vem outro. @param {string} origem */
function contarToque(origem) {
  if (!ligado || repetido(origem)) {
    return;
  }
  toques.n++;
  clearTimeout(toques.relogio);
  toques.relogio = setTimeout(() => {
    const n = toques.n;
    toques.n = 0;
    pedidoDoFone(n === 1 ? 'alternar' : n === 2 ? 'proxima' : 'anterior');
  }, ENTRE_TOQUES_MS);
}

/** Um comando pronto (o celular ou o fone já contou os toques). @param {string} qual @param {string} origem */
function comandoPronto(qual, origem) {
  if (!ligado || repetido(origem)) {
    return;
  }
  clearTimeout(toques.relogio);
  toques.n = 0;
  pedidoDoFone(qual);
}

if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('keydown', (e) => {
    if (!ligado || e.repeat) {
      return;
    }
    if (['MediaPlayPause', 'MediaPlay', 'MediaPause', 'HeadsetHook'].includes(e.key)) {
      contarToque('tecla');
    } else if (e.key === 'MediaTrackNext' || e.key === 'MediaTrackPrevious') {
      comandoPronto(e.key === 'MediaTrackNext' ? 'proxima' : 'anterior', 'tecla');
    }
  });
}

function vozPtBr() {
  const vozes = temVoz ? speechSynthesis.getVoices() : [];
  return vozes.find((v) => /pt[-_]BR/i.test(v.lang) && v.localService) || vozes.find((v) => /pt[-_]BR/i.test(v.lang)) ||
    vozes.find((v) => /^pt/i.test(v.lang)) || null;
}
if (temVoz) {
  speechSynthesis.getVoices();
  speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices();
}


/**
 * Fala um texto com a voz do celular (corta o que estiver falando).
 * @param {string} texto
 * @return {!Promise<void>}
 */
export function falarTexto(texto) {
  return new Promise((ok) => {
    if (!temVoz) {
      ok();
      return;
    }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(paraFalar(texto));
    u.lang = 'pt-BR';
    const v = vozPtBr();
    if (v) {
      u.voice = v;
    }
    u.rate = 0.95;
    u.onend = () => ok();
    u.onerror = () => ok();
    speechSynthesis.speak(u);
  });
}

/**
 * As partes da família de agora.
 * @param {string} nome Nome da família (para o fone).
 * @param {!Array<{titulo: string, texto: string}>} partes
 */
export function definirPartes(nome, partes) {
  if (leitor.nome !== nome) {
    pausar();
    leitor.parte = 0;
  }
  leitor.nome = nome;
  leitor.partes = partes;
  leitor.parte = Math.min(leitor.parte, Math.max(partes.length - 1, 0));
}

/** Atualiza o tocador e o que o fone mostra. */
function atualizar() {
  avisarMudou();
  if ('mediaSession' in navigator && leitor.partes.length) {
    try {
      navigator.mediaSession.metadata = new MediaMetadata({title: leitor.partes[leitor.parte].titulo,
        artist: 'Resumo da visita', album: leitor.nome});
      navigator.mediaSession.playbackState = leitor.falando ? 'playing' : 'paused';
    } catch (erro) {
      // sem MediaMetadata
    }
  }
}

/**
 * Lê a partir da parte i até a parte "ate" (padrão: o fim). Pausar, Próxima e Anterior cortam e recomeçam.
 * @param {number} i
 * @param {number=} ate A última parte a ler (os botões da faixa da visita leem só um grupo; 03/12/2026).
 */
export async function lerDesde(i, ate = Infinity) {
  if (!leitor.partes.length || silencio()) {
    return;
  }
  const vez = ++leitor.vez;
  ligarSessaoDeMidia();
  const ultima = Math.min(ate, leitor.partes.length - 1);
  for (let j = Math.max(0, Math.min(i, leitor.partes.length - 1)); j <= ultima; j++) {
    leitor.parte = j;
    leitor.falando = true;
    atualizar();
    await falarTexto(leitor.partes[j].titulo + '. ' + leitor.partes[j].texto);
    if (vez !== leitor.vez) {
      return; // outro comando assumiu
    }
    await esperar(600);
    if (vez !== leitor.vez) {
      return;
    }
  }
  leitor.falando = false;
  atualizar();
  if (comandoDoFone && vez === leitor.vez && !silencio()) {
    await dizer('fim'); // no bolso, a pessoa não vê que acabou
  }
}

/**
 * Lê um texto que não é parte do resumo (a oração antes da visita, pela faixa; 03/12/2026). Pausar corta.
 * @param {string} texto
 * @return {!Promise<void>}
 */
export function lerAvulso(texto) {
  return lerSequencia([{titulo: '', texto}]);
}

/**
 * Lê uma lista que não é a do tocador (o Início fora do Modo Bolso lê só os grupos marcados; 03/12/2026). Pausar corta.
 * @param {!Array<{titulo: string, texto: string}>} lista
 * @param {boolean=} noSilencio Lê também da Chegada à Saída (a ajuda, fora do uso real; 14/12/2026).
 * @return {!Promise<void>}
 */
export async function lerSequencia(lista, noSilencio = false) {
  if ((silencio() && !noSilencio) || !lista.length) {
    return;
  }
  pausar();
  const vez = ++leitor.vez;
  ligarSessaoDeMidia();
  leitor.falando = true;
  avisarMudou();
  for (const p of lista) {
    await falarTexto((p.titulo ? p.titulo + '. ' : '') + p.texto);
    if (vez !== leitor.vez) {
      return; // outro comando assumiu
    }
    await esperar(600);
    if (vez !== leitor.vez) {
      return;
    }
  }
  leitor.falando = false;
  avisarMudou();
}

/** Para de ler (a parte atual fica marcada). */
export function pausar() {
  leitor.vez++;
  if (temVoz) {
    speechSynthesis.cancel();
  }
  if (leitor.falando) {
    leitor.falando = false;
    atualizar();
  }
}

/** Ouvir ou Pausar, no tocador. */
export function alternar() {
  if (leitor.falando) {
    pausar();
  } else {
    lerDesde(leitor.parte);
  }
}

/** @type {?HTMLAudioElement} O som mudo que mantém os botões do fone com o app. */
let somMudo = null;

/**
 * Quantos segundos tem o som mudo (15/12/2026). No Galaxy A03 com fone Philips, com 1 segundo nenhum toque chegava; com
 * 30, chegaram todos (testes/fone): o Chrome do Android só passa os botões do fone a um áudio de mais de 5 segundos. No
 * Moto E7, os toques chegam como teclas e não dependem disso. O som é criado no próprio celular (~1 MB na memória).
 */
const SEGUNDOS_MUDO = 30;

/** @return {string} URL de SEGUNDOS_MUDO segundos de silêncio (WAV). */
function urlSilencio() {
  const n = 16000 * SEGUNDOS_MUDO;
  const b = new DataView(new ArrayBuffer(44 + n * 2));
  const texto = (i, t) => [...t].forEach((c, j) => b.setUint8(i + j, c.charCodeAt(0)));
  texto(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); texto(8, 'WAVE'); texto(12, 'fmt ');
  b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 16000, true);
  b.setUint32(28, 32000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); texto(36, 'data');
  b.setUint32(40, n * 2, true);
  return URL.createObjectURL(new Blob([b.buffer], {type: 'audio/wav'}));
}

/** Liga o som mudo e os comandos do fone (num toque da pessoa: o navegador só deixa tocar assim). */
export function ligarSessaoDeMidia() {
  ligado = true;
  if (!('mediaSession' in navigator)) {
    return;
  }
  if (!somMudo) {
    somMudo = new Audio(urlSilencio());
    somMudo.loop = true;
    const umToque = () => contarToque('sistema');
    try {
      navigator.mediaSession.setActionHandler('play', umToque);
      navigator.mediaSession.setActionHandler('pause', umToque);
      navigator.mediaSession.setActionHandler('nexttrack', () => comandoPronto('proxima', 'sistema'));
      navigator.mediaSession.setActionHandler('previoustrack', () => comandoPronto('anterior', 'sistema'));
    } catch (erro) {
      // algum comando sem suporte
    }
  }
  if (somMudo.paused) {
    somMudo.play().catch(() => {});
  }
}

/** Desliga o som mudo (saiu da visita ou do Modo Bolso). */
export function desligarSessaoDeMidia() {
  ligado = false;
  clearTimeout(toques.relogio);
  toques.n = 0;
  pausar();
  if (somMudo && !somMudo.paused) {
    somMudo.pause();
  }
}

/** @return {string} HTML do tocador (data-leitor="anterior|alternar|proxima"). */
export function htmlTocador() {
  const p = leitor.partes[leitor.parte];
  if (!p) {
    return '';
  }
  return `
    <div class="tocador" id="tocadorResumo">
      <div class="tocador-texto${leitor.falando ? ' falando' : ''}" aria-live="polite">
        <p class="tocador-onde">${leitor.parte + 1} de ${leitor.partes.length} · ${esc(p.titulo)}${
  leitor.falando ? ' · 🔊 lendo' : ''}</p>
        <p>${esc(p.texto)}</p>
      </div>
      <div class="tocador-botoes">
        <button type="button" data-leitor="anterior" ${leitor.parte === 0 ? 'disabled' : ''}>⏮ Anterior</button>
        <button type="button" data-leitor="alternar" ${silencio() ? 'disabled' : ''}>${leitor.falando ? '⏸ Pausar' : '🔊 Ouvir'}</button>
        <button type="button" data-leitor="proxima" ${leitor.parte === leitor.partes.length - 1 ? 'disabled' : ''}>Próxima ⏭</button>
      </div>
      ${silencio() ? '<p class="detalhe-nota">Durante a visita, o celular fica em silêncio: leia na tela.</p>' : ''}
    </div>`;
}

/** Um toque num botão do tocador. @param {string} qual */
export function tocarBotao(qual) {
  if (silencio()) {
    // Na casa da família: Anterior e Próxima só mudam o texto na tela.
    if (qual !== 'alternar') {
      leitor.parte = Math.max(0, Math.min(leitor.parte + (qual === 'proxima' ? 1 : -1), leitor.partes.length - 1));
      atualizar();
    }
    return;
  }
  if (qual === 'anterior') {
    lerDesde(leitor.parte - 1);
  } else if (qual === 'proxima') {
    lerDesde(leitor.parte + 1);
  } else {
    alternar();
  }
}
