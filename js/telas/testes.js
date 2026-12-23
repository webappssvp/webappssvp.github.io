/**
 * @fileoverview Tela "Testes" (#testes; 23/12/2026, dev_local/pensar_ideia.md).
 *
 * - Só o acesso DEV (perfil.dev), e só no ssvpdev ou no computador de quem desenvolve: o item do menu ⋮ nem aparece
 *   no ssvptestes nem no GitHub.
 * - Cada teste tem "Eu faço" (o app mede você) e "O robô faz" (o app faz sozinho). Os dois usam o treino da Ajuda, e
 *   gravam nos dados de treino, que são apagados de madrugada. Fora do uso real.
 * - No fim, o relatório aparece aqui, com "Enviar relatório" (compartilhar do Android, para o WhatsApp).
 */

import {esc, pedirConexao} from './comum.js';
import {definirBarra} from '../componentes/barra_tela.js';
import {chamarComSessao, faseAtual} from '../componentes/barra_conexao.js';
import * as sync from '../core/sync.js';
import {vibrar} from '../core/preferencias.js';
import {RODADAS_DO_ROBO, TESTES, comecarTeste, enviarRelatorio, testeEmAndamento, ultimoRelatorio} from '../core/medir_teste.js';

/** @return {boolean} Este endereço pode ter a tela (ssvpdev, localhost ou a rede local). */
export function enderecoDeTeste() {
  const h = location.hostname;
  return h === 'ssvpdev.web.app' || h === 'localhost' || h === '127.0.0.1' || /^192\.168\.|^10\./.test(h);
}

/** @param {?Object} sessao @return {boolean} */
export function podeVer(sessao) {
  return enderecoDeTeste() && Boolean(sessao && sessao.perfil && sessao.perfil.dev);
}

const TEXTO_APAGAR = 'Apagar os cadastros dos testes';

/** "Apagar os cadastros dos testes": o primeiro toque pede confirmação; o segundo apaga. @param {!HTMLElement} area */
function ligarApagar(area) {
  const botao = area.querySelector('[data-apagar-testes]');
  const msg = area.querySelector('[data-apagar-msg]');
  if (!botao) {
    return;
  }
  let confirmando = 0;
  botao.addEventListener('click', async () => {
    vibrar();
    if (!confirmando) {
      botao.textContent = 'Toque de novo para apagar';
      confirmando = setTimeout(() => {
        confirmando = 0;
        botao.textContent = TEXTO_APAGAR;
      }, 5000);
      return;
    }
    clearTimeout(confirmando);
    confirmando = 0;
    botao.disabled = true;
    botao.textContent = 'Apagando…';
    msg.className = 'feedback-msg';
    msg.textContent = 'Pode levar até 1 minuto.';
    try {
      const r = await chamarComSessao('apagar_testes', {_esperaMs: 120000});
      msg.textContent = r.mensagem || 'Pronto.';
      sync.pedirListas(); // as listas do celular tiram o que saiu
    } catch (erro) {
      msg.className = 'feedback-msg erro';
      msg.textContent = erro.message || 'Não deu para apagar agora. Tente de novo.';
    } finally {
      botao.disabled = false;
      botao.textContent = TEXTO_APAGAR;
    }
  });
}

/**
 * @param {!HTMLElement} area
 * @param {?Object} sessao
 * @return {string} Texto para o modo Ouvir.
 */
export function renderizar(area, sessao) {
  if (!sessao) {
    return pedirConexao(area, 'Testes');
  }
  definirBarra({titulo: 'Testes'});
  if (!podeVer(sessao)) {
    area.innerHTML = `<div class="tela-pessoas tela-detalhe"><p class="tela-texto">Os testes são só do acesso DEV, no
      ssvpdev.</p></div>`;
    return 'Os testes são só do acesso DEV, no ssvpdev.';
  }
  const real = faseAtual() === 'real';
  const rel = ultimoRelatorio();
  area.innerHTML = `<div class="tela-pessoas tela-detalhe">
    <p class="tela-texto">Escolha o teste e quem faz. <strong>Eu faço:</strong> você faz a tarefa, e o app mede os
      toques e as esperas. <strong>O robô faz:</strong> o app faz sozinho, ${RODADAS_DO_ROBO} vezes seguidas, sem os cards da ajuda
      (uns 2 minutos), e mede o celular e a internet. No fim, envie o relatório pelo WhatsApp.</p>
    ${real ? '<p class="feedback-msg erro" role="alert">Esta conferência está em uso real: os testes gravam dados de ' +
      'treino e só rodam em conferência de teste.</p>' : ''}
    ${TESTES.map((t) => `<section class="md-card detalhe-secao">
      <h3 class="detalhe-titulo">${esc(t.titulo)}</h3>
      <div class="detalhe-acoes">
        <button type="button" class="btn-submit" data-teste="${t.id}" data-jeito="eu" ${real ? 'disabled' : ''}>
          Eu faço</button>
        <button type="button" class="btn-secundario" data-teste="${t.id}" data-jeito="robo" ${real ? 'disabled' : ''}>
          O robô faz</button>
      </div></section>`).join('')}
    ${rel ? `<section class="md-card detalhe-secao">
      <h3 class="detalhe-titulo">Último relatório</h3>
      <p class="detalhe-nota">${esc(rel.nome)}</p>
      <div class="detalhe-acoes">
        <button type="button" class="btn-submit" data-relatorio="enviar">Enviar relatório</button>
        <button type="button" class="btn-secundario" data-relatorio="ver">Ver</button>
      </div>
      <pre class="relatorio-teste" hidden style="white-space: pre-wrap; font-size: 0.75rem; overflow-x: auto">${esc(rel.texto)}</pre>
      <p class="feedback-msg" role="status" data-relatorio-msg></p>
    </section>` : ''}
    <section class="md-card detalhe-secao">
      <h3 class="detalhe-titulo">Cadastros dos testes</h3>
      <p class="detalhe-nota">Apaga agora as pessoas, as famílias e as visitas que os testes criaram nesta conferência,
        sem esperar os 3 dias. O treino que outras pessoas fazem pela Ajuda fica.</p>
      <div class="detalhe-acoes">
        <button type="button" class="btn-perigo" data-apagar-testes ${real ? 'disabled' : ''}>Apagar os cadastros dos
          testes</button>
      </div>
      <p class="feedback-msg" role="status" data-apagar-msg></p>
    </section>
  </div>`;
  ligarApagar(area);
  area.querySelectorAll('[data-teste]').forEach((b) => b.addEventListener('click', () => {
    if (testeEmAndamento()) {
      return;
    }
    vibrar();
    comecarTeste(b.dataset.teste, b.dataset.jeito, () => {
      location.hash = '#testes';
    });
  }));
  const enviar = area.querySelector('[data-relatorio="enviar"]');
  if (enviar) {
    enviar.addEventListener('click', async () => {
      vibrar();
      const msg = area.querySelector('[data-relatorio-msg]');
      const r = await enviarRelatorio(ultimoRelatorio());
      msg.textContent = r === 'baixado' ? 'O arquivo foi baixado.' : r === 'compartilhado' ? 'Enviado.' : '';
    });
    area.querySelector('[data-relatorio="ver"]').addEventListener('click', () => {
      const pre = area.querySelector('.relatorio-teste');
      pre.hidden = !pre.hidden;
    });
  }
  return 'Testes. Escolha o teste e quem faz: eu faço, ou o robô faz. No fim, envie o relatório.';
}
