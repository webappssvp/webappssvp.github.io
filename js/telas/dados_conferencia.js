/**
 * @fileoverview Tela "Dados da conferência" (#dados-conferencia; 06/12/2026, fase de treino, dev_local/treino_no_cc.md).
 *
 * - Quem vê: o acesso de suporte (de todo o CC ou de um CP; perfil.dev) e o presidente da conferência (PCF).
 * - O suporte muda o nome, o dia e o horário de reunião, o local, o endereço e o complemento. O presidente muda o dia,
 *   o horário e o local (pedido de 06/12/2026); o nome aparece só para leitura (o servidor diz em pode_mudar o que
 *   cada um muda). A sigla, o CP e o status só
 *   aparecem: são decisão do conselho (Regra, art. 168) e ficam com o script do CC (DadosConferencia.gs).
 * - "Abrir no Google Maps" mostra o endereço escrito, para conferir: é de perto dele que sai o comércio de treino.
 * - Posição no mapa (06/12/2026, só o suporte muda): latitude e longitude num campo só, como o Google Maps copia
 *   ("-23.603363, -46.660358"); "Abrir a posição no mapa" mostra o ponto. "Buscar a posição pelo endereço" e "Buscar o
 *   endereço pela posição" usam o serviço de mapas do CC (rota localizar_reuniao) e só preenchem o campo. O status da conferência fica para outra
 *   versão (precisa de uma checagem antes).
 * - Precisa de internet (lê e grava direto no script do CC, sem a fila).
 * - Salvou (ou nada mudou): a mensagem aparece e o botão Salvar vira "Voltar", que leva à tela de onde veio (pedido de
 *   06/12/2026). Mexer de novo num campo traz o Salvar de volta.
 */

import {esc, pedirConexao, voltar} from './comum.js';
import {definirBarra} from '../componentes/barra_tela.js';
import {chamarComSessao} from '../componentes/barra_conexao.js';
import {vibrar} from '../core/preferencias.js';
import {siglaDoCargo} from '../core/cargos.js';
import {CARD_BAIXANDO, mostrarCarregando} from '../componentes/carregando.js';

/** Cargos que mudam o dia, o horário e o local da reunião (o mesmo de DadosConferencia.gs). */
const CARGOS_QUE_MUDAM_REUNIAO = ['PCF'];

/** Campos que mudam, na ordem da tela. */
const CAMPOS = [
  {campo: 'nome_conferencia', rotulo: 'Nome da conferência', max: 80},
  {campo: 'dia_reuniao', rotulo: 'Dia da reunião', tipo: 'dia'},
  {campo: 'horario_reuniao', rotulo: 'Horário da reunião', tipo: 'time'},
  {campo: 'local_reuniao', rotulo: 'Local da reunião', max: 120, dica: 'Ex.: Salão paroquial da Igreja São José'},
  {campo: 'endereco_reuniao', rotulo: 'Endereço da reunião', max: 160, dica: 'Rua e número, bairro'},
  {campo: 'complemento_endereco_reuniao', rotulo: 'Complemento', max: 80, dica: 'Ex.: entrada pelos fundos'},
  // Latitude e longitude num campo só, como o Google Maps copia (06/12/2026; só o suporte muda).
  {campo: 'posicao', rotulo: 'Posição no mapa (latitude, longitude)', tipo: 'posicao', dica: 'Ex.: -23.603363, -46.660358'},
];

/**
 * "-23.603363, -46.660358" (ou com vírgula decimal: "-23,603363, -46,660358") → as duas coordenadas.
 * @param {string} texto
 * @return {?{lat: string, lng: string}} null se não forem dois números dentro do mundo; {lat: '', lng: ''} se vazio.
 */
export function lerPosicao(texto) {
  const limpo = String(texto || '').trim();
  if (!limpo) {
    return {lat: '', lng: ''};
  }
  const numeros = limpo.match(/-?\d+(?:[.,]\d+)?/g) || [];
  const sobra = limpo.replace(/-?\d+(?:[.,]\d+)?/g, '').replace(/[\s,;]/g, '');
  if (numeros.length !== 2 || sobra) {
    return null;
  }
  const [lat, lng] = numeros.map((n) => n.replace(',', '.'));
  if (Math.abs(Number(lat)) > 90 || Math.abs(Number(lng)) > 180) {
    return null;
  }
  return {lat, lng};
}

/**
 * @param {?{lat: string, lng: string}} p
 * @return {string} Link do Google Maps no ponto ('' sem posição).
 */
function linkDaPosicao(p) {
  return p && p.lat ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(p.lat + ',' + p.lng) : '';
}

const estado = {carregado: null, salvando: false, origem: '', pronto: false, suporte: false};

