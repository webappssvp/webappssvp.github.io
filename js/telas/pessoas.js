/**
 * @fileoverview Tela Pessoas (#pessoas), a inicial. Decisões: mvp/telas/02_pessoas.md
 *
 * Lista as pessoas ativas da conferência com busca e filtro por papel. A lista vem do script do CC
 * (listar pessoas, pessoas_papeis e pessoas_cargos) e fica guardada no celular (store "pessoas", um registro por
 * pessoa) para abrir sem internet. Só nomes de exibição, papéis e cargos: nada cifrado é pedido aqui.
 * O que está na fila de sincronização (js/core/sync.js) aparece por cima, com o ícone de estado em cada cartão.
 * Para a diretoria (presidente, vice, secretário; 20/11/2026), o semáforo de acesso ao app em cada pessoa que entra no
 * app: verde, usando agora; amarelo, já entrou (com o último acesso); vermelho, ainda não entrou (Acessos.gs).
 * Dos atendidos, a lista mostra só o responsável (titular) de cada família; os outros moradores ficam na tela Famílias
 * e a busca ainda os encontra, para quem pode ver os contatos (21/11/2026).
 * Desativadas (21/12/2026): em Opções > Situação, o presidente e o vice veem quem foi desativado, com o motivo, e
 * reativam. Essa lista vem do servidor na hora (Reativacao.gs) e não fica guardada no celular.
 */

import {campoSenha, esc, pedirConexao, trocarLista} from './comum.js';
import {NOMES_DOS_CARGOS, ORDEM_DOS_CARGOS, siglaDoCargo} from '../core/cargos.js';
import {CARD_BAIXANDO, SVG_GIRANDO} from '../componentes/carregando.js';
import {avisar} from '../casca.js';
import {atualizarOpcoes, barraOcupada, definirBarra} from '../componentes/barra_tela.js';
import {chamarComSessao, conferirSenha} from '../componentes/barra_conexao.js';
import * as cofre from '../core/cofre.js';
import {atualizarGuardados, chaveBaixados, estaBaixando, eventosDados} from './pessoa_dados.js';
import {atualizarLista, eventosFamilias, ligacoesDasPessoas, moradoresComFila} from './familia_dados.js';
import {textoDoEstado} from '../componentes/icone_sync.js';
import {botaoDoItem, guardadosDaLista} from '../componentes/folha_item.js';
import {acaoSincronizar} from '../componentes/painel_sync.js';
import * as db from '../core/db.js';
import {pedirJunto} from '../core/listar_varias.js';
import * as aniversarios from '../core/aniversarios.js';
import {vibrar} from '../core/preferencias.js';
import * as sync from '../core/sync.js';
import {renderizarDetalhe} from './pessoa_detalhe.js';
import {papeisQuePodeCadastrar, renderizarNova} from './pessoa_nova.js';
import {guardarFiltros, lerFiltros} from '../core/filtros_guardados.js';
import {familiaSaiDaAjuda, htmlDaLinhaDaAjuda} from '../core/pessoa_treino.js';

/** Papéis na ordem dos filtros. */
const PAPEIS = [
  {sigla: 'VIC', nome: 'Vicentino', plural: 'Vicentinos'},
  {sigla: 'ASP', nome: 'Aspirante', plural: 'Aspirantes'},
  {sigla: 'AST', nome: 'Assistido', plural: 'Assistidos'},
  {sigla: 'SOC', nome: 'Socorrido', plural: 'Socorridos'},
  {sigla: 'VIS', nome: 'Visitante', plural: 'Visitantes'},
  {sigla: 'BEN', nome: 'Benfeitor', plural: 'Benfeitores'},
];
const NOME_DO_PAPEL = Object.fromEntries(PAPEIS.map((p) => [p.sigla, p.nome]));

/** Cargos da diretoria, na ordem em que aparecem no topo da lista (js/core/cargos.js). */
const CARGOS = NOMES_DOS_CARGOS;
const ORDEM_CARGO = ORDEM_DOS_CARGOS;

/** Papéis de quem é atendido: destes, a lista mostra só o responsável pela família. */
const ATENDIDOS = ['AST', 'SOC'];
/** Papéis que entram no app (os que têm semáforo de acesso). */
const PAPEIS_COM_LOGIN = ['VIC', 'ASP', 'VIS', 'BEN'];
/** Quem vê o semáforo de acesso. */
const CARGOS_QUE_VEEM_ACESSOS = ['PCF', 'VCF', 'SCF'];
/** Quem vê as pessoas desativadas e reativa (Reativacao.gs). */
const CARGOS_QUE_REATIVAM = ['PCF', 'VCF'];
/** Os acessos são pedidos de novo, no máximo, a cada tanto (ao voltar para a tela). */
const ACESSOS_DE_NOVO_MS = 60 * 1000;
const ACESSO = {
  verde: {texto: 'Usando o app', plural: 'Usando agora'},
  amarelo: {texto: 'Já entrou no app', plural: 'Já entraram'},
  vermelho: {texto: 'Ainda não entrou no app', plural: 'Não entraram'},
};

/** Estado da tela (continua igual ao voltar para ela). */
const estado = {
  conferencia: '',
  lista: null, // {pessoas: [...], atualizado_em: ISO}, como veio do servidor
  fila: [], // sync.itens()
  carregando: false,
  silencioso: false, // a busca em curso é a conferência depois de um envio: não aparece
  deNovo: false, // um envio foi confirmado durante a busca: busca de novo no fim
  erro: '',
  filtro: [], // papéis escolhidos em Mostrar (vazio: todos; mais de um, 04/12/2026)
  busca: '',
  guardados: {}, // id -> hora em que os detalhes foram guardados no celular (ícone de banco de dados)
  veAcessos: false, // diretoria: semáforo de acesso ao app
  acessos: null, // {ID_PESSOA: {entrou, ultimo, agora}} do servidor (acessos_da_conferencia)
  acessosEm: 0,
  filtroAcesso: [], // verde, amarelo e/ou vermelho (vazio: todos)
  familias: null, // lista guardada (familia_dados.js), para saber quem é responsável e quem é morador
  veMoradores: false, // CONTATOS_VER: a busca acha os moradores e diz em que família moram
  podeReativar: false, // presidente, vice e suporte: Opções > Situação
  situacao: 'ATIVAS', // ou DESATIVADAS; não fica guardada: ao abrir o app, a lista é sempre a das ativas
  desativadas: null, // [{id, nome, papeis, motivo, desativada_em, por, ficticio}] do servidor
  erroDesativadas: '',
  reativando: '', // id da pessoa que está sendo reativada
  aniversarios: {}, // id -> aniversário de hoje até 6 dias depois (js/core/aniversarios.js): a vela no cartão
};

