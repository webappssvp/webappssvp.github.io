/**
 * @fileoverview Card de espera: nuvem branca sobre fundo vermelho, com a seta andando dentro dela,
 * colocado depois do texto das mensagens de espera, no lugar das reticências.
 * - Baixando ("Buscando os dados", atualizar a lista): a seta desce da nuvem para o celular.
 * - Enviando ("Salvando", "Cadastrando", entrar): a seta sobe do celular para a nuvem.
 * Substituiu a seta girando em 14/11/2026: em campo, sem internet boa, o vicentino vê para que lado
 * os dados estão indo. Com as animações desligadas, a seta para no meio da nuvem e o card fica.
 */

/** Nuvem cheia (Material Symbols "cloud"). */
const NUVEM = 'M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 ' +
  '2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96z';

/** Seta para baixo e para cima, centradas na nuvem (o CSS faz a seta andar). */
const SETA_DESCE = 'M11 8h2v5h3l-4 4-4-4h3z';
const SETA_SOBE = 'M11 16v-5H8l4-4 4 4h-3v5z';

/**
 * @param {string} seta Caminho da seta.
 * @return {string} SVG
 */
const svgNuvem = (seta) => '<svg viewBox="0 0 24 24" aria-hidden="true">' +
  `<path class="nuvem-corpo" d="${NUVEM}"/><path class="nuvem-seta" d="${seta}"/></svg>`;

/**
 * Nuvem com progresso (17/12/2026): a nuvem branca embaixo e, por cima, a mesma nuvem em laranja, que vai
 * aparecendo da esquerda para a direita (js/core/progresso.js dá o tempo esperado ao CSS).
 * @param {string} seta
 * @return {string} HTML
 */
const nuvemComProgresso = (seta) => '<span class="nuvem-progresso" data-nuvem-progresso>' +
  `<span class="nuvem-base">${svgNuvem(seta)}</span><span class="nuvem-cheia">${svgNuvem(seta)}</span></span>`;

/** SVG da nuvem com a seta descendo. */
export const SVG_BAIXANDO = svgNuvem(SETA_DESCE);

/** SVG da nuvem com a seta subindo. */
export const SVG_ENVIANDO = svgNuvem(SETA_SOBE);

/** Nuvem com progresso, seta descendo (também no botão "Atualizando" da lista). */
export const NUVEM_BAIXANDO = nuvemComProgresso(SETA_DESCE);

/** Nuvem com progresso, seta subindo. */
export const NUVEM_ENVIANDO = nuvemComProgresso(SETA_SOBE);

/** HTML do card "baixando", para juntar a um texto já escapado. */
export const CARD_BAIXANDO = `<span class="card-carregando baixando" aria-hidden="true">${NUVEM_BAIXANDO}</span>`;

/** HTML do card "enviando", para juntar a um texto já escapado. */
export const CARD_ENVIANDO = `<span class="card-carregando enviando" aria-hidden="true">${NUVEM_ENVIANDO}</span>`;

/**
 * Escreve o texto num elemento, seguido do card.
 * @param {!Element} elemento
 * @param {string} texto Texto puro (não é HTML).
 * @param {string=} sentido 'baixar' (padrão) ou 'enviar'.
 */
export function mostrarCarregando(elemento, texto, sentido = 'baixar') {
  elemento.textContent = texto;
  elemento.insertAdjacentHTML('beforeend', sentido === 'enviar' ? CARD_ENVIANDO : CARD_BAIXANDO);
}

/** Seta em círculo (Material Symbols "refresh"), a mesma do "Atualizando" da barra da tela. */
const SETA_RODANDO = 'M480-160q-134 0-227-93t-93-227q0-134 93-227t227-93q69 0 132 28.5T720-690v-110h80v280H520v-80h168' +
  'q-32-56-87.5-88T480-720q-100 0-170 70t-70 170q0 100 70 170t170 70q77 0 139-44t87-116h84q-28 106-114 173t-196 67Z';

/** O mesmo desenho, para quem monta o HTML. */
export const SVG_GIRANDO = '<svg class="seta-rodando" viewBox="0 -960 960 960" aria-hidden="true">' +
  `<path d="${SETA_RODANDO}"/></svg>`;

/**
 * Espera que não leva dados da pessoa para a nuvem (20/12/2026: "Enviar e-mail de confirmação"): o texto e a seta
 * rodando, no lugar da nuvem. Com as animações desligadas, a seta fica parada.
 * @param {!HTMLElement} elemento
 * @param {string} texto
 */
export function mostrarGirando(elemento, texto) {
  elemento.textContent = texto;
  elemento.insertAdjacentHTML('beforeend', SVG_GIRANDO);
}
