/**
 * @fileoverview Progresso dentro da nuvem (17/12/2026, dev_local/barra_de_progresso.md).
 *
 * O celular lembra quanto cada tipo de pedido à planilha demorou nas últimas vezes (localStorage) e usa a média como
 * estimativa. Enquanto um pedido está em curso, toda nuvem de espera na tela ([data-nuvem-progresso]) recebe o tempo
 * esperado e o quanto já passou; o CSS enche o miolo até 90% nesse tempo e depois segue bem devagar, sem chegar ao fim.
 * O JavaScript só dá a ordem uma vez por nuvem: quem desenha é o navegador (leve nos celulares simples).
 * Com "Reduzir animações", um relógio de 1 s move o miolo aos saltos.
 */

const CHAVE = 'ssvp_tempos_pedidos_v1';
/** Quantas medidas de cada pedido entram na média. */
const GUARDADAS = 5;
/** Sem medida ainda: um tempo comum de resposta do script (ms). */
const PADRAO_MS = 4000;
/** Medidas fora disso não entram (falha rápida ou espera longa, como a transcrição de um áudio). */
const MEDIDA_MIN_MS = 300;
const MEDIDA_MAX_MS = 60000;

/** @type {!Object<string, !Array<number>>} */
let tempos = {};
try {
  tempos = JSON.parse(localStorage.getItem(CHAVE) || '{}') || {};
} catch (e) {
  tempos = {};
}

/** @type {!Array<{chave: string, inicio: number, esperado: number}>} */
const emCurso = [];

/**
 * @param {string} chave Tipo do pedido (ação e, se houver, a aba).
 * @return {number} Tempo esperado em ms.
 */
export function tempoEsperado(chave) {
  const lista = tempos[chave];
  if (!Array.isArray(lista) || !lista.length) {
    return PADRAO_MS;
  }
  return Math.round(lista.reduce((a, b) => a + b, 0) / lista.length);
}

/**
 * Um pedido começou: as nuvens na tela passam a encher.
 * @param {string} chave
 * @return {!Object} O pedido, para terminou().
 */
export function comecou(chave) {
  const agora = performance.now();
  const pedido = {chave, inicio: agora, esperado: tempoEsperado(chave)};
  if (!emCurso.length) {
    janelaAtual = continuacao(agora, pedido.esperado) || {inicio: agora, fim: agora + pedido.esperado};
  } else if (agora + pedido.esperado > janelaAtual.fim) {
    janelaAtual = reancorar(janelaAtual, agora, agora + pedido.esperado);
  }
  emCurso.push(pedido);
  if (typeof document !== 'undefined') {
    aplicarEmTodas();
    vigiar();
  }
  return pedido;
}

/**
 * O pedido terminou: com resposta, a medida entra na média.
 * @param {!Object} pedido De comecou().
 * @param {boolean} respondeu
 */
export function terminou(pedido, respondeu) {
  const i = emCurso.indexOf(pedido);
  if (i >= 0) {
    emCurso.splice(i, 1);
  }
  if (!emCurso.length && janelaAtual) {
    ultimaJanela = {...janelaAtual, terminou: performance.now()};
    janelaAtual = null;
  }
  const ms = performance.now() - pedido.inicio;
  if (respondeu && ms >= MEDIDA_MIN_MS && ms <= MEDIDA_MAX_MS) {
    tempos[pedido.chave] = (tempos[pedido.chave] || []).concat(Math.round(ms)).slice(-GUARDADAS);
    try {
      localStorage.setItem(CHAVE, JSON.stringify(tempos));
    } catch (e) {
      // sem espaço: a estimativa só não melhora
    }
  }
}

/**
 * A espera em curso: vários pedidos juntos (abrir uma lista pede pessoas, aniversários...) vão do começo do primeiro
 * até o fim esperado do que deve terminar por último.
 * @type {?{inicio: number, fim: number}}
 */
let janelaAtual = null;

/** A espera que acabou por último, e quando acabou. @type {?{inicio: number, fim: number, terminou: number}} */
let ultimaJanela = null;

/** Um pedido que começa até este tempo depois do outro acabar continua a mesma espera. */
const EMENDA_MS = 2000;

/** Na emenda, a nuvem continua daqui no máximo (sobra espaço para o pedido seguinte encher). */
const EMENDA_MAX = 0.89;

