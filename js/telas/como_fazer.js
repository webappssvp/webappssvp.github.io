/**
 * @fileoverview Como fazer… (#como-fazer, 11/12/2026; dev_local/ajuda_no_app.md, camada 2).
 *
 * As tarefas do dia a dia (tutoriais.js, TAREFAS), cada uma em partes (Cadastrar, Editar, Desativar…). Cada parte tem
 * os passos em frases curtas, o Ouvir e o "Fazer comigo", que abre o treino guiado (tutorial.js). Os treinos gravam de
 * verdade: só nas conferências de demonstração e de treino; na fase real ficam só os passos.
 * Dentro do app, sem internet (decisão de 10/12/2026).
 */

import {esc} from './comum.js';
import {definirBarra} from '../componentes/barra_tela.js';
import {TAREFAS, TREINOS} from '../componentes/tutoriais.js';
import {iniciarTreino, podePraticar} from '../componentes/tutorial.js';
import {vibrar} from '../core/preferencias.js';
import {lerEmVozAlta} from '../core/voz.js';

/** @param {!Object} tarefa @param {!Object} parte @return {string} O que o Ouvir lê de uma parte. */
const falaDaParte = (tarefa, parte) => tarefa.titulo + ': ' + parte.titulo + '. ' +
  parte.passos.map((p, i) => (i + 1) + '. ' + p).join(' ');

/**
 * @param {!HTMLElement} area
 * @return {string} Texto para o modo Ouvir.
 */
export function renderizar(area) {
  definirBarra({titulo: 'Como fazer…'});
  const pratica = podePraticar();
  area.innerHTML = `
    <div class="tela-como-fazer">
      <p class="tela-texto">Escolha o que quer fazer. Leia os passos, toque em Ouvir${pratica ? ', ou toque em ' +
        '<strong>Fazer comigo</strong>: o app mostra cada toque, na tela de verdade' : ''}.</p>
      ${pratica ? '' : '<p class="detalhe-nota">O "Fazer comigo" grava de verdade: fica nas conferências de ' +
        'demonstração e de treino.</p>'}
      ${TAREFAS.map((tf) => `
        <section class="md-card detalhe-secao cf-tarefa">
          <h2 class="detalhe-titulo"><span aria-hidden="true">${tf.icone}</span> ${esc(tf.titulo)}</h2>
          ${tf.partes.map((p, i) => `
            <div class="cf-parte">
              <h3 class="cf-parte-titulo">${esc(p.titulo)}</h3>
              <ol class="cf-parte-passos">${p.passos.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
              <div class="cf-parte-botoes">
                ${pratica && TREINOS[p.treino] ? `<button type="button" class="btn-submit" data-como="fazer"
                  data-treino="${esc(p.treino)}">Fazer comigo</button>` : ''}
                <button type="button" class="btn-secundario" data-como="ouvir" data-tarefa="${esc(tf.id)}"
                  data-parte="${i}">🔊 Ouvir</button>
              </div>
            </div>`).join('')}
        </section>`).join('')}
    </div>`;
  area.querySelector('.tela-como-fazer').addEventListener('click', (e) => {
    const b = e.target.closest('[data-como]');
    if (!b) {
      return;
    }
    vibrar();
    if (b.dataset.como === 'fazer') {
      iniciarTreino(b.dataset.treino);
    } else {
      const tf = TAREFAS.find((x) => x.id === b.dataset.tarefa);
      lerEmVozAlta(falaDaParte(tf, tf.partes[Number(b.dataset.parte)]));
    }
  });
  return 'Como fazer. ' + TAREFAS.map((tf) => tf.partes.map((p) => falaDaParte(tf, p)).join(' ')).join(' ');
}