// A tela de onde o suporte veio (o #hash anterior): Salvar volta para ela.
window.addEventListener('hashchange', (e) => {
  const anterior = new URL(e.oldURL).hash;
  if (location.hash.startsWith('#dados-conferencia') && !anterior.startsWith('#dados-conferencia')) {
    estado.origem = anterior;
  }
});

/** @param {?Object} sessao @return {boolean} */
export function podeVer(sessao) {
  const perfil = (sessao && sessao.perfil) || {};
  return Boolean(perfil.dev) || (perfil.cargos || []).some((c) => CARGOS_QUE_MUDAM_REUNIAO.includes(siglaDoCargo(c)));
}

/** @param {?Object} sessao @return {boolean} */
function eSuporte(sessao) {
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
    area.innerHTML = `<div class="tela-pessoas tela-detalhe"><p class="tela-texto">Só o presidente da conferência e o
      suporte do Conselho Particular mudam os dados da conferência.</p></div>`;
    return 'Só o presidente da conferência e o suporte do Conselho Particular mudam os dados da conferência.';
  }
  area.innerHTML = `<div class="tela-pessoas tela-detalhe"><p class="tela-texto" role="status">Buscando os dados${CARD_BAIXANDO}</p></div>`;
  estado.suporte = eSuporte(sessao);
  carregar(area);
  return estado.suporte ?
    'Dados da conferência. Confira o nome, o dia e o horário da reunião, o local e o endereço, e toque em ' +
      'Salvar. O endereço é de onde sai a busca do comércio de treino: confira em Abrir no Google Maps.' :
    'Dados da conferência. Confira o dia e o horário da reunião, o local e o endereço, e toque em Salvar.';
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
  // Servidor antigo (sem pode_mudar): só o suporte entrava aqui, e ele muda tudo, menos a posição (que é nova).
  const podeMudar = (r.pode_mudar || CAMPOS.map((c) => c.campo).filter((c) => c !== 'posicao'))
      .map((c) => (c === 'latitude_reuniao' ? 'posicao' : c));
  const posicao = d.latitude_reuniao && d.longitude_reuniao ? d.latitude_reuniao + ', ' + d.longitude_reuniao : '';
  const campo = (c) => {
    const valor = c.tipo === 'posicao' ? posicao : d[c.campo] || '';
    const id = 'dc_' + c.campo;
    if (!podeMudar.includes(c.campo)) {
      return `<label class="form-label" for="${id}">${esc(c.rotulo)}</label>
        <input id="${id}" class="form-input" type="text" value="${esc(valor)}" readonly aria-describedby="${id}_nota">
        <p class="detalhe-nota" id="${id}_nota">Quem muda ${c.tipo === 'posicao' ? 'a posição' : 'o nome'} é o suporte do
          Conselho Particular.</p>`;
    }
    if (c.tipo === 'posicao') {
      return `<label class="form-label" for="${id}">${esc(c.rotulo)}</label>
        <input id="${id}" class="form-input" data-posicao type="text" value="${esc(valor)}" placeholder="${esc(c.dica)}"
          maxlength="50" autocomplete="off" aria-describedby="${id}_nota">
        <p class="detalhe-nota" id="${id}_nota">No Google Maps, toque e segure no lugar da reunião: os números aparecem
          no alto. Copie e cole aqui.</p>`;
    }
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
  const mapaPosicao = linkDaPosicao(lerPosicao(posicao));
  // Busca pelo serviço de mapas do CC (06/12/2026): só para quem muda a posição (o suporte).
  const busca = podeMudar.includes('posicao');
  const botaoBusca = (id, texto) => (busca ? `<p class="detalhe-nota">
    <button type="button" class="btn-secundario" id="${id}">${texto}</button></p>` : '');
  area.innerHTML = `
    <div class="tela-pessoas tela-detalhe tela-dados-conferencia">
      <p class="tela-texto">${estado.suporte ? `Confira e corrija os dados da conferência. O endereço da reunião é de
        onde sai a busca do comércio de treino.` : 'Confira e corrija o dia, o horário e o local das reuniões.'}</p>
      <form class="detalhe-form" id="formDadosConferencia" novalidate autocomplete="off">
        <section class="md-card detalhe-secao">
          <h2 class="detalhe-titulo">Conferência e reunião</h2>
          ${CAMPOS.filter((c) => c.tipo !== 'posicao').map(campo).join('')}
          <p class="detalhe-nota" id="dcMapaLinha"${mapa ? '' : ' hidden'}>
            <a class="btn-secundario btn-link botao-mapa" id="dcMapa" href="${esc(mapa)}" target="_blank" rel="noopener"
              aria-label="Abrir o endereço da reunião no Google Maps">📍 Abrir no Google Maps</a></p>
          ${botaoBusca('dcBuscarPosicao', '🔎 Buscar a posição pelo endereço')}
          ${CAMPOS.filter((c) => c.tipo === 'posicao').map(campo).join('')}
          <p class="detalhe-nota" id="dcPosicaoLinha"${mapaPosicao ? '' : ' hidden'}>
            <a class="btn-secundario btn-link botao-mapa" id="dcPosicaoMapa" href="${esc(mapaPosicao)}" target="_blank"
              rel="noopener" aria-label="Abrir a posição da reunião no mapa">📌 Abrir a posição no mapa</a></p>
          ${botaoBusca('dcBuscarEndereco', '🔎 Buscar o endereço pela posição')}
          ${busca ? '<p class="feedback-msg" id="dcBuscaMsg" role="status"></p>' : ''}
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
    if (e.target.id === 'dc_posicao') {
      const link = linkDaPosicao(lerPosicao(e.target.value));
      area.querySelector('#dcPosicaoLinha').hidden = !link;
      area.querySelector('#dcPosicaoMapa').href = link || '#';
    }
    if (estado.pronto) {
      estado.pronto = false;
      area.querySelector('#btnSalvarDadosConferencia').textContent = 'Salvar';
    }
  };
  form.addEventListener('input', mexeu);
  form.addEventListener('change', mexeu);
  if (busca) {
    area.querySelector('#dcBuscarPosicao').addEventListener('click', (e) => localizar(area, form, 'endereco', e.currentTarget));
    area.querySelector('#dcBuscarEndereco').addEventListener('click', (e) => localizar(area, form, 'posicao', e.currentTarget));
  }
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
 * Pede ao CC a posição pelo endereço (de = 'endereco') ou o endereço pela posição (de = 'posicao') e preenche o campo.
 * Não salva: o suporte confere no mapa e toca em Salvar.
 * @param {!HTMLElement} area
 * @param {!HTMLFormElement} form
 * @param {string} de
 * @param {!HTMLButtonElement} botao
 */
async function localizar(area, form, de, botao) {
  const msg = area.querySelector('#dcBuscaMsg');
  const campoEndereco = form.querySelector('#dc_endereco_reuniao');
  const campoPosicao = form.querySelector('#dc_posicao');
  const pedido = {de};
  if (de === 'endereco') {
    pedido.endereco = campoEndereco.value.trim();
    if (pedido.endereco.length < 5) {
      mostrar(msg, 'Escreva o endereço da reunião antes de buscar a posição.', 'erro');
      campoEndereco.focus();
      return;
    }
  } else {
    const p = lerPosicao(campoPosicao.value);
    if (!p || !p.lat) {
      mostrar(msg, 'Escreva a posição no mapa antes de buscar o endereço.', 'erro');
      campoPosicao.focus();
      return;
    }
    pedido.latitude = p.lat;
    pedido.longitude = p.lng;
  }
  if (!navigator.onLine) {
    mostrar(msg, 'Sem internet agora. Tente de novo quando a internet voltar.', 'erro');
    return;
  }
  const texto = botao.textContent;
  botao.disabled = true;
  mostrarCarregando(botao, 'Buscando');
  try {
    const r = await chamarComSessao('localizar_reuniao', pedido);
    const alvo = de === 'endereco' ? campoPosicao : campoEndereco;
    alvo.value = de === 'endereco' ? r.latitude + ', ' + r.longitude : r.endereco;
    alvo.dispatchEvent(new Event('input', {bubbles: true}));
    mostrar(msg, de === 'endereco' ?
      'Posição encontrada. Confira em "Abrir a posição no mapa" e toque em Salvar.' :
      'Endereço encontrado. Confira e toque em Salvar.', 'sucesso');
  } catch (erro) {
    mostrar(msg, erro.message, 'erro');
  } finally {
    botao.disabled = false;
    botao.textContent = texto;
  }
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
  const campoPosicao = form.querySelector('[data-posicao]');
  if (campoPosicao) {
    const p = lerPosicao(campoPosicao.value);
    if (!p) {
      mostrar(msg, 'A posição no mapa precisa de dois números, a latitude e a longitude, como -23.603363, -46.660358.', 'erro');
      campoPosicao.focus();
      return;
    }
    const igual = (a, b) => (a === '' || b === '' ? a === b : Number(a) === Number(b));
    if (!igual(p.lat, String(antes.latitude_reuniao || '').replace(',', '.')) ||
        !igual(p.lng, String(antes.longitude_reuniao || '').replace(',', '.'))) {
      mudou.latitude_reuniao = p.lat;
      mudou.longitude_reuniao = p.lng;
    }
  }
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
  mostrarCarregando(botao, 'Salvando', 'enviar');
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