/** Relê os aniversários guardados e redesenha (a vela 🕯️ no cartão; 28/11/2026). */
async function lerAniversarios() {
  const cf = estado.conferencia;
  if (!cf) {
    return;
  }
  const lista = await aniversarios.daSemana(cf);
  if (cf === estado.conferencia) {
    estado.aniversarios = lista;
    desenharLista();
  }
}

aniversarios.eventos.addEventListener('mudou', (e) => {
  if (e.detail.conferencia === estado.conferencia) {
    lerAniversarios();
  }
});

/** @type {?HTMLElement} */
let areaAtual = null;

/** @param {string} id @return {string} Chave (store config) da hora em que a lista foi baixada. */
const chaveAtualizada = (id) => 'pessoas_atualizada:' + id;
/** @param {string} id @return {string} Marca: este celular já trocou a lista completa pelo resumo (visitante, benfeitor). */
const chaveResumoMoradores = (id) => 'resumo_moradores_v1:' + id;
/** @param {string} id @return {string} Pacote antigo (store config, antes da store "pessoas"). */
const chaveAntiga = (id) => 'pessoas_lista:' + id;

/** @return {!Object} Em que família cada pessoa mora (com o que está na fila). */
function ligacoes() {
  return estado.familias ?
    ligacoesDasPessoas(moradoresComFila(estado.familias, estado.fila, estado.conferencia)) : {};
}

/**
 * Sai da lista quem só é atendido e mora numa família que tem outro titular.
 * @param {!Object} p
 * @param {!Object} ligadas ligacoes()
 * @return {boolean}
 */
function ehMorador(p, ligadas) {
  const l = ligadas[p.id];
  return Boolean(l && !l.titular && l.temTitular && p.papeis.length && p.papeis.every((s) => ATENDIDOS.includes(s)));
}

/** As pessoas com o que está na fila por cima (cadastros, nomes, papéis, desativações). @return {!Array<!Object>} */
function pessoasComFila() {
  return estado.lista ? sync.aplicarFila(estado.lista.pessoas, estado.fila, estado.conferencia) : [];
}

/** Relê o que está guardado no celular e redesenha os ícones. */
async function lerGuardados() {
  const cf = estado.conferencia;
  if (!cf) {
    return;
  }
  const guardados = await guardadosDaLista(cf, 'pessoa');
  if (cf === estado.conferencia) {
    estado.guardados = guardados;
    desenharLista();
  }
}

// Começou ou terminou de guardar os dados para usar sem internet.
eventosDados.addEventListener('mudou', () => {
  desenharOffline();
  desenharLista(); // a mensagem única: buscando, depois guardando
  lerGuardados();
});
eventosDados.addEventListener('guardados', () => lerGuardados());
eventosFamilias.addEventListener('mudou', async (e) => {
  if (e.detail.conferencia === estado.conferencia) {
    estado.familias = await db.listar(db.STORES.FAMILIAS, estado.conferencia);
    desenharLista();
  }
});

// A sessão acabou: nada desta conferência fica na memória da tela.
eventosFamilias.addEventListener('saiu', (e) => {
  if (e.detail.conferencia === estado.conferencia) {
    Object.assign(estado, {conferencia: '', lista: null, erro: '', filtro: [], busca: '', guardados: {},
      acessos: null, acessosEm: 0, filtroAcesso: [], familias: null, carregando: false, deNovo: false,
      situacao: 'ATIVAS', desativadas: null, erroDesativadas: '', reativando: ''});
  }
});

// A fila mudou: redesenha os ícones. Um envio foi aceito: relê a lista guardada e busca a do servidor.
sync.eventos.addEventListener('mudou', async () => {
  estado.fila = await sync.itens();
  desenharLista();
});
sync.eventos.addEventListener('baixar', () => {
  if (estado.conferencia && !estado.carregando) {
    atualizar();
  }
});
sync.eventos.addEventListener('confirmado', async (e) => {
  if (e.detail.conferencia !== estado.conferencia) {
    return;
  }
  await lerGuardada(estado.conferencia);
  estado.fila = await sync.itens();
  desenharLista();
  // Só atualizou pessoas: a mudança já está na lista guardada, sem buscar na planilha (17/12/2026, sync.precisaBuscar).
  if (e.detail.buscar === false) {
    return;
  }
  if (estado.carregando) {
    estado.deNovo = true;
  } else {
    atualizar({silencioso: true});
  }
});

/**
 * @param {!HTMLElement} area
 * @param {?Object} sessao sessaoAtual() do barra_conexao.js
 * @param {string=} rota O que vem depois de "#pessoas/": o id da pessoa, para abrir os detalhes.
 * @return {string|function(): string} Texto (ou função que o monta) para o modo Ouvir.
 */
export function renderizar(area, sessao, rota = '') {
  if (!sessao) {
    return pedirConexao(area, 'Pessoas');
  }
  if (estado.conferencia !== sessao.id_conferencia) {
    Object.assign(estado, {conferencia: sessao.id_conferencia, lista: null, erro: '', filtro: [], busca: '',
      guardados: {}, acessos: null, acessosEm: 0, filtroAcesso: [], familias: null, aniversarios: {},
      situacao: 'ATIVAS', desativadas: null, erroDesativadas: '', reativando: ''});
    abrirConferencia(sessao.id_conferencia);
  }
  estado.euMesmo = String((sessao.perfil && sessao.perfil.id_pessoa) || '');
  estado.podeCadastrar = papeisQuePodeCadastrar((sessao.perfil && sessao.perfil.permissoes) || []).length > 0;
  const perfil = sessao.perfil || {};
  estado.veMoradores = (perfil.permissoes || []).includes('CONTATOS_VER');
  estado.veAcessos = Boolean(perfil.dev) || (perfil.cargos || []).some((c) => CARGOS_QUE_VEEM_ACESSOS.includes(siglaDoCargo(c)));
  estado.podeReativar = Boolean(perfil.dev) || ((perfil.permissoes || []).includes('PESSOAS_DESATIVAR') &&
    (perfil.cargos || []).some((c) => CARGOS_QUE_REATIVAM.includes(siglaDoCargo(c))));
  if (rota === 'novo') {
    areaAtual = null;
    // Os nomes de exibição de quem já está na conferência, para a sugestão do nome da pessoa nova (null: lista não carregada).
    const nomes = estado.lista ? pessoasComFila().map((p) => p.nome) : null;
    return renderizarNova(area, sessao, {nomesNaConferencia: nomes});
  }
  if (rota) {
    areaAtual = null; // a lista não desenha por cima dos detalhes
    const resumo = pessoasComFila().find((p) => p.id === rota) || null;
    return renderizarDetalhe(area, sessao, rota, {resumo});
  }
  areaAtual = area;
  montar(area);
  lerGuardados();
  lerAniversarios();
  aniversarios.atualizar(sessao.id_conferencia, chamarComSessao); // no máximo 1 vez por hora; o evento redesenha
  buscarAcessos(false);
  if (vendoDesativadas()) {
    buscarDesativadas();
  }
  return textoParaOuvir;
}

