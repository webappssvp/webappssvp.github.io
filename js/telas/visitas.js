/**
 * @fileoverview Visitas (#visitas): primeira versão, antes da agenda (etapa 2 de mvp/telas/06_visitas.md).
 *
 * As famílias atendidas em três grupos: as visitas em andamento (guardadas no celular), as visitadas nos últimos
 * 7 dias (antes das outras desde 30/11/2026; a mais recente primeiro) e as que precisam de visita (mais de 7 dias sem visita, ou nenhuma: Art. 26, visita
 * semanal). Cada uma abre a família ou vai direto para "Registrar visita" (#visita/<id>).
 */

import {esc, pedirConexao, trocarLista} from './comum.js';
import {atualizarOpcoes, definirBarra, barraOcupada} from '../componentes/barra_tela.js';
import {CARD_BAIXANDO} from '../componentes/carregando.js';
import {acaoSincronizar} from '../componentes/painel_sync.js';
import {chamarComSessao} from '../componentes/barra_conexao.js';
import * as db from '../core/db.js';
import * as sync from '../core/sync.js';
import {eventosFamilias, linhaDaAjudaDaFamilia, listaRecente, NOME_DA_SITUACAO, SITUACOES, atualizarLista} from
  './familia_dados.js';
import {chaveRascunho, excluirVisitaEmAndamento} from './visita.js';
import {avisar} from '../casca.js';
import {vibrar} from '../core/preferencias.js';
import {botaoDoItem, guardadosDaLista} from '../componentes/folha_item.js';
import {eventosDados} from './pessoa_dados.js';
import {guardarFiltros, lerFiltros} from '../core/filtros_guardados.js';

/** Opções → Mostrar (30/11/2026): os grupos da tela. */
const FILTROS = [{id: 'TODAS', texto: 'Todas'}, {id: 'andamento', texto: 'Em andamento'}, {id: 'visitadas', texto: 'Visitadas'},
  {id: 'precisam', texto: 'Precisam'}];

/** Busca e filtros, ao abrir e em "Limpar". */
// filtro: os grupos escolhidos em Mostrar (vazio: Todas; mais de um, 04/12/2026). A lista vazia nunca muda (frozen):
// cada escolha monta uma lista nova.
const SEM_FILTRO = {filtro: Object.freeze([]), busca: '', bairro: ''};

const estado = {
  ...SEM_FILTRO,
  fila: [],
  conferencia: '',
  familias: null,
  emAndamento: new Set(),
  carregando: false,
  erro: '',
  estados: {}, // id da família -> estado na fila (nuvem)
  guardados: {}, // id da família -> hora em que foi guardada no celular (banco de dados)
};

/** @type {?HTMLElement} */
let areaAtual = null;
let sessaoAtual = null;

eventosFamilias.addEventListener('saiu', (e) => {
  if (e.detail.conferencia === estado.conferencia) {
    Object.assign(estado, {conferencia: '', familias: null, erro: '', estados: {}, guardados: {}, carregando: false, fila: [],
      ...SEM_FILTRO});
  }
});

sync.eventos.addEventListener('mudou', () => {
  if (estado.conferencia) {
    lerGuardadas().then(desenhar);
  }
});
['guardados', 'mudou'].forEach((tipo) => eventosDados.addEventListener(tipo, () => {
  if (estado.conferencia) {
    lerGuardadas().then(desenhar);
  }
}));

/**
 * @param {!HTMLElement} area
 * @param {?Object} sessao
 * @return {function(): string}
 */
export function renderizar(area, sessao) {
  if (!sessao) {
    return pedirConexao(area, 'Visitas');
  }
  areaAtual = area;
  sessaoAtual = sessao;
  if (estado.conferencia !== sessao.id_conferencia) {
    Object.assign(estado, {conferencia: sessao.id_conferencia, familias: null, erro: '', ...SEM_FILTRO});
    lerFiltrosGuardados(sessao.id_conferencia);
  }
  definirBarra({titulo: 'Visitas', regra: 'visita_semanal', opcoes: opcoesDaBarra()});
  area.innerHTML = '<div class="tela-pessoas tela-visitas" id="telaVisitas"></div>';
  // Excluir a visita em andamento (29/11/2026): o rascunho e o áudio gravado saem do celular.
  area.querySelector('#telaVisitas').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-excluir-andamento]');
    if (!b) {
      return;
    }
    vibrar();
    const id = b.dataset.excluirAndamento;
    const f = (estado.familias || []).find((x) => x.id === id);
    if (!confirm('Excluir a visita em andamento' + (f ? ' à ' + f.nome : '') + '? O que foi preenchido e o áudio ' +
      'gravado saem do celular.')) {
      return;
    }
    await excluirVisitaEmAndamento(estado.conferencia, id);
    avisar('Visita em andamento excluída.');
    await lerGuardadas();
    desenhar();
  });
  desenhar();
  carregar();
  return textoParaOuvir;
}

