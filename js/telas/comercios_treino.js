/**
 * @fileoverview Tela "Comércios de treino" (#comercios-treino; 06/12/2026, fase de treino, etapa 2;
 * dev_local/treino_no_cc.md).
 *
 * - Só o acesso de suporte (perfil.dev), e só em conferência de teste (o servidor recusa nas outras).
 * - A lista vem do OpenStreetMap, pelo script do CC (Treino.gs): mercados, padarias e farmácias perto da posição da
 *   reunião, os mais perto primeiro. Cada um tem "Ver no Google Maps", para conferir se existe, e "Confirmar".
 * - Confirmar cria a família assistida de treino, com Gerente e 2 Atendentes. No máximo 6 por conferência.
 * - O OpenStreetMap pede atribuição: "© colaboradores do OpenStreetMap" fica no fim da lista.
 * - Precisa de internet (fala direto com o script do CC, sem a fila).
 */

import {esc, pedirConexao} from './comum.js';
import {definirBarra} from '../componentes/barra_tela.js';
import {chamarComSessao} from '../componentes/barra_conexao.js';
import {vibrar} from '../core/preferencias.js';
import {CARD_BAIXANDO, mostrarCarregando} from '../componentes/carregando.js';

/** Como cada tipo aparece. */
const TIPOS = {
  mercado: {icone: '🛒', nome: 'Mercado'},
  padaria: {icone: '🥖', nome: 'Padaria'},
  farmacia: {icone: '💊', nome: 'Farmácia'},
};

const estado = {lista: null, confirmando: false};

/** @param {?Object} sessao @return {boolean} */
export function podeVer(sessao) {
  return Boolean(sessao && sessao.perfil && sessao.perfil.dev);
}

/**
 * @param {number} metros
 * @return {string} "350 m" ou "1,2 km".
 */
export function distancia(metros) {
  return metros < 1000 ? Math.round(metros / 10) * 10 + ' m' : (metros / 1000).toFixed(1).replace('.', ',') + ' km';
}

/**
 * @param {!HTMLElement} area
 * @param {?Object} sessao
 * @return {string} Texto para o modo Ouvir.
 */
export function renderizar(area, sessao) {
  if (!sessao) {
    return pedirConexao(area, 'Comércios de treino');
  }
  definirBarra({titulo: 'Comércios de treino'});
  if (!podeVer(sessao)) {
    area.innerHTML = `<div class="tela-pessoas tela-detalhe"><p class="tela-texto">Só o suporte do Conselho Particular
      cuida dos comércios de treino.</p></div>`;
    return 'Só o suporte do Conselho Particular cuida dos comércios de treino.';
  }
  area.innerHTML = `<div class="tela-pessoas tela-detalhe"><p class="tela-texto" role="status">Buscando os comércios
    perto da reunião${CARD_BAIXANDO}</p></div>`;
  carregar(area);
  return 'Comércios de treino. Mercados, padarias e farmácias perto da reunião. Confira cada um no Google Maps e toque ' +
    'em Confirmar: ele vira uma família assistida de treino, com Gerente e 2 Atendentes. Até 6 por conferência.';
}

/** @param {!HTMLElement} area */
async function carregar(area) {
  if (!navigator.onLine) {
    area.innerHTML = `<div class="tela-pessoas tela-detalhe"><p class="tela-texto">Sem internet agora. Abra esta tela
      quando a internet voltar.</p></div>`;
    return;
  }
  try {
    estado.lista = await chamarComSessao('comercios_treino', {});
    desenhar(area);
  } catch (erro) {
    const semPosicao = erro.codigo === 'SEM_POSICAO';
    area.innerHTML = `<div class="tela-pessoas tela-detalhe">
      <p class="feedback-msg erro" role="alert">${esc(erro.message)}</p>
      ${semPosicao ? '<p class="detalhe-nota"><a class="btn-secundario btn-link" href="#dados-conferencia">🏛️ Abrir ' +
        '"Dados da conferência"</a></p>' : ''}</div>`;
  }
}

/**
 * @param {{osm: string, nome: string, tipo: string, lat: number, lng: number, distancia_m: number, rua: string,
 *     numero: string, bairro: string, confirmado: boolean}} c
 * @param {boolean} cheio Já chegou ao limite.
 * @return {string}
 */