/**
 * Um pedido logo depois do outro ("Atualizar a lista": a lista, depois os dados para usar sem internet; 17/12/2026):
 * a nuvem não volta ao zero. A espera nova começa num ponto de partida fictício, escolhido para a nuvem estar onde
 * parou e ir dali até 90% no tempo esperado do pedido novo.
 * @param {number} agora
 * @param {number} esperado
 * @return {?{inicio: number, fim: number}}
 */
function continuacao(agora, esperado) {
  // Só emenda se ainda há progresso à vista (o botão "Atualizando", a mensagem de espera): um pedido novo depois de
  // a tela ter voltado ao normal começa do zero.
  if (!ultimaJanela || agora - ultimaJanela.terminou > EMENDA_MS || typeof document === 'undefined' ||
      !document.querySelector('[data-nuvem-progresso][data-progresso]')) {
    return null;
  }
  return reancorar(ultimaJanela, agora, agora + esperado);
}

/**
 * A espera ficou mais longa (outro pedido começou): a nuvem segue de onde está, sem voltar, e chega a 90% no fim novo.
 * Para isso, a espera passa a ter um começo fictício, escolhido para a curva estar agora no mesmo ponto.
 * @param {{inicio: number, fim: number}} j A espera de até agora.
 * @param {number} agora
 * @param {number} fim O fim esperado novo.
 * @return {{inicio: number, fim: number}}
 */
function reancorar(j, agora, fim) {
  const f = Math.min(EMENDA_MAX, fracao(agora - j.inicio, Math.max(1, j.fim - j.inicio)));
  const x = 1 - Math.sqrt(1 - f / 0.9); // a parte do tempo em que a curva chega a f
  const total = Math.max(1, fim - agora) / (1 - x);
  return {inicio: agora - x * total, fim};
}

function aplicarEmTodas() {
  const j = janelaAtual;
  if (!j || !emCurso.length) {
    return;
  }
  document.querySelectorAll('[data-nuvem-progresso]').forEach((nuvem) => {
    // Os ícones de exemplo da explicação ("Como o app guarda") não são pedidos de verdade.
    if (nuvem.closest('.tela-como-funciona')) {
      return;
    }
    const inicio = Math.round(j.inicio);
    const dur = Math.max(1, Math.round(j.fim - j.inicio));
    if (nuvem.dataset.progresso === String(inicio) && nuvem.dataset.progressoDur === String(dur)) {
      return;
    }
    nuvem.style.setProperty('--progresso-dur', dur + 'ms');
    // Atraso negativo: a nuvem que aparece no meio do pedido já começa adiantada.
    nuvem.style.setProperty('--progresso-atraso', Math.round(inicio - performance.now()) + 'ms');
    nuvem.dataset.progresso = String(inicio);
    nuvem.dataset.progressoDur = String(dur);
  });
}

/**
 * A fração cheia depois de t ms, para o modo sem animações (a mesma curva do CSS, aproximada).
 * @param {number} t
 * @param {number} dur
 * @return {number} 0 a 0,97
 */
function fracao(t, dur) {
  if (t < dur) {
    const x = t / dur;
    return 0.9 * (1 - (1 - x) * (1 - x));
  }
  return 0.9 + 0.07 * Math.min(1, (t - dur) / (4 * dur));
}

let observador = null;
let relogio = null;

/** Enquanto há pedido em curso: nuvens novas entram no progresso; sem animações, o relógio de 1 s. */
function vigiar() {
  if (!observador && typeof MutationObserver !== 'undefined') {
    observador = new MutationObserver(() => {
      if (emCurso.length) {
        aplicarEmTodas();
      }
    });
    observador.observe(document.body, {childList: true, subtree: true});
  }
  if (!relogio) {
    relogio = setInterval(() => {
      if (!emCurso.length) {
        clearInterval(relogio);
        relogio = null;
        return;
      }
      if (!document.body.classList.contains('sem-animacoes')) {
        return;
      }
      const agora = performance.now();
      document.querySelectorAll('[data-nuvem-progresso][data-progresso]').forEach((nuvem) => {
        const cheia = nuvem.querySelector(':scope > .nuvem-cheia, :scope > .progresso-fundo');
        const f = fracao(agora - Number(nuvem.dataset.progresso), Number(nuvem.dataset.progressoDur) || PADRAO_MS);
        if (cheia) {
          cheia.style.clipPath = `inset(0 ${Math.round((1 - f) * 100)}% 0 0)`;
        }
      });
    }, 1000);
  }
}