/** A lista guardada, com a fila por cima (a visita salva no celular já conta). */
async function lerGuardadas() {
  const cf = estado.conferencia;
  const [guardadas, fila, guardados] = await Promise.all([db.listar(db.STORES.FAMILIAS, cf), sync.itens(),
    guardadosDaLista(cf, 'familia')]);
  const porId = Object.fromEntries(guardadas.map((f) => [f.id, f]));
  fila.filter((i) => i.conferencia === cf && i.efeito_familia).forEach((i) => {
    if (porId[i.efeito_familia.id]) {
      porId[i.efeito_familia.id] = {...porId[i.efeito_familia.id], ...i.efeito_familia};
    }
  });
  const ids = Object.keys(porId);
  const andamento = await Promise.all(ids.map((id) => db.lerConfig(chaveRascunho(cf, id))));
  if (estado.conferencia !== cf) {
    return;
  }
  estado.fila = fila;
  estado.emAndamento = new Set(ids.filter((id, i) => andamento[i]));
  estado.estados = sync.estadosPorPessoa(fila, cf);
  estado.guardados = guardados;
  estado.familias = guardadas.length || estado.familias ? Object.values(porId) : null;
}

/** @param {boolean=} completo Baixa tudo (Opções → sincronizar), não só o que mudou. */
async function carregar(completo = false) {
  const cf = estado.conferencia;
  await lerGuardadas();
  desenhar();
  if (!navigator.onLine || estado.carregando) {
    return;
  }
  // Buscada há pouco (ao abrir o app, ou outra visita a esta tela): usa a guardada (17/12/2026). Opções → atualizar busca.
  if (!completo && await listaRecente(cf)) {
    return;
  }
  estado.carregando = true;
  barraOcupada(true);
  try {
    await atualizarLista(cf, (acao, dados) => chamarComSessao(acao, dados), completo);
    estado.erro = '';
    await lerGuardadas();
  } catch (erro) {
    estado.erro = erro.message;
  } finally {
    estado.carregando = false;
    barraOcupada(false);
    desenhar();
  }
}

/** @param {string} data "AAAA-MM-DD" @return {number} Dias desde a data (Infinity sem data). */
function diasDesde(data) {
  if (!data) {
    return Infinity;
  }
  const [a, m, d] = data.split('-').map(Number);
  const hoje = new Date();
  return Math.floor((Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()) - Date.UTC(a, m - 1, d)) / 86400000);
}

/** @param {!Object} f @return {boolean} Atendida hoje (assistida, socorrida ou em sindicância). */
function atendida(f) {
  const s = SITUACOES.find((x) => x.sigla === f.situacao);
  return Boolean(s && s.ativa) && !f.encerrada;
}