/**
 * Lê a lista guardada no celular (store "pessoas"; na primeira vez, o pacote antigo da store config).
 * @param {string} id
 */
async function lerGuardada(id) {
  let pessoas = await db.listar(db.STORES.PESSOAS, id);
  let atualizada = await db.lerConfig(chaveAtualizada(id));
  if (!pessoas.length && !atualizada) {
    const antiga = await db.lerConfig(chaveAntiga(id));
    if (!antiga) {
      return;
    }
    pessoas = antiga.pessoas;
    atualizada = antiga.atualizado_em;
  }
  if (estado.conferencia === id) {
    estado.lista = {pessoas, atualizado_em: atualizada || ''};
  }
}

/** Mostra a cópia guardada e busca a lista nova em seguida. @param {string} id */
async function abrirConferencia(id) {
  const [, fila, familias, filtros] = await Promise.all([estado.lista ? null : lerGuardada(id), sync.itens(),
    db.listar(db.STORES.FAMILIAS, id), lerFiltros('pessoas', id, {filtro: 'lista', filtroAcesso: 'lista'})]);
  if (estado.conferencia !== id) {
    return;
  }
  Object.assign(estado, filtros); // os filtros da última vez (04/12/2026); o desenharLista abaixo os mostra
  estado.fila = fila;
  estado.familias = familias.length ? familias : null;
  desenharLista();
  atualizar();
}

/** @param {string} id @return {string} Desde quando perguntar o que mudou na lista (hora do servidor, com folga). */
// _v2 (15/12/2026): a lista guardada passou a ter a marca de treino e a data do cadastro; baixa tudo de novo uma vez.
const chaveDesdeLista = (id) => 'pessoas_desde_v2:' + id;

/** Folga na hora do servidor (pedir de novo umas linhas não estraga nada; perder uma, sim). */
const FOLGA_MS = 2 * 60 * 1000;

/**
 * Busca a lista no script do CC. Com uma lista já baixada, pergunta só o que mudou desde a última vez
 * (listar com "desde"): se nada mudou, não baixa nada. O botão de atualizar baixa tudo de novo
 * (pega também o que foi mudado à mão na planilha, que não marca a hora da mudança).
 * silencioso (17/12/2026): a conferência depois de um envio, sem "Atualizando" nem progresso na lista (o progresso
 * do envio já apareceu na nuvem do cartão).
 * @param {{completo: (boolean|undefined), silencioso: (boolean|undefined)}=} opcoes
 */
async function atualizar(opcoes = {}) {
  if (estado.carregando) {
    if (!opcoes.silencioso && estado.silencioso) {
      estado.silencioso = false; // pediu de novo durante a conferência: passa a mostrar
      desenharLista();
    }
    return;
  }
  const id = estado.conferencia;
  estado.carregando = true;
  estado.silencioso = Boolean(opcoes.silencioso);
  estado.erro = '';
  desenharLista();
  desenharOffline();
  try {
    // Visitante e benfeitor (21/11/2026): o que este celular guardou antes do resumo é trocado uma vez, com internet.
    const trocarPeloResumo = !estado.veMoradores && navigator.onLine && !(await db.lerConfig(chaveResumoMoradores(id)));
    if (trocarPeloResumo) {
      opcoes = {...opcoes, completo: true};
    }
    // Sem nenhuma pessoa guardada no celular, baixa tudo (19/11/2026): se a lista foi apagada (Sair, sessão
    // vencida) e a marca "desde" sobrou, pedir só o que mudou dava uma lista vazia ("Ninguém com esse papel").
    const guardadas = opcoes.completo ? [] : await db.listar(db.STORES.PESSOAS, id);
    const desde = opcoes.completo || !guardadas.length ? null : await db.lerConfig(chaveDesdeLista(id));
    // Só o que mudou vem sem "apenas_ativas": uma desativação também é mudança.
    const listar = (aba) => (desde ? {aba, desde} : {aba, filtros: {apenas_ativas: true}});
    // Pessoas e famílias num pedido só (30/11/2026). Se a das famílias falhar, fica a guardada.
    const trazer = pedirJunto(chamarComSessao, 2);
    const familias = navigator.onLine ? atualizarLista(id, (acao, dados) => chamarComSessao(acao, dados),
        Boolean(opcoes.completo), trazer).then(() => true, () => false) : Promise.resolve(false);
    const respostas = await trazer([listar('pessoas'), listar('pessoas_papeis'), listar('pessoas_cargos')]);
    if (estado.conferencia !== id) {
      return;
    }
    const [pessoas, papeis, cargos] = respostas.map((r) => r.registros);
    const mudou = !desde || pessoas.length || papeis.length || cargos.length;
    const lista = desde ? mesclar(guardadas, pessoas, papeis, cargos) :
      juntar(pessoas, papeis, cargos);
    const agora = new Date().toISOString();
    if (mudou) {
      await db.substituirDaConferencia(db.STORES.PESSOAS, id,
          lista.map((p) => ({...p, chave: id + '|' + p.id, conferencia: id})));
    }
    const menor = Math.min(...respostas.map((r) => new Date(r.gerado_em || Date.now()).getTime()));
    await db.salvarConfig(chaveDesdeLista(id), new Date(menor - FOLGA_MS).toISOString());
    await db.salvarConfig(chaveAtualizada(id), agora);
    await db.apagarConfig(chaveAntiga(id));
    estado.lista = {pessoas: lista, atualizado_em: agora};
    if (trocarPeloResumo) {
      await Promise.all([db.substituirDaConferencia(db.STORES.DETALHES, id, []),
        db.substituirDaConferencia(db.STORES.DETALHES_FAMILIAS, id, [])]);
    }
    eventosFamilias.dispatchEvent(new CustomEvent('pessoas', {detail: {conferencia: id}}));
    // A lista trouxe mudança (ex.: data de nascimento corrigida) ou foi atualizada pelo botão: a vela vem de novo.
    if (mudou || opcoes.completo) {
      aniversarios.atualizar(id, chamarComSessao, true);
    }
    if (trocarPeloResumo) {
      familias.then((deu) => (deu ? db.salvarConfig(chaveResumoMoradores(id), new Date().toISOString()) : 0))
          .catch(() => 0);
    }
    atualizarGuardados(Boolean(opcoes.completo) && cofre.aberto(id)); // a cópia para usar sem internet também
  } catch (erro) {
    estado.erro = erro.message;
  } finally {
    estado.carregando = false;
    if (estado.conferencia === id) {
      desenharLista();
      desenharOffline();
      if (!estado.erro) {
        buscarAcessos(true);
        if (vendoDesativadas()) {
          buscarDesativadas(); // a lista mudou, ou tocou em atualizar
        }
      }
      if (estado.deNovo) {
        estado.deNovo = false;
        atualizar({silencioso: true});
      }
    }
  }
}

