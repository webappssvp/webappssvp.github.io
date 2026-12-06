/**
 * @fileoverview Tela "Dados da conferência" (#dados-conferencia; 06/12/2026, fase de treino, dev_local/treino_no_cc.md).
 *
 * - Só o acesso de suporte (de todo o CC ou de um CP; perfil.dev). Por enquanto, nem o presidente.
 * - Muda: o nome, o dia e o horário de reunião, o local, o endereço e o complemento. A sigla, o CP e o status só
 *   aparecem: são decisão do conselho (Regra, art. 168) e ficam com o script do CC (DadosConferencia.gs).
 * - "Abrir no Google Maps" mostra o endereço escrito, para conferir: é de perto dele que sai o comércio de treino.
 * - Precisa de internet (lê e grava direto no script do CC, sem a fila).
 * - Salvou (ou nada mudou): a mensagem aparece e o botão Salvar vira "Voltar", que leva à tela de onde veio (pedido de
 *   06/12/2026). Mexer de novo num campo traz o Salvar de volta.
 */

import {esc, pedirConexao, voltar} from './comum.js';
import {definirBarra} from '../componentes/barra_tela.js';
import {chamarComSessao} from '../componentes/barra_conexao.js';
import {vibrar} from '../core/preferencias.js';

/** Campos que mudam, na ordem da tela. */
const CAMPOS = [
  {campo: 'nome_conferencia', rotulo: 'Nome da conferência', max: 80},
  {campo: 'dia_reuniao', rotulo: 'Dia da reunião', tipo: 'dia'},
  {campo: 'horario_reuniao', rotulo: 'Horário da reunião', tipo: 'time'},
  {campo: 'local_reuniao', rotulo: 'Local da reunião', max: 120, dica: 'Ex.: Salão paroquial da Igreja São José'},
  {campo: 'endereco_reuniao', rotulo: 'Endereço da reunião', max: 160, dica: 'Rua e número, bairro'},
  {campo: 'complemento_endereco_reuniao', rotulo: 'Complemento', max: 80, dica: 'Ex.: entrada pelos fundos'},
];

const estado = {carregado: null, salvando: false, origem: '', pronto: false};

// A tela de onde o suporte veio (o #hash anterior): Salvar volta para ela.
window.addEventListener('hashchange', (e) => {
  const anterior = new URL(e.oldURL).hash;
  if (location.hash.startsWith('#dados-conferencia') && !anterior.startsWith('#dados-conferencia')) {
    estado.origem = anterior;
  }
});

/** @param {?Object} sessao @return {boolean} */
export function podeVer(sessao) {
  return Boolean(sessao && sessao.perfil && sessao.perfil.dev);
}

/**
 * @param {string} endereco
 * @param {string} local
 * @return {string} Link de busca do Google Maps ('' sem endereço).
 */
function linkDoMapa(endereco, local) {
  const texto = [endereco, local].map((t) => String(t || '').trim()).filter(Boolean).join(', ');
  return endereco.trim() ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(texto) : '';
}

/**
 * @param {!HTMLElement} area
 * @param {?Object} sessao
 * @return {string} Texto para o modo Ouvir.
 */
export function renderizar(area, sessao) {
  if (!sessao) {
    return pedirConexao(area, 'Dados da conferência');
  }
  definirBarra({titulo: 'Dados da conferência'});
  if (!podeVer(sessao)) {
    area.innerHTML = `<div class="tela-pessoas tela-detalhe"><p class="tela-texto">Só o suporte do Conselho
      Particular muda os dados da conferência.</p></div>`;
    return 'Só o suporte do Conselho Particular muda os dados da conferência.';
  }
  area.innerHTML = `<div class="tela-pessoas tela-detalhe"><p class="tela-texto" role="status">Carregando…</p></div>`;
  carregar(area);
  return 'Dados da conferência. Confira o nome, o dia e o horário da reunião, o local e o endereço, e toque em ' +
    'Salvar. O endereço é de onde sai a busca do comércio de treino: confira em Abrir no Google Maps.';
}

/** @param {!HTMLElement} area */
async function carregar(area) {
  if (!navigator.onLine) {
    area.innerHTML = `<div class="tela-pessoas tela-detalhe"><p class="tela-texto">Sem internet agora. Os dados da
      conferência ficam no Conselho Central: abra esta tela quando a internet voltar.</p></div>`;
    return;
  }
  try {
    const r = await chamarComSessao('dados_conferencia', {});
    estado.carregado = r;
    desenhar(area, r);
  } catch (erro) {
    area.innerHTML = `<div class="tela-pessoas tela-detalhe"><p class="feedback-msg erro" role="alert">${esc(erro.message)}</p></div>`;
  }
}

/**
 * @param {!HTMLElement} area
 * @param {{dados: !Object, dias: !Array<string>, fixos: !Object}} r
 */