function cartao(c, cheio) {
  const tipo = TIPOS[c.tipo] || {icone: '🏪', nome: 'Comércio'};
  const rua = [c.rua && (c.rua + (c.numero ? ', ' + c.numero : '')), c.bairro].filter(Boolean).join(' · ');
  const mapa = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(c.lat + ',' + c.lng);
  const acao = c.confirmado ?
    '<p class="feedback-msg sucesso">✓ Família de treino</p>' :
    `<button type="button" class="btn-submit" data-confirmar="${esc(c.osm)}"${cheio ? ' disabled' : ''}
      aria-label="Confirmar ${esc(c.nome)} como família de treino">Confirmar</button>`;
  return `<li class="md-card detalhe-secao comercio-treino${c.confirmado ? ' confirmado' : ''}" data-osm="${esc(c.osm)}">
    <h2 class="detalhe-titulo">${tipo.icone} ${esc(c.nome)}</h2>
    <p class="detalhe-nota">${esc(tipo.nome)} · ${esc(distancia(c.distancia_m))} da reunião${rua ? ' · ' + esc(rua) : ''}</p>
    <div class="comercio-treino-acoes">
      <a class="btn-secundario btn-link botao-mapa" href="${esc(mapa)}" target="_blank" rel="noopener"
        aria-label="Ver ${esc(c.nome)} no Google Maps">📍 Ver no Google Maps</a>
      ${acao}
    </div>
  </li>`;
}

/** @param {!HTMLElement} area */
function desenhar(area) {
  const r = estado.lista;
  const cheio = r.confirmados >= r.limite;
  const comercios = r.comercios || [];
  area.innerHTML = `
    <div class="tela-pessoas tela-detalhe tela-comercios-treino">
      <p class="tela-texto">Mercados, padarias e farmácias até ${esc(distancia(r.raio_m))} da reunião. Abra cada um no
        Google Maps para ver se existe, e toque em Confirmar. Ele vira uma família assistida de treino, com Gerente e
        2 Atendentes.</p>
      <p class="tela-texto" id="contadorTreino" role="status"><strong>${r.confirmados} de ${r.limite}</strong>
        comércios confirmados${cheio ? ': a conferência já tem todos os comércios de treino.' : '.'}</p>
      <p class="feedback-msg" id="msgComerciosTreino" role="status"></p>
      ${comercios.length ? `<ul class="lista-comercios-treino">${comercios.map((c) => cartao(c, cheio)).join('')}</ul>` :
        '<p class="tela-texto">O OpenStreetMap não tem mercado, padaria nem farmácia com nome perto da reunião.</p>'}
      <p class="detalhe-nota atribuicao-osm">Dados do mapa: © colaboradores do
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>.</p>
    </div>`;
  area.querySelectorAll('[data-confirmar]').forEach((botao) => {
    botao.addEventListener('click', () => confirmar(area, botao));
  });
}

/**
 * @param {!HTMLElement} area
 * @param {!HTMLButtonElement} botao
 */
async function confirmar(area, botao) {
  if (estado.confirmando) {
    return;
  }
  const msg = area.querySelector('#msgComerciosTreino');
  if (!navigator.onLine) {
    msg.textContent = 'Sem internet agora. Tente de novo quando a internet voltar.';
    msg.className = 'feedback-msg erro';
    return;
  }
  vibrar();
  estado.confirmando = true;
  botao.disabled = true;
  mostrarCarregando(botao, 'Confirmando', 'enviar');
  const osm = botao.dataset.confirmar;
  try {
    const r = await chamarComSessao('confirmar_comercio_treino', {osm});
    const c = estado.lista.comercios.find((x) => x.osm === osm);
    if (c) {
      c.confirmado = true;
    }
    estado.lista.confirmados = r.confirmados;
    desenhar(area);
    const nova = area.querySelector('#msgComerciosTreino');
    nova.textContent = r.mensagem || 'Comércio confirmado.';
    nova.className = 'feedback-msg sucesso';
  } catch (erro) {
    botao.disabled = false;
    botao.textContent = 'Confirmar';
    if (erro.codigo === 'JA_CONFIRMADO' || erro.codigo === 'LIMITE_TREINO' || erro.codigo === 'COMERCIO_FORA_DA_LISTA') {
      await carregar(area); // a lista mudou no servidor (outro suporte, ou o tempo da lista acabou)
    }
    const aviso = area.querySelector('#msgComerciosTreino') || msg;
    aviso.textContent = erro.message;
    aviso.className = 'feedback-msg erro';
  } finally {
    estado.confirmando = false;
  }
}