/**
 * Encerrado como o script entende em "apenas_ativas" (ativa = NÃO, ou com data de término).
 * @param {!Object} r
 * @return {boolean}
 */
function encerrado(r) {
  return /^(n[aã]o|false)$/i.test(String(r.ativa === undefined ? '' : r.ativa)) ||
    (r.data_termino !== undefined && r.data_termino !== null && String(r.data_termino) !== '');
}

/**
 * Cada pessoa da lista guarda os ids dos papéis e cargos ativos (papeis_ids, cargos_ids), para a lista poder
 * receber só o que mudou; papeis, cargo e provisorio saem deles.
 * @param {!Object} r
 * @return {!Object}
 */
function derivar(r) {
  const papeis = [...new Set(Object.values(r.papeis_ids))].sort((a, b) => PAPEIS.findIndex((x) => x.sigla === a) -
    PAPEIS.findIndex((x) => x.sigla === b));
  const cargo = Object.values(r.cargos_ids).sort((a, b) => ORDEM_CARGO.indexOf(a.sigla) - ORDEM_CARGO.indexOf(b.sigla))[0];
  return {...r, papeis, cargo: cargo ? cargo.sigla : '', provisorio: cargo ? cargo.provisorio : false};
}

/**
 * Aplica linhas de pessoas, papéis e cargos (todas, ou só as que mudaram) às pessoas da lista.
 * @param {!Object<string, !Object>} porId Pessoas da lista por id (alterado aqui).
 * @param {!Array<!Object>} pessoas
 * @param {!Array<!Object>} papeis
 * @param {!Array<!Object>} cargos
 * @return {!Array<!Object>} A lista, só com as pessoas ativas.
 */
function aplicarLinhas(porId, pessoas, papeis, cargos) {
  const tocadas = new Set();
  pessoas.forEach((p) => {
    const id = String(p.id_pessoa);
    if (encerrado(p)) {
      delete porId[id];
      return;
    }
    const antes = porId[id];
    porId[id] = {...(antes || {papeis_ids: {}, cargos_ids: {}, papeis: [], cargo: '', provisorio: false}), id,
      nome: String(p.nome_exibicao || '(sem nome)'), ficticio: String(p.ficticio).toUpperCase() === 'SIM',
      treino: String(p.treino || '').trim().toUpperCase() === 'SIM', criado_em: String(p.criado_em || '')};
    tocadas.add(id);
  });
  const naPessoa = (x) => {
    const r = porId[String(x.id_pessoa)];
    if (r) {
      // Registro gravado pela fila (antes desta versão ou pelo efeito de um envio) pode não ter os ids.
      r.papeis_ids = r.papeis_ids || {};
      r.cargos_ids = r.cargos_ids || {};
      tocadas.add(r.id);
    }
    return r;
  };
  papeis.forEach((x) => {
    const r = naPessoa(x);
    if (r) {
      if (encerrado(x)) {
        delete r.papeis_ids[String(x.id_pessoa_papel)];
      } else {
        r.papeis_ids[String(x.id_pessoa_papel)] = String(x.id_papel).toUpperCase();
      }
    }
  });
  cargos.forEach((x) => {
    const r = naPessoa(x);
    if (r) {
      if (encerrado(x)) {
        delete r.cargos_ids[String(x.id_pessoa_cargo)];
      } else {
        r.cargos_ids[String(x.id_pessoa_cargo)] = {sigla: siglaDoCargo(x.id_cargo),
          provisorio: String(x.provisorio).toUpperCase() === 'SIM'};
      }
    }
  });
  tocadas.forEach((id) => {
    if (porId[id]) {
      porId[id] = derivar(porId[id]);
    }
  });
  return Object.values(porId);
}

/**
 * A lista inteira, a partir das linhas ativas.
 * @param {!Array<!Object>} pessoas
 * @param {!Array<!Object>} papeis
 * @param {!Array<!Object>} cargos
 * @return {!Array<{id: string, nome: string, papeis: !Array<string>, cargo: string, provisorio: boolean,
 *     ficticio: boolean, papeis_ids: !Object, cargos_ids: !Object}>}
 */
function juntar(pessoas, papeis, cargos) {
  return aplicarLinhas({}, pessoas, papeis, cargos);
}

/**
 * A lista guardada com só o que mudou por cima.
 * @param {!Array<!Object>} guardadas Store "pessoas" desta conferência.
 * @param {!Array<!Object>} pessoas
 * @param {!Array<!Object>} papeis
 * @param {!Array<!Object>} cargos
 * @return {!Array<!Object>}
 */
function mesclar(guardadas, pessoas, papeis, cargos) {
  const porId = {};
  guardadas.forEach((r) => {
    const {chave, conferencia, ...resto} = r; // eslint-disable-line no-unused-vars
    porId[r.id] = resto;
  });
  return aplicarLinhas(porId, pessoas, papeis, cargos);
}

/** Quem entrou sempre no topo; depois a diretoria (na ordem dos cargos) e os demais por nome. */
function ordenar(a, b) {
  const eu = (a.id === estado.euMesmo ? 0 : 1) - (b.id === estado.euMesmo ? 0 : 1);
  if (eu) {
    return eu;
  }
  const ca = a.cargo ? ORDEM_CARGO.indexOf(a.cargo) : 99;
  const cb = b.cargo ? ORDEM_CARGO.indexOf(b.cargo) : 99;
  return ca - cb || a.nome.localeCompare(b.nome, 'pt-BR');
}