/** @param {string} texto @return {string} Minúsculas e sem acento, para a busca. */
const simplificar = (texto) => String(texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** @return {!Object} Opções da barra da tela: buscar, mostrar (grupo e bairro) e sincronizar. */
function opcoesDaBarra() {
  const todos = separar((estado.familias || []).filter(atendida));
  const n = {andamento: todos.andamento.length, visitadas: todos.visitadas.length, precisam: todos.precisam.length};
  n.TODAS = n.andamento + n.visitadas + n.precisam;
  const mudar = (campo) => (valor) => {
    estado[campo] = valor;
    if (campo !== 'busca') { // só os filtros voltam aplicados na próxima vez (04/12/2026)
      guardarFiltros('visitas', estado.conferencia, {filtro: estado.filtro, bairro: estado.bairro});
    }
    desenhar();
  };
  const filtros = [{titulo: 'Mostrar', valor: estado.filtro, padrao: 'TODAS', multi: true, aoEscolher: mudar('filtro'),
    itens: FILTROS.map((f) => ({valor: f.id, texto: f.texto, n: n[f.id]}))}];
  const bairros = [...new Set((!estado.filtro.length ? Object.values(todos).flat() : estado.filtro.flatMap((x) => todos[x]))
      .map((f) => f.bairro).filter(Boolean).concat(estado.bairro || []))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  if (bairros.length > 1 || estado.bairro) {
    filtros.push({titulo: 'Bairro', tipo: 'select', valor: estado.bairro, padrao: '', aoEscolher: mudar('bairro'),
      itens: [{valor: '', texto: 'Todos os bairros'}].concat(bairros.map((b) => ({valor: b, texto: b})))});
  }
  return {
    busca: {valor: estado.busca, rotulo: 'Buscar família', aoMudar: mudar('busca')},
    filtros,
    acoes: [acaoSincronizar(estado.fila, estado.conferencia, () => carregar(true))],
    resultado: Object.values(grupos()).flat().length, // o "Ver a lista (n)" da gaveta
    aoLimpar: () => {
      Object.assign(estado, SEM_FILTRO);
      guardarFiltros('visitas', estado.conferencia, {filtro: [], bairro: ''});
      desenhar();
    },
  };
}

/** Os filtros da última vez (04/12/2026): só os grupos que existem. @param {string} cf */
async function lerFiltrosGuardados(cf) {
  const f = await lerFiltros('visitas', cf, {filtro: 'lista', bairro: 'texto'});
  if (estado.conferencia !== cf) {
    return;
  }
  if (f.filtro) {
    f.filtro = f.filtro.filter((x) => FILTROS.some((g) => g.id === x && g.id !== 'TODAS'));
  }
  Object.assign(estado, f);
  desenhar();
}

/** @return {{andamento: !Array, precisam: !Array, visitadas: !Array}} Os grupos, com a busca e os filtros. */
function grupos() {
  const busca = simplificar(estado.busca.trim());
  const g = separar((estado.familias || []).filter(atendida).filter((f) => (!estado.bairro || f.bairro === estado.bairro) &&
    (!busca || simplificar(f.nome).includes(busca))));
  if (!estado.filtro.length) {
    return g;
  }
  const so = {andamento: [], precisam: [], visitadas: []};
  estado.filtro.forEach((x) => {
    so[x] = g[x];
  });
  return so;
}

/** @param {!Array<!Object>} familias @return {{andamento: !Array, precisam: !Array, visitadas: !Array}} */
function separar(familias) {
  const lista = familias
      .sort((a, b) => diasDesde(b.ultima_visita) - diasDesde(a.ultima_visita) || a.nome.localeCompare(b.nome, 'pt-BR'));
  const andamento = lista.filter((f) => estado.emAndamento.has(f.id));
  const resto = lista.filter((f) => !estado.emAndamento.has(f.id));
  return {andamento, precisam: resto.filter((f) => diasDesde(f.ultima_visita) > 7),
    visitadas: resto.filter((f) => diasDesde(f.ultima_visita) <= 7)
        .sort((a, b) => diasDesde(a.ultima_visita) - diasDesde(b.ultima_visita) || a.nome.localeCompare(b.nome, 'pt-BR'))};
}

/** @param {!Object} f @return {{texto: string, nivel: string}} */
function ultimaVisita(f) {
  const dias = diasDesde(f.ultima_visita);
  if (dias === Infinity) {
    return {texto: 'Nenhuma visita registrada', nivel: 'atencao'};
  }
  const texto = dias <= 0 ? 'Última visita hoje' : dias === 1 ? 'Última visita ontem' : `Última visita há ${dias} dias`;
  return {texto, nivel: dias > 14 ? 'alerta' : dias > 7 ? 'atencao' : 'ok'};
}

/** @return {boolean} */
const registra = () => Boolean(sessaoAtual && sessaoAtual.perfil &&
  (sessaoAtual.perfil.permissoes || []).includes('VISITAS_REGISTRAR'));

/** @param {!Object} f @param {boolean} andamento @return {string} HTML */
function cartao(f, andamento) {
  const visita = ultimaVisita(f);
  const id = encodeURIComponent(f.id);
  return `
    <li class="visitas-item"><div class="cartao-com-icones">
      <div class="cartao-pessoa cartao-familia${linhaDaAjudaDaFamilia(f) ? ' com-linha-ajuda' : ''}">
        <span class="cartao-pessoa-texto">
          <a class="cartao-pessoa-nome cartao-link" href="#familias/${id}">${esc(f.nome)}</a>
          ${botaoDoItem({tipo: 'familia', id: f.id, nome: f.nome,
    estado: estado.estados[f.id] || sync.ESTADOS.CONFIRMADO, guardadoEm: estado.guardados[f.id] || ''})}
          <span class="cartao-pessoa-selos"><span class="selo-situacao selo-${esc(f.situacao.toLowerCase())}">${
  esc(NOME_DA_SITUACAO[f.situacao] || f.situacao)}</span></span>
          <span class="cartao-pessoa-papel">${esc(f.bairro || '')}</span>
          <span class="familia-visita visita-${visita.nivel}">${esc(visita.texto)}</span>
        </span>
        <span class="cartao-pessoa-seta" aria-hidden="true">›</span>
        ${linhaDaAjudaDaFamilia(f)}
      </div></div>
      ${registra() ? `<a class="${andamento ? 'btn-submit' : 'btn-secundario'} btn-link visitas-registrar"
        href="#visita/${id}">${andamento ? '▶ Continuar a visita' : 'Registrar visita'}</a>` : ''}
      ${registra() && andamento ? `<button type="button" class="btn-submit btn-excluir-visita" data-excluir-andamento="${
  esc(f.id)}">✕ Excluir a visita</button>` : ''}
    </li>`;
}

/** @param {string} titulo @param {!Array} lista @param {boolean} andamento @param {string=} nota @return {string} */
function secao(titulo, lista, andamento, nota = '') {
  if (!lista.length) {
    return '';
  }
  return `
    <section class="visitas-grupo">
      <h2 class="detalhe-titulo">${esc(titulo)} (${lista.length})</h2>
      ${nota}
      <ul class="lista-pessoas">${lista.map((f) => cartao(f, andamento)).join('')}</ul>
    </section>`;
}

function desenhar() {
  const tela = areaAtual && areaAtual.querySelector('#telaVisitas');
  if (!tela || location.hash.split('/')[0] !== '#visitas') {
    return;
  }
  atualizarOpcoes(opcoesDaBarra());
  if (!estado.familias) {
    trocarLista(tela, `<p class="pessoas-situacao${estado.erro ? ' com-erro' : ''}" role="status">${estado.erro ? esc(estado.erro) :
      estado.carregando || navigator.onLine ? 'Buscando as famílias da conferência' + CARD_BAIXANDO :
        'Sem internet, e a lista de famílias ainda não foi guardada no celular.'}</p>`);
    return;
  }
  const g = grupos();
  const total = g.andamento.length + g.precisam.length + g.visitadas.length;
  trocarLista(tela, `
    ${estado.erro ? `<p class="pessoas-situacao com-erro" role="status">${esc('Lista guardada no celular. ' + estado.erro)}</p>` : ''}
    ${total ? '' : `<p class="tela-texto">${estado.filtro.length || estado.busca.trim() || estado.bairro ?
    'Nenhuma família com esta busca ou filtro.' : 'Nenhuma família atendida nesta conferência.'}</p>`}
    ${secao('Visitas em andamento', g.andamento, true)}
    ${secao('Visitadas nos últimos 7 dias', g.visitadas, false)}
    ${secao('Precisam de visita', g.precisam, false,
      `<p class="detalhe-nota">Mais de 7 dias sem visita, ou nenhuma: em amarelo; mais de 14 dias, em vermelho.</p>`)}
    <p class="detalhe-nota">A agenda (minhas visitas, agendar e designar as duplas na reunião) chega na próxima etapa.</p>`);
}

/** @return {string} */
function textoParaOuvir() {
  if (!estado.familias) {
    return 'Visitas. Buscando as famílias.';
  }
  const g = grupos();
  const partes = ['Visitas.'];
  if (g.andamento.length) {
    partes.push('Em andamento: ' + g.andamento.map((f) => f.nome).join(', ') + '.');
  }
  if (g.visitadas.length) {
    partes.push('Visitadas nos últimos 7 dias: ' + g.visitadas.slice(0, 10).map((f) => f.nome).join(', ') + '.');
  }
  const filtrando = estado.filtro.length || estado.busca.trim() || estado.bairro;
  partes.push(filtrando && !g.precisam.length ? '' : g.precisam.length ? 'Precisam de visita: ' + g.precisam.slice(0, 10).map((f) => f.nome + ', ' +
    ultimaVisita(f).texto.toLowerCase()).join('; ') + '.' : 'Todas as famílias foram visitadas nos últimos 7 dias.');
  return partes.join(' ');
}