function desenhar(area, r) {
  const d = r.dados || {};
  const f = r.fixos || {};
  const campo = (c) => {
    const valor = d[c.campo] || '';
    const id = 'dc_' + c.campo;
    if (c.tipo === 'dia') {
      return `<label class="form-label" for="${id}">${esc(c.rotulo)}</label>
        <select id="${id}" class="form-input" data-campo="${c.campo}">
          <option value="">(sem dia definido)</option>
          ${(r.dias || []).map((dia) => `<option${dia === valor ? ' selected' : ''}>${esc(dia)}</option>`).join('')}
        </select>`;
    }
    return `<label class="form-label" for="${id}">${esc(c.rotulo)}</label>
      <input id="${id}" class="form-input" data-campo="${c.campo}" type="${c.tipo === 'time' ? 'time' : 'text'}"
        value="${esc(valor)}"${c.max ? ` maxlength="${c.max}"` : ''}${c.dica ? ` placeholder="${esc(c.dica)}"` : ''}
        autocomplete="off">`;
  };
  const mapa = linkDoMapa(d.endereco_reuniao || '', d.local_reuniao || '');
  area.innerHTML = `
    <div class="tela-pessoas tela-detalhe tela-dados-conferencia">
      <p class="tela-texto">Confira e corrija os dados da conferência. O endereço da reunião é de onde sai a busca do
        comércio de treino.</p>
      <form class="detalhe-form" id="formDadosConferencia" novalidate autocomplete="off">
        <section class="md-card detalhe-secao">
          <h2 class="detalhe-titulo">Conferência e reunião</h2>
          ${CAMPOS.map(campo).join('')}
          <p class="detalhe-nota" id="dcMapaLinha"${mapa ? '' : ' hidden'}>
            <a class="btn-secundario btn-link botao-mapa" id="dcMapa" href="${esc(mapa)}" target="_blank" rel="noopener"
              aria-label="Abrir o endereço da reunião no Google Maps">📍 Abrir no Google Maps</a></p>
        </section>
        <section class="md-card detalhe-secao">
          <h2 class="detalhe-titulo">Decididos pelo conselho</h2>
          <p class="detalhe-nota">Estes dados não mudam aqui: quem decide é o conselho (Regra, art. 168).</p>
          <dl class="dados-fixos">
            <dt>Sigla</dt><dd>${esc(f.sigla || '—')}</dd>
            <dt>Conselho Particular</dt><dd>${esc(f.conselho_particular || '—')}</dd>
            <dt>Situação</dt><dd>${esc(f.status === 'teste' ? 'Teste (treino)' : f.status || '—')}</dd>
          </dl>
        </section>
        <p class="feedback-msg" id="msgDadosConferencia" role="status"></p>
        <div class="detalhe-acoes">
          <button type="submit" class="btn-submit" id="btnSalvarDadosConferencia">Salvar</button>
        </div>
      </form>
    </div>`;
  const form = area.querySelector('#formDadosConferencia');
  const atualizarMapa = () => {
    const link = linkDoMapa(form.querySelector('#dc_endereco_reuniao').value, form.querySelector('#dc_local_reuniao').value);
    area.querySelector('#dcMapaLinha').hidden = !link;
    area.querySelector('#dcMapa').href = link || '#';
  };
  const mexeu = (e) => {
    if (e.target.id === 'dc_endereco_reuniao' || e.target.id === 'dc_local_reuniao') {
      atualizarMapa();
    }
    if (estado.pronto) {
      estado.pronto = false;
      area.querySelector('#btnSalvarDadosConferencia').textContent = 'Salvar';
    }
  };
  form.addEventListener('input', mexeu);
  form.addEventListener('change', mexeu);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (estado.pronto) {
      voltar(estado.origem || '#pessoas');
      return;
    }
    salvar(area, form);
  });
  estado.pronto = false;
}

/**
 * @param {!HTMLElement} msg
 * @param {string} texto
 * @param {string} tipo
 */
function mostrar(msg, texto, tipo) {
  msg.textContent = texto;
  msg.className = 'feedback-msg ' + tipo;
}

/**
 * Manda só o que mudou.
 * @param {!HTMLElement} area
 * @param {!HTMLFormElement} form
 */
async function salvar(area, form) {
  const msg = area.querySelector('#msgDadosConferencia');
  const botao = area.querySelector('#btnSalvarDadosConferencia');
  if (estado.salvando) {
    return;
  }
  const antes = (estado.carregado && estado.carregado.dados) || {};
  const mudou = {};
  form.querySelectorAll('[data-campo]').forEach((el) => {
    const valor = el.value.replace(/\s+/g, ' ').trim();
    if (valor !== String(antes[el.dataset.campo] || '')) {
      mudou[el.dataset.campo] = valor;
    }
  });
  if (!Object.keys(mudou).length) {
    pronto(area, 'Nada mudou.');
    return;
  }
  if ('nome_conferencia' in mudou && mudou.nome_conferencia.length < 3) {
    mostrar(msg, 'Escreva o nome da conferência.', 'erro');
    form.querySelector('#dc_nome_conferencia').focus();
    return;
  }
  if (!navigator.onLine) {
    mostrar(msg, 'Sem internet agora. O que você escreveu fica aqui: toque em Salvar quando a internet voltar.', 'erro');
    return;
  }
  vibrar();
  estado.salvando = true;
  botao.disabled = true;
  botao.textContent = 'Salvando…';
  try {
    const r = await chamarComSessao('salvar_dados_conferencia', {dados: mudou});
    estado.carregado = r;
    const nome = r.dados && r.dados.nome_conferencia;
    if (nome && mudou.nome_conferencia !== undefined) {
      const rotulo = document.getElementById('lblConfName');
      if (rotulo) {
        rotulo.textContent = nome;
      }
    }
    desenhar(area, r);
    pronto(area, r.mensagem || 'Dados da conferência salvos.');
  } catch (erro) {
    mostrar(msg, erro.message + ' O que você escreveu continua aqui.', 'erro');
    botao.disabled = false;
    botao.textContent = 'Salvar';
  } finally {
    estado.salvando = false;
  }
}

/**
 * A mensagem fica na tela e o botão vira "Voltar".
 * @param {!HTMLElement} area
 * @param {string} texto
 */
function pronto(area, texto) {
  mostrar(area.querySelector('#msgDadosConferencia'), texto, 'sucesso');
  const botao = area.querySelector('#btnSalvarDadosConferencia');
  botao.disabled = false;
  botao.textContent = 'Voltar';
  estado.pronto = true;
}