/** @param {string} texto @return {string} Sem acentos e em minúsculas, para a busca. */
function simplificar(texto) {
  return String(texto).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/**
 * Diretoria: pede ao servidor quem está usando o app, o último acesso e quem nunca entrou (só com internet; sem ela,
 * o semáforo some).
 * @param {boolean} forcar Pede mesmo que tenha pedido há menos de ACESSOS_DE_NOVO_MS.
 */
async function buscarAcessos(forcar) {
  const cf = estado.conferencia;
  // Sem forcar, com a lista sendo buscada (ou ainda por buscar): espera, porque o fim da busca pede os acessos.
  if (!estado.veAcessos || !cf || !navigator.onLine ||
      (!forcar && (estado.carregando || !estado.lista || Date.now() - estado.acessosEm < ACESSOS_DE_NOVO_MS))) {
    return;
  }
  estado.acessosEm = Date.now();
  try {
    const r = await chamarComSessao('acessos_da_conferencia');
    if (estado.conferencia === cf) {
      estado.acessos = r.acessos || {};
      desenharLista();
    }
  } catch (erro) {
    // sem o semáforo: a lista continua igual
  }
}

/**
 * @param {!Object} p
 * @return {string} verde, amarelo, vermelho ou '' (não entra no app, cadastro ainda no celular, ou sem os acessos).
 */
function corDoAcesso(p) {
  if (!estado.veAcessos || !estado.acessos || sync.ehProvisorio(p.id) ||
      !p.papeis.some((s) => PAPEIS_COM_LOGIN.includes(s))) {
    return '';
  }
  const a = estado.acessos[String(p.id).toUpperCase()];
  return a && a.agora ? 'verde' : a && a.entrou ? 'amarelo' : 'vermelho';
}

/** @param {!Object} p @return {string} HTML do semáforo de acesso no cartão. */
function sinalDeAcesso(p) {
  const cor = corDoAcesso(p);
  if (!cor) {
    return '';
  }
  let texto = ACESSO[cor].texto;
  const a = estado.acessos[String(p.id).toUpperCase()];
  if (cor === 'amarelo' && a && a.ultimo) {
    const d = new Date(a.ultimo);
    const dias = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86400000);
    const hora = d.toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'});
    texto = 'Último acesso: ' + (dias === 0 ? 'hoje às ' + hora : dias === 1 ? 'ontem às ' + hora :
      d.toLocaleDateString('pt-BR', {day: '2-digit', month: '2-digit'}));
  }
  return `<span class="sinal-acesso sinal-acesso-${cor}">${esc(texto)}</span>`;
}

/** @return {boolean} A lista na tela é a das pessoas desativadas. */
const vendoDesativadas = () => estado.podeReativar && estado.situacao === 'DESATIVADAS';

/** Busca as pessoas desativadas (só com internet; não ficam guardadas no celular). */
async function buscarDesativadas() {
  const cf = estado.conferencia;
  estado.erroDesativadas = '';
  if (!navigator.onLine) {
    estado.erroDesativadas = 'Para ver as pessoas desativadas, conecte-se à internet.';
    desenharLista();
    return;
  }
  desenharLista();
  try {
    const r = await chamarComSessao('pessoas_desativadas');
    if (estado.conferencia === cf) {
      estado.desativadas = r.pessoas || [];
    }
  } catch (erro) {
    if (estado.conferencia === cf) {
      estado.erroDesativadas = erro.message || 'Não deu para buscar as pessoas desativadas. Tente de novo.';
    }
  }
  desenharLista();
}

/** Toque em Reativar: confirma, pede ao servidor e busca a lista de novo. @param {!Event} e */
async function tocarReativar(e) {
  const botao = e.target.closest('[data-reativar]');
  const p = botao && (estado.desativadas || []).find((x) => x.id === botao.dataset.reativar);
  if (!p || estado.reativando) {
    return;
  }
  vibrar();
  if (!navigator.onLine) {
    avisar('Reativar precisa de internet. Tente de novo quando ela voltar.', 5000);
    return;
  }
  const entraNoApp = p.papeis.some((s) => PAPEIS_COM_LOGIN.includes(s));
  if (!window.confirm('Reativar ' + p.nome + '? A pessoa volta para a lista' +
      (entraNoApp ? ' e pode entrar de novo no app, com a mesma senha.' : '.'))) {
    return;
  }
  const cf = estado.conferencia;
  estado.reativando = p.id;
  desenharLista();
  try {
    const r = await chamarComSessao('reativar_pessoa', {id_registro: p.id});
    if (estado.conferencia !== cf) {
      return;
    }
    estado.desativadas = estado.desativadas.filter((x) => x.id !== p.id);
    avisar(p.nome + ' voltou para a lista.' + (r.cargo_encerrado ? ' O cargo que tinha não volta.' : ''), r.cargo_encerrado ? 7000 : 4000);
    if (estado.carregando) {
      estado.deNovo = true;
    } else {
      atualizar({silencioso: true});
    }
  } catch (erro) {
    avisar(erro.message || 'Não deu para reativar. Tente de novo.', 7000);
  } finally {
    estado.reativando = '';
    desenharLista();
  }
}

/** @return {!Array<!Object>} As pessoas que passam pelo filtro e pela busca, já ordenadas. */
function visiveis() {
  if (vendoDesativadas()) {
    const nome = simplificar(estado.busca.trim());
    return (estado.desativadas || [])
        .filter((p) => !estado.filtro.length || estado.filtro.some((f) => p.papeis.includes(f)))
        .filter((p) => !nome || simplificar(p.nome).includes(nome))
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }
  if (!estado.lista) {
    return [];
  }
  const busca = simplificar(estado.busca.trim());
  const ligadas = ligacoes();
  return pessoasComFila()
      .filter((p) => !ehMorador(p, ligadas) || (estado.veMoradores && busca && simplificar(p.nome).includes(busca)))
      .filter((p) => !estado.filtroAcesso.length || !estado.veAcessos || !estado.acessos ||
        estado.filtroAcesso.includes(corDoAcesso(p)))
      .filter((p) => !estado.filtro.length || estado.filtro.some((f) => p.papeis.includes(f)))
      .filter((p) => !busca || simplificar(p.nome).includes(busca))
      .sort(ordenar);
}

// ---------------------------------------------------------------------------
// Desenho
// ---------------------------------------------------------------------------

/** Estrutura fixa da tela (busca e filtros não são redesenhados a cada letra). @param {!HTMLElement} area */
function montar(area) {
  area.innerHTML = `
    <div class="tela-pessoas">
      ${estado.podeCadastrar ? '<a class="btn-secundario btn-link btn-nova-lista" href="#pessoas/novo">+ Nova pessoa</a>' : ''}
      <p class="pessoas-situacao" id="situacaoPessoas" role="status"></p>
      <div class="pessoas-offline" id="offlinePessoas"></div>
      <ul class="lista-pessoas" id="listaPessoas"></ul>
    </div>`;
  area.querySelector('#offlinePessoas').addEventListener('click', tocarOffline);
  area.querySelector('#offlinePessoas').addEventListener('submit', enviarSenhaOffline);
  area.querySelector('#listaPessoas').addEventListener('click', tocarReativar);
  estado.pedindoSenha = false;
  desenharOffline();
  // Título e Opções (buscar, mostrar e ações) ficam na barra da tela (decisões de 15/11/2026).
  definirBarra({titulo: 'Pessoas', opcoes: opcoesDaBarra()});
  desenharLista();
}

/** @return {!Array<{valor: string, texto: string, n: number}>} Os papéis que têm alguém, mais o escolhido. */
function filtrosDisponiveis() {
  const ligadas = ligacoes();
  const pessoas = vendoDesativadas() ? (estado.desativadas || []) :
    pessoasComFila().filter((p) => !ehMorador(p, ligadas));
  const conta = (sigla) => pessoas.filter((p) => p.papeis.includes(sigla)).length;
  // Quantas de cada filtro têm mudança esperando para ir à planilha (o filtro ganha destaque).
  const estados = sync.estadosPorPessoa(estado.fila, estado.conferencia);
  const esperando = pessoas.filter((p) => sync.A_ENVIAR.includes(estados[p.id]));
  const aEnviar = (sigla) => esperando.filter((p) => p.papeis.includes(sigla)).length;
  return [{valor: 'TODOS', texto: 'Todos', n: pessoas.length, aEnviar: esperando.length}]
      .concat(PAPEIS.map((p) => ({valor: p.sigla, texto: p.plural, n: conta(p.sigla), aEnviar: aEnviar(p.sigla)}))
          .filter((p) => p.n || estado.filtro.includes(p.valor)));
}

/** @return {!Array<!Object>} Diretoria, com os acessos: o filtro pelo semáforo (Opções > Acesso ao app). */
function filtroDeAcesso() {
  if (!estado.veAcessos || !estado.acessos || vendoDesativadas()) {
    return [];
  }
  const pessoas = pessoasComFila();
  const conta = (cor) => pessoas.filter((p) => corDoAcesso(p) === cor).length;
  return [{titulo: 'Acesso ao app', valor: estado.filtroAcesso, padrao: 'TODOS', multi: true,
    itens: [{valor: 'TODOS', texto: 'Todos'}].concat(['verde', 'amarelo', 'vermelho']
        .map((cor) => ({valor: cor, texto: ACESSO[cor].plural, n: conta(cor)}))),
    aoEscolher: (v) => {
      estado.filtroAcesso = v;
      filtrosMudaram();
    }}];
}

/** @return {!Array<!Object>} Presidente e vice: ativas ou desativadas (21/12/2026). */
function filtroDeSituacao() {
  return !estado.podeReativar ? [] : [{titulo: 'Situação', valor: estado.situacao, padrao: 'ATIVAS',
    itens: [{valor: 'ATIVAS', texto: 'Ativas'}, {valor: 'DESATIVADAS', texto: 'Desativadas'}],
    aoEscolher: (v) => {
      estado.situacao = v;
      if (vendoDesativadas()) {
        estado.desativadas = null;
        buscarDesativadas();
      }
      desenharLista();
    }}];
}

/** @return {!Object} Opções da barra da tela: buscar, mostrar e ações. */
function opcoesDaBarra() {
  return {
    busca: {valor: estado.busca, rotulo: 'Buscar pelo nome', aoMudar: (v) => {
      estado.busca = v;
      desenharLista();
    }},
    filtros: [{titulo: 'Mostrar', valor: estado.filtro, padrao: 'TODOS', multi: true, itens: filtrosDisponiveis(),
      aoEscolher: (v) => {
        estado.filtro = v;
        filtrosMudaram();
      }}].concat(filtroDeSituacao(), filtroDeAcesso()),
    // "+ Nova pessoa" saiu daqui (04/12/2026): fica à vista, em cima da lista (montar).
    // Envia o que espera e baixa tudo (pega também o que foi mudado à mão na planilha).
    acoes: [acaoSincronizar(estado.fila, estado.conferencia, () => atualizar({completo: true}))],
    resultado: visiveis().length,
    aoLimpar: () => {
      estado.busca = '';
      estado.filtro = [];
      estado.filtroAcesso = [];
      estado.situacao = 'ATIVAS';
      filtrosMudaram();
    },
  };
}

/** Um filtro mudou: guarda no celular (volta aplicado na próxima vez; a busca, não) e redesenha a lista. */
function filtrosMudaram() {
  guardarFiltros('pessoas', estado.conferencia, {filtro: estado.filtro, filtroAcesso: estado.filtroAcesso});
  desenharLista();
}

/** Filtros, situação e cartões. */
function desenharLista() {
  const area = areaAtual;
  if (!area || !area.querySelector('#listaPessoas')) {
    return;
  }
  atualizarOpcoes(opcoesDaBarra());
  const lista = visiveis();
  if (vendoDesativadas()) {
    const linha = area.querySelector('#situacaoPessoas');
    linha.innerHTML = situacaoDasDesativadas(lista.length);
    linha.className = 'pessoas-situacao' + (estado.erroDesativadas ? ' com-erro' : '');
    barraOcupada((estado.carregando && !estado.silencioso) || estaBaixando(estado.conferencia));
    trocarLista(area.querySelector('#listaPessoas'), lista.map(cartaoDesativada).join(''));
    return;
  }
  area.querySelector('#situacaoPessoas').innerHTML = situacao(lista.length);
  area.querySelector('#situacaoPessoas').className = 'pessoas-situacao' + (estado.erro ? ' com-erro' : '');
  barraOcupada((estado.carregando && !estado.silencioso) || estaBaixando(estado.conferencia));
  const estados = sync.estadosPorPessoa(estado.fila, estado.conferencia);
  const ligadas = ligacoes();
  const motivos = {};
  estado.fila.filter((i) => i.conferencia === estado.conferencia && i.estado === sync.ESTADOS.RECUSADO)
      .forEach((i) => {
        motivos[i.id_pessoa] = i.ultimo_erro;
      });
  trocarLista(area.querySelector('#listaPessoas'), lista.map((p) => cartao(p, estados[p.id] || sync.ESTADOS.CONFIRMADO,
      motivos[p.id] || '', ligadas)).join(''));
}

// ---------------------------------------------------------------------------
// Dados guardados para usar sem internet (cifrados com a senha; js/telas/pessoa_dados.js)
// ---------------------------------------------------------------------------

/** "Para usar sem internet: dados de 12/11 · Atualizar" (ou "Guardar"), com o pedido de senha. */
async function desenharOffline() {
  const area = areaAtual;
  const caixa = area && area.querySelector('#offlinePessoas');
  const cf = estado.conferencia;
  if (!caixa || !cf) {
    return;
  }
  const baixados = await db.lerConfig(chaveBaixados(cf));
  if (estado.pedindoSenha && caixa.querySelector('#iptSenhaOffline')) {
    return; // não apaga a senha sendo digitada
  }
  let texto;
  let botao = '';
  if (estado.carregando || estaBaixando(cf)) {
    caixa.innerHTML = ''; // a espera aparece num lugar só: a linha da situação (30/11/2026)
    return;
  }
  if (baixados) {
    const d = new Date(baixados);
    const hoje = new Date().toDateString() === d.toDateString();
    texto = esc('Para usar sem internet: dados de ' + (hoje ? 'hoje' : d.toLocaleDateString('pt-BR')) + ' às ' +
      d.toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'}));
    botao = 'Atualizar';
  } else {
    texto = esc('Os dados ainda não estão guardados para usar sem internet.');
    botao = 'Guardar';
  }
  const form = estado.pedindoSenha ? `
    <form class="form-senha-offline" novalidate>
      ${campoSenha('iptSenhaOffline', 'Sua senha (a mesma com que você entra no app)')}
      <button type="submit" class="btn-submit" id="btnSenhaOffline">${botao || 'Atualizar'}</button>
      <p class="feedback-msg" id="msgSenhaOffline" role="status"></p>
    </form>` : '';
  caixa.innerHTML = `<p class="pessoas-offline-linha">${texto}${botao && !estado.pedindoSenha ?
    ` · <button type="button" class="link-offline" data-offline="atualizar">${botao}</button>` : ''}</p>${form}`;
}

/** Toque em "Atualizar"/"Guardar": com o cofre aberto, baixa; senão pede a senha. @param {!Event} e */
function tocarOffline(e) {
  if (!e.target.closest('[data-offline="atualizar"]')) {
    return;
  }
  vibrar();
  if (!navigator.onLine) {
    avisarAqui('Sem internet agora: para atualizar os dados guardados, conecte-se.');
    return;
  }
  if (cofre.aberto(estado.conferencia)) {
    atualizarGuardados(true);
    return;
  }
  estado.pedindoSenha = true;
  desenharOffline().then(() => {
    const campo = areaAtual && areaAtual.querySelector('#iptSenhaOffline');
    if (campo) {
      campo.focus();
    }
  });
}

/** A senha é conferida no servidor (entra de novo); certa, abre o cofre e baixa. @param {!Event} e */
async function enviarSenhaOffline(e) {
  e.preventDefault();
  const area = areaAtual;
  const campo = area.querySelector('#iptSenhaOffline');
  const msg = area.querySelector('#msgSenhaOffline');
  const botao = area.querySelector('#btnSenhaOffline');
  if (!campo.value) {
    msg.textContent = 'Digite a sua senha.';
    msg.className = 'feedback-msg erro';
    return;
  }
  const senha = campo.value;
  campo.value = '';
  botao.disabled = true;
  try {
    await conferirSenha(senha); // abre (ou refaz) o cofre pelo aoEntrarComSenha
    estado.pedindoSenha = false;
    atualizarGuardados(true);
    desenharOffline();
  } catch (erro) {
    botao.disabled = false;
    msg.textContent = erro.message;
    msg.className = 'feedback-msg erro';
    campo.focus();
  }
}

/** @param {string} texto */
function avisarAqui(texto) {
  const caixa = areaAtual && areaAtual.querySelector('#offlinePessoas');
  if (caixa) {
    const linha = caixa.querySelector('.pessoas-offline-linha');
    if (linha) {
      linha.textContent = texto;
    }
  }
}

/** @param {number} n Pessoas visíveis. @return {string} HTML da linha de cima, em Desativadas. */
function situacaoDasDesativadas(n) {
  if (estado.erroDesativadas) {
    return esc(estado.erroDesativadas);
  }
  if (!estado.desativadas) {
    return 'Buscando as pessoas desativadas' + CARD_BAIXANDO;
  }
  if (!n) {
    return estado.desativadas.length ? 'Nenhuma pessoa desativada com essa busca.' : 'Nenhuma pessoa desativada.';
  }
  return n === 1 ? '1 pessoa desativada' : n + ' pessoas desativadas';
}

/** @param {!Object} p @return {string} "Desativada em 20/12/2026 por Ana" */
function quandoDesativada(p) {
  const d = new Date(p.desativada_em || '');
  return 'Desativada' + (isNaN(d.getTime()) ? '' : ' em ' + d.toLocaleDateString('pt-BR')) + (p.por ? ' por ' + p.por : '');
}

/** Sem link: os detalhes de quem está desativado não abrem. @param {!Object} p @return {string} HTML */
function cartaoDesativada(p) {
  const papeis = p.papeis.map((s) => `<span class="papel-chip papel-${esc(s.toLowerCase())}">${esc(NOME_DO_PAPEL[s] ||
    s)}</span>`).join(' ') || 'Sem papel ativo';
  return `
    <li><div class="cartao-pessoa cartao-desativada">
      <span class="cartao-pessoa-texto">
        <span class="cartao-pessoa-nome">${esc(p.nome)}</span>
        <span class="cartao-pessoa-papel">${papeis}</span>
        <span class="desativada-quando">${esc(quandoDesativada(p))}</span>
        ${p.motivo ? `<span class="desativada-quando">Motivo: ${esc(p.motivo)}</span>` : ''}
        ${p.ficticio ? '<span class="selo-exemplo">exemplo</span>' : ''}
      </span>
      <button type="button" class="btn-secundario btn-reativar" data-reativar="${esc(p.id)}"
        ${estado.reativando ? 'disabled' : ''}
        aria-label="Reativar ${esc(p.nome)}">${estado.reativando === p.id ? 'Reativando' + SVG_GIRANDO : 'Reativar'}</button>
    </div></li>`;
}

/** @param {number} n Pessoas visíveis. @return {string} HTML */
function situacao(n) {
  if (!estado.lista) {
    if (estado.erro) {
      return esc(estado.erro);
    }
    return estado.carregando ? 'Buscando as pessoas da conferência' + CARD_BAIXANDO : '';
  }
  // Uma espera só, do começo ao fim: primeiro a lista, depois os dados para usar sem internet (30/11/2026).
  const espera = estado.carregando && !estado.silencioso ? esc(' · atualizando') + CARD_BAIXANDO : estaBaixando(estado.conferencia) ?
    esc(' · guardando para usar sem internet') + CARD_BAIXANDO : '';
  if (!estado.lista.atualizado_em) {
    return esc(n === 1 ? '1 pessoa' : n + ' pessoas') + espera;
  }
  const quando = new Date(estado.lista.atualizado_em);
  const hoje = new Date().toDateString() === quando.toDateString();
  const hora = quando.toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'});
  const data = hoje ? 'hoje às ' + hora : quando.toLocaleDateString('pt-BR') + ' às ' + hora;
  const vazio = n ? '' : (estado.busca ? 'Ninguém com esse nome. ' : 'Ninguém com esse papel. ');
  const ligadas = ligacoes();
  const moradores = estado.busca.trim() || estado.filtro.length || estado.filtroAcesso.length ? 0 :
    pessoasComFila().filter((p) => ehMorador(p, ligadas)).length;
  const contagem = vazio + (n === 1 ? '1 pessoa' : n + ' pessoas') +
    (moradores ? ' + ' + moradores + (moradores === 1 ? ' morador' : ' moradores') + ' em Famílias' : '');
  if (estado.erro) {
    return esc(contagem + ' · lista guardada no celular, de ' + data + '. ' + estado.erro);
  }
  return esc(contagem + (espera ? '' : ' · atualizada ' + data)) + espera;
}

/**
 * A pessoa de treino sai junto com a família socorrida da Ajuda, ou sozinha, se não está em família (Treino.gs). Na
 * família tornada assistida, ela fica: sem a linha.
 * @param {!Object} p
 * @param {?Object} l A ligação dela com a família (ligacoesDasPessoas).
 * @return {string} HTML
 */
function linhaDaAjudaDaPessoa(p, l) {
  return p.treino && (!l || familiaSaiDaAjuda(l.familia)) ? htmlDaLinhaDaAjuda(p.criado_em) : '';
}

/**
 * @param {!Object} p Pessoa de juntar().
 * @param {string} situacaoSync Estado na fila (confirmado se não está nela).
 * @param {string} motivo Mensagem do servidor, se recusado.
 * @param {!Object} ligadas ligacoes()
 * @return {string} HTML
 */
function cartao(p, situacaoSync, motivo, ligadas) {
  const l = ligadas[p.id];
  const morador = ehMorador(p, ligadas);
  const destino = morador ? '#familias/' + encodeURIComponent(l.id_familia) : '#pessoas/' + encodeURIComponent(p.id);
  const responsavel = Boolean(l && l.titular && p.papeis.some((s) => ATENDIDOS.includes(s)));
  // Cada papel com a cor de fundo do antigo círculo das iniciais (17/12/2026): azul, verde, laranja ou cinza.
  const papeis = morador ? esc('Mora na ' + (/^fam[ií]lia\s/i.test(l.nome_familia) ? '' : 'família ') + l.nome_familia) :
    (p.papeis.map((s) => `<span class="papel-chip papel-${esc(s.toLowerCase())}">${esc(NOME_DO_PAPEL[s] || s)}</span>`)
        .join(' ') || 'Sem papel ativo') + (responsavel ? ' responsável pela família' : '');
  const cargo = p.cargo ? `<span class="selo-cargo">${esc(CARGOS[p.cargo] || p.cargo)}${p.provisorio ?
    ' (provisório)' : ''}</span>` : '';
  const voce = p.id === estado.euMesmo ? '<span class="selo-voce">Você</span>' : '';
  // "exemplo" em minúsculas e por último no cartão (28/11/2026).
  const exemplo = p.ficticio ? '<span class="selo-exemplo">exemplo</span>' : '';
  // O nome é o link, esticado sobre o cartão todo; o par de ícones é um botão no meio do texto, logo depois do nome, e
  // as linhas de baixo o contornam (17/12/2026, dev_local/barra_de_progresso.md). Abre a folhinha do item.
  return `
    <li class="cartao-com-icones"><div class="cartao-pessoa${linhaDaAjudaDaPessoa(p, l) ? ' com-linha-ajuda' : ''}${p.cargo ? ' da-diretoria' : ''}${p.id === estado.euMesmo ? ' e-voce' : ''}">
      <span class="cartao-pessoa-texto">
        <a class="cartao-pessoa-nome cartao-link" href="${esc(destino)}">${esc(p.nome)}</a>
        ${botaoDoItem({tipo: 'pessoa', id: p.id, nome: p.nome, estado: situacaoSync, motivo,
    guardadoEm: estado.guardados[p.id] || ''})}
        <span class="cartao-pessoa-papel">${papeis}</span>
        ${cargo || voce ? `<span class="cartao-pessoa-selos">${cargo}${voce}</span>` : ''}
        ${aniversarios.selo(estado.aniversarios[p.id])}
        ${sinalDeAcesso(p)}
        ${exemplo}
      </span>
      <span class="cartao-pessoa-seta" aria-hidden="true">›</span>
      ${linhaDaAjudaDaPessoa(p, l)}
    </div></li>`;
}

/** @return {string} O que o modo Ouvir lê. */
function textoParaOuvir() {
  const lista = visiveis();
  if (vendoDesativadas()) {
    return 'Pessoas desativadas. ' + (lista.length ? lista.slice(0, 10).map((p) => p.nome + ', ' +
      quandoDesativada(p).toLowerCase() + (p.motivo ? ', motivo: ' + p.motivo : '')).join('; ') + '.' :
      estado.erroDesativadas || 'Nenhuma pessoa na lista.');
  }
  if (!lista.length) {
    return 'Pessoas. ' + (estado.lista ? 'Nenhuma pessoa na lista.' : 'Buscando a lista.');
  }
  const estados = sync.estadosPorPessoa(estado.fila, estado.conferencia);
  const nomes = lista.slice(0, 10).map((p) => p.nome + (p.cargo ? ', ' + CARGOS[p.cargo] : '') +
    (estado.aniversarios[p.id] ? ', aniversário ' + estado.aniversarios[p.id].texto.toLowerCase() : '') +
    (estados[p.id] ? ', ' + textoDoEstado(estados[p.id]).toLowerCase() : '')).join('; ');
  const naFila = lista.filter((p) => estados[p.id]).length;
  return 'Pessoas. ' + lista.length + (lista.length === 1 ? ' pessoa' : ' pessoas') + '. ' +
      (naFila ? naFila + ' com mudanças que a nuvem ainda não confirmou. ' : '') + nomes +
      (lista.length > 10 ? '; e mais ' + (lista.length - 10) + '.' : '.');
}
