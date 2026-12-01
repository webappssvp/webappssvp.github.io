/**
 * @fileoverview Registrar uma visita (#visita/<id_familia>). Etapa 1 de mvp/telas/06_visitas.md (16/11/2026).
 *
 * Antes de bater na porta: a oração (Regulamento, Orações 2.7) e o resumo falado da família e das últimas visitas
 * (js/componentes/resumo_falado.js; 29/11/2026), a família primeiro, com Anterior, Ouvir e Próxima.
 * Deslocamento: a faixa fixa do alto (abaixo da barra da tela) tem o próximo passo (Início → Chegada → Saída →
 * Término; nomes de 29/11/2026), o botão Modo Bolso e o "?". No Modo Bolso (js/componentes/modo_bolso.js) o celular
 * fica no bolso do começo ao fim: a faixa preta registra a chegada e a saída e, na volta, grava o relato em trechos,
 * cifrados no celular (js/core/audios.js). Dupla, relato (ditado pelo Falar ou ouvido dos trechos), "O que
 * combinamos", auxílios, fé (duas perguntas sim/não) e a avaliação OMS (opcional, 5 rostinhos).
 *
 * Tudo fica guardado no celular a cada passo (cifrado no cofre), sem internet: dá para fechar o app no caminho e
 * continuar. "Registrar uma visita que já aconteceu" troca os toques por data e duração.
 * Salvar põe na fila um item só (visita, dupla e auxílios) com ids provisórios, como os cadastros.
 */

import {esc, visitaAberta, voltar} from './comum.js';
import {avisar} from '../casca.js';
import {definirBarra} from '../componentes/barra_tela.js';
import {botaoCombinado, botaoRegra, botaoRegraCurto} from '../componentes/de_onde_vem.js';
import {CARD_BAIXANDO} from '../componentes/carregando.js';
import {chamarComSessao} from '../componentes/barra_conexao.js';
import * as cofre from '../core/cofre.js';
import * as db from '../core/db.js';
import * as sync from '../core/sync.js';
import {lerEmVozAlta} from '../core/voz.js';
import {vibrar} from '../core/preferencias.js';
import {DOMINIOS_OMS, NOME_DA_SITUACAO, buscarDetalheFamilia, desdeVisitas, dia, guardarFamilia,
  lerFamiliaGuardada} from './familia_dados.js';
import * as completar from './visita_completar.js';
import * as audios from '../core/audios.js';
import * as modoBolso from '../componentes/modo_bolso.js';
import {esquecerLembrete, lembrarDepois} from '../componentes/lembrete_visita.js';
import {nomesAConferir, trocarNomes} from '../core/nomes_ata.js';
import {lerGuardado} from './pessoa_dados.js';
import * as resumo from '../componentes/resumo_falado.js';
import {transcrever} from '../componentes/transcricao.js';

/**
 * Os 4 toques (indicadores_presidentes.md §4.7). Nomes curtos de 29/11/2026 (eram "Estou saindo", "Cheguei à casa da
 * família", "Saí da casa da família" e "Cheguei de volta"): o título "Deslocamento" dá o contexto, e o início e o
 * término valem de onde a pessoa estiver (casa, trabalho).
 */
export const TOQUES = ['Início', 'Chegada', 'Saída', 'Término'];
const TOQUES_CURTOS = TOQUES;
const SAIDA = 2;

/** Por que e como usar o Modo Bolso (o "?" da faixa do alto). */
const EXPLICA_BOLSO = `
  <h3>Por quê</h3>
  <p>Na rua, o celular na mão chama atenção. No Modo Bolso, ele fica guardado do começo ao fim: na ida, você ouve no fone
    o resumo da família e registra a chegada; na volta, grava o relato da visita, sem tirar o celular do bolso.</p>
  <h3>Como usar</h3>
  <ol>
    <li>Ainda em casa, ponha o fone e toque em <strong>Modo Bolso</strong>. O início fica registrado.</li>
    <li>No caminho, o celular lê o resumo da família e, de cada visita, os combinados e o resumo. No fone: 1 toque pausa
      ou continua, 2 toques vão para a próxima parte, 3 toques voltam para a anterior. Ele fala cada comando.</li>
    <li>Segure a <strong>faixa do alto da tela</strong> até sentir uma vibração curta e solte: na ida, registra a
      <strong>chegada</strong>; na casa da família, registra a <strong>saída</strong>. Dá para fazer por cima do tecido.</li>
    <li>Da chegada à saída, o celular <strong>não fala e não grava</strong>.</li>
    <li>Já fora da casa, 3 segundos ou mais depois da saída, segure a faixa outra vez (ou 1 toque no fone) para
      <strong>começar a gravar</strong> o relato.</li>
    <li>Na ida, para ouvir o resumo de novo, segure a faixa uns 3 segundos, até a segunda vibração.</li>
    <li>Na volta, o celular lembra o que contar. Fale tudo seguido: como a família está, do que precisa e o que ficou
      combinado. Segurar a faixa, ou 1 toque no fone, pausa e continua. Aos 8 minutos ele avisa: a transcrição aceita 10.</li>
    <li>Grave <strong>longe de outras pessoas</strong>: no ônibus, todos ouvem sobre a família. Se a dupla volta junta,
      avise que está gravando.</li>
    <li>Em casa, tire o celular do bolso e toque em <strong>Sair do Modo Bolso</strong>: dá para registrar o término.</li>
  </ol>
  <p><strong>Dirigindo:</strong> ouça o resumo antes de sair e não toque no celular nem no fone com o carro andando.</p>
  <p>Sem fone, o Modo Bolso não lê o resumo, para outras pessoas não ouvirem. O áudio fica no celular,
    protegido pela sua senha. Ouça os trechos no cartão Relato e escreva (ou dite) o relato antes de salvar.</p>`;
/** Colunas de visitas_participantes de cada toque. */
const COLUNAS_TOQUES = ['hora_saida_ida', 'hora_chegada_familia', 'hora_saida_familia', 'hora_chegada_volta'];

/** Domínios da OMS como o vicentino entende. */
const NOMES_OMS = {
  fisico: 'Saúde do corpo',
  psicologico: 'Ânimo e emoções',
  independencia: 'Independência no dia a dia',
  relacoes: 'Relações (família, amigos, vizinhos)',
  ambiente: 'Casa e bairro',
  espiritual: 'Fé e esperança',
};
const ROSTOS = [['😣', 'muito mal'], ['🙁', 'mal'], ['😐', 'mais ou menos'], ['🙂', 'bem'], ['😄', 'muito bem']];

/** Esqueceu de tocar: passadas 3 horas do último toque, o app pergunta a hora do próximo. */
const HORAS_PARA_PERGUNTAR = 3;

const estado = {
  cf: '',
  id: '',
  sessao: null,
  d: null, // detalhes da família (com visitas)
  membros: [], // vicentinos e aspirantes [{id, nome}]
  rascunho: null,
  carregando: false,
  erro: '',
  meios: [], // siglas_meios_transporte.json
  auxilios: [], // siglas_auxilios.json
  salvando: false,
  nomes: {}, // id_pessoa → nome de exibição, de todas as pessoas guardadas (o resumo cita moradores e a dupla)
  vinculos: {}, // sigla → "filho", "esposa"… (siglas_vinculos.json)
  urls: {}, // id do trecho → URL do áudio decifrado (só enquanto a tela está aberta)
  explicaAberta: false, // o "?" da faixa
  transcrevendo: false,
  resumindo: false,
  situacaoRelato: '', // o andamento ou o resultado da transcrição
  limite: false, // o script recusou por limite (do dia, da visita ou do mês): "amanhã" ou "digitar"
};

/**
 * O Conselho Central tem a transcrição ligada? O script diz no perfil (script 0.14.0). Perfil de antes (login antigo,
 * sem o campo): mostra o botão, e o script responde "não está ligada" se não estiver. Só some com transcricao: false.
 * @return {boolean}
 */
const temTranscricao = () => Boolean(estado.sessao && estado.sessao.perfil && estado.sessao.perfil.transcricao !== false);

/** @type {?HTMLElement} */
let areaAtual = null;
let esperaGravar = 0;

/** @param {string} cf @param {string} id @return {string} Chave (store config) da visita em andamento. */
export const chaveRascunho = (cf, id) => 'visita_andamento:' + cf + '|' + id;

/**
 * Há uma visita em andamento (guardada) para esta família?
 * @param {string} cf
 * @param {string} id
 * @return {!Promise<boolean>}
 */
export async function temRascunho(cf, id) {
  return Boolean(await db.lerConfig(chaveRascunho(cf, id)));
}

/**
 * Exclui a visita em andamento de uma família (29/11/2026: no cartão da família e na tela Visitas): o rascunho e o
 * áudio gravado nele saem do celular.
 * @param {string} cf
 * @param {string} id Id da família.
 */
export async function excluirVisitaEmAndamento(cf, id) {
  await audios.apagarDaVisitaEmAndamento(cf, id).catch(() => {});
  await esquecerLembrete(cf, id).catch(() => {});
  await db.apagarConfig(chaveRascunho(cf, id));
  if (estado.cf === cf && estado.id === id) {
    soltarAudios(false);
    estado.rascunho = null;
    estado.id = '';
  }
}

/** @return {string} Hoje no fuso do celular, "AAAA-MM-DD". */
function hojeLocal() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

/** @param {?string} iso @return {string} "14:05" */
const hora = (iso) => (iso ? new Date(iso).toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'}) : '');

/** @param {string} data "AAAA-MM-DD" @return {string} "12/11" */
const diaCurto = (data) => (data ? new Date(data + 'T12:00').toLocaleDateString('pt-BR', {day: '2-digit', month: '2-digit'}) : '');

/** @return {!Object} Rascunho vazio. */
function rascunhoNovo() {
  // trechos: o relato gravado no Modo Bolso [{id, ini, ms, tipo, parte: 'relato'|'combinados'}]; o áudio fica na
  // store "audios", cifrado.
  // resumo: o registro da visita para a ata (3 ou 4 frases), que o celular também lê no fone na próxima ida.
  // nomes_citados: os nomes de pessoas que o Gemini disse ter escrito (para apontar na revisão). transcrito: o relato veio do áudio.
  // id: conta a visita nos limites da transcrição do script do CC.
  return {modo: 'agora', toques: [null, null, null, null], meio: '', parceiros: [], relato: '', relato_voz: false,
    combinados: '', auxilios: [], rezou: '', falou_de_fe: '', oms: {}, data: hojeLocal(), chegada: '', duracao: '',
    trechos: [], resumo: '', nomes_citados: [], transcrito: false, id: 'V' + Date.now(), criado_em: new Date().toISOString()};
}

/**
 * Os nomes completos de quem mora na casa e da dupla, da cópia cifrada do celular (para trocar pelos de exibição). Sem o
 * cofre aberto, só os de exibição.
 */
async function completarNomes() {
  const {cf, id} = estado;
  const ids = new Set(((estado.d && estado.d.moradores) || []).map((m) => m.id_pessoa)
      .concat(estado.membros.map((m) => m.id), estado.sessao.perfil.id_pessoa).filter(Boolean));
  for (const x of ids) {
    const guardado = await lerGuardado(cf, x).catch(() => null);
    if (estado.cf !== cf || estado.id !== id) {
      return;
    }
    if (guardado && guardado.pessoa && guardado.pessoa.nome) {
      estado.completos[x] = String(guardado.pessoa.nome);
    }
  }
  mostrarNomesAConferir();
}

/** @return {!Array<{exibicao: string, completo: string}>} Quem mora na casa, a dupla e quem registra. */
function pessoasDaVisita() {
  const r = estado.rascunho;
  const perfil = estado.sessao.perfil;
  const ids = ((estado.d && estado.d.moradores) || []).map((m) => m.id_pessoa).concat((r && r.parceiros) || [],
      perfil.id_pessoa).filter(Boolean);
  const lista = [...new Set(ids)].map((x) => ({exibicao: estado.nomes[x] || (x === perfil.id_pessoa ? perfil.nome_exibicao : ''),
    completo: (estado.completos || {})[x] || ''}));
  if (estado.d) {
    lista.push({exibicao: estado.d.familia.nome_referencia, completo: ''});
  }
  return lista.filter((p) => p.exibicao);
}

/**
 * Troca os nomes completos pelos de exibição no resumo e nos combinados (o relato fica como foi dito).
 * @return {!Array<{de: string, para: string}>}
 */
function trocarNomesDaAta() {
  const r = estado.rascunho;
  const pessoas = pessoasDaVisita();
  return ['resumo', 'combinados'].flatMap((campo) => {
    const t = trocarNomes(String(r[campo] || ''), pessoas);
    r[campo] = t.texto;
    return t.trocas;
  });
}

/** @return {string} HTML do aviso dos nomes que não são os de exibição ('' se não há). */
function htmlNomesAConferir() {
  const r = estado.rascunho;
  const pessoas = pessoasDaVisita();
  const nomes = [...new Set(['resumo', 'combinados'].flatMap((campo) =>
    nomesAConferir(trocarNomes(String(r[campo] || ''), pessoas).texto, pessoas, r.nomes_citados || [])))];
  return nomes.length ? `<strong>⚠️ Confira os nomes:</strong> ${nomes.map((n) => esc(n)).join(', ')}. Na ata ficam só os
    nomes de exibição: tire ou troque, por exemplo, por "uma vizinha".` : '';
}

/** Atualiza o aviso enquanto a pessoa escreve, sem redesenhar. */
function mostrarNomesAConferir() {
  const caixa = areaAtual && areaAtual.querySelector('#nomesConferir');
  if (caixa && estado.rascunho) {
    caixa.innerHTML = htmlNomesAConferir();
  }
}

/** @param {string} cf @return {string} Quantas transcrições já foram hoje: {dia, usadas, limite}. */
const chaveUso = (cf) => 'transcricao_uso:' + cf;

/** @return {string} "Restam 1 de 2 transcrições hoje." ('' enquanto o servidor não disse o limite). */
function textoRestantes() {
  const u = estado.usoTranscricao;
  if (!u || !u.limite) {
    return '';
  }
  const restam = Math.max(0, u.limite - (u.dia === hojeLocal() ? u.usadas : 0));
  return (restam === 1 ? 'Resta 1' : 'Restam ' + restam) + ' de ' + u.limite + ' visitas para transcrever hoje.';
}

/** @param {{visitas_hoje: number, limite_visitas_dia: number}} r Resposta da rota transcrever. */
function anotarUso(r) {
  if (Number(r.limite_visitas_dia) > 0) {
    estado.usoTranscricao = {dia: hojeLocal(), usadas: Number(r.visitas_hoje) || 0, limite: Number(r.limite_visitas_dia)};
    db.salvarConfig(chaveUso(estado.cf), estado.usoTranscricao).catch(() => {});
  }
}

/** @return {boolean} */
const podeRegistrar = () => (estado.sessao.perfil.permissoes || []).includes('VISITAS_REGISTRAR');
/** @return {boolean} */
const veRelato = () => (estado.sessao.perfil.permissoes || []).includes('CONTATOS_VER');

/**
 * @param {!HTMLElement} area
 * @param {?Object} sessao
 * @param {string} id
 * @return {function(): string}
 */
export function renderizar(area, sessao, id) {
  areaAtual = area;
  if (!sessao || !id) {
    voltar('#familias');
    return () => '';
  }
  const [idFamilia, idVisita] = id.split('/');
  const faixa = document.getElementById('faixaDeslocamento');
  if (idVisita) {
    estado.id = ''; // a tela de registrar não redesenha por cima
    if (faixa) {
      faixa.innerHTML = '';
    }
    return completar.renderizar(area, sessao, idFamilia, idVisita);
  }
  estado.voltarPara = visitaAberta(sessao.id_conferencia, id);
  if (id !== estado.id) {
    soltarAudios(false); // outra família: os áudios da anterior saem da memória (continuam guardados)
    estado.explicaAberta = false;
  }
  Object.assign(estado, {cf: sessao.id_conferencia, id, sessao, d: null, rascunho: null, erro: '', carregando: true,
    salvando: false, escolhaAudio: false, audioDecidido: false, perguntaTermino: false,
    terminoDecidido: false, perguntaFone: false});
  carregar();
  return textoParaOuvir;
}

/** @param {string} arquivo @return {!Promise<!Array>} */
async function catalogo(arquivo) {
  try {
    return await (await fetch('siglas/' + arquivo)).json();
  } catch (erro) {
    return [];
  }
}

async function carregar() {
  const {cf, id} = estado;
  desenhar();
  const [guardadas, fila, meios, auxilios, vinculos] = await Promise.all([db.listar(db.STORES.PESSOAS, cf), sync.itens(),
    estado.meios.length ? estado.meios : catalogo('siglas_meios_transporte.json'),
    estado.auxilios.length ? estado.auxilios : catalogo('siglas_auxilios.json'),
    Object.keys(estado.vinculos).length ? null : catalogo('siglas_vinculos.json')]);
  estado.meios = meios.slice().sort((a, b) => (a.ordem || 0) - (b.ordem || 0));
  estado.auxilios = auxilios.slice().sort((a, b) => (a.ordem || 0) - (b.ordem || 0));
  if (vinculos) {
    estado.vinculos = Object.fromEntries(vinculos.map((v) => [v.sigla, String(v.significado).split(' / ')[0].toLowerCase()]));
  }
  const eu = estado.sessao.perfil.id_pessoa;
  const pessoas = sync.aplicarFila(guardadas, fila, cf);
  estado.nomes = Object.fromEntries(pessoas.map((p) => [p.id, p.nome]));
  estado.membros = pessoas
      .filter((p) => p.id !== eu && (p.papeis || []).some((s) => s === 'VIC' || s === 'ASP'))
      .map((p) => ({id: p.id, nome: p.nome}))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  try {
    const aberto = await cofre.restaurar(cf);
    estado.d = aberto ? await lerFamiliaGuardada(cf, id) : null;
    if (!estado.d) {
      if (!navigator.onLine) {
        throw new Error(aberto ? 'Esta família ainda não foi guardada no celular. Com internet, abra a família uma vez.' :
          'Sem internet: abra a família e digite a sua senha para usar os dados guardados no celular.');
      }
      estado.d = await buscarDetalheFamilia(id, (acao, dados) => chamarComSessao(acao, dados), veRelato());
      guardarFamilia(cf, id, estado.d).catch(() => {});
    }
    const naLista = (await db.listar(db.STORES.FAMILIAS, cf)).find((f) => String(f.id) === String(id));
    estado.ultimaNaLista = naLista ? naLista.ultima_visita || '' : null; // null: a lista não está no celular
    estado.rascunho = await lerRascunho() || rascunhoNovo();
    estado.completos = {};
    completarNomes().catch(() => {});
    estado.usoTranscricao = await db.lerConfig(chaveUso(cf)).catch(() => null);
    estado.rascunho.trechos = estado.rascunho.trechos || [];
    estado.rascunho.id = estado.rascunho.id || 'V' + Date.now();
    estado.situacaoRelato = '';
    estado.limite = false;
    if (!estado.rascunho.meio) {
      estado.rascunho.meio = meioDaUltimaVisita();
    }
  } catch (erro) {
    estado.erro = erro.message;
  } finally {
    estado.carregando = false;
    desenhar();
  }
}

/** @return {!Promise<?Object>} */
async function lerRascunho() {
  const reg = await db.lerConfig(chaveRascunho(estado.cf, estado.id));
  if (!reg || !cofre.aberto(estado.cf)) {
    return null;
  }
  try {
    return {...rascunhoNovo(), ...(await cofre.decifrar(estado.cf, reg))};
  } catch (erro) {
    return null;
  }
}

/** Guarda o rascunho cifrado (sem o cofre aberto, fica só na memória até salvar). */
async function gravarRascunho() {
  clearTimeout(esperaGravar);
  if (!estado.rascunho || !cofre.aberto(estado.cf)) {
    return;
  }
  await db.salvarConfig(chaveRascunho(estado.cf, estado.id), await cofre.cifrar(estado.cf, estado.rascunho));
}

const gravarDepois = () => {
  clearTimeout(esperaGravar);
  esperaGravar = setTimeout(() => gravarRascunho().catch(() => {}), 600);
};

/** @return {?Object} A última visita realizada. */
const ultimaVisita = () => ((estado.d && estado.d.visitas) || []).find((v) => v.situacao === 'REA') || null;

/** @return {string} Meio de transporte que eu usei na última visita a esta família. */
function meioDaUltimaVisita() {
  const v = ultimaVisita();
  const eu = v && v.participantes.find((p) => p.id_pessoa === estado.sessao.perfil.id_pessoa);
  return eu ? eu.meio_transporte : '';
}

/** @param {string} t @return {string} Com ponto no fim (para a voz não emendar as frases). */
const ponto = (t) => String(t).trim().replace(/[.!?…]?$/, (f) => f || '.');

/** @param {string} id @return {string} */
const nomeDe = (id) => (id === estado.sessao.perfil.id_pessoa ? estado.sessao.perfil.nome_exibicao :
  ((estado.membros.find((m) => m.id === id) || {}).nome || 'Vicentino'));

/**
 * Texto de "Ouvir a última visita": combinados primeiro, depois o relato (decisão de 16/11/2026).
 * @param {!Object} v
 * @param {function(string): string} nome
 * @return {string}
 */
export function textoDaVisita(v, nome) {
  const quando = new Date(v.data + 'T12:00').toLocaleDateString('pt-BR', {day: 'numeric', month: 'long'});
  const quem = v.participantes.map((p) => nome(p.id_pessoa)).join(' e ');
  return ['Última visita, em ' + quando + (quem ? ', com ' + quem : '') + '.',
    v.combinados ? 'O que combinamos: ' + v.combinados + '.' : 'Nada anotado como combinado.',
    v.relato ? 'Relato: ' + v.relato : ''].filter(Boolean).join(' ');
}

/** @param {string} data "AAAA-MM-DD" @return {string} "20 de novembro" */
const diaLongo = (data) => new Date(data + 'T12:00').toLocaleDateString('pt-BR', {day: 'numeric', month: 'long'});

/**
 * As partes do resumo falado, a família primeiro (29/11/2026): quem vai pela primeira vez, acompanhando quem já
 * conhece a família, chega sabendo quem mora na casa. Depois, as 5 últimas visitas: quando, com quem, o relato e os
 * combinados. Sem CONTATOS_VER (visitante, benfeitor): só o nome, a situação e a data da última visita.
 * @return {!Array<{titulo: string, texto: string}>}
 */
/**
 * O que dizer quando não há visita guardada no celular (só ficam as dos últimos 2 meses; 30/11/2026: antes dizia
 * "primeira visita" a quem foi visitado há mais tempo).
 * @return {string}
 */
function semVisitaGuardada() {
  if (!estado.ultimaNaLista) {
    return estado.ultimaNaLista === '' ? 'Primeira visita registrada no app para esta família.' :
      'Nenhuma visita nos últimos 2 meses.';
  }
  return estado.ultimaNaLista < desdeVisitas() ? 'Última visita há mais de 2 meses.' :
    'Última visita em ' + diaLongo(estado.ultimaNaLista) + '.';
}

function montarPartes() {
  const d = estado.d;
  if (!d) {
    return [];
  }
  const f = d.familia;
  const nomeDe = (id) => estado.nomes[id] || (id === estado.sessao.perfil.id_pessoa ? estado.sessao.perfil.nome_exibicao : '');
  const situacao = NOME_DA_SITUACAO[String(f.id_status_familia || '').toUpperCase()] || '';
  const desde = dia(f.data_inicio) ? ' desde ' + diaLongo(dia(f.data_inicio)) : '';
  const visitas = (d.visitas || []).filter((v) => v.situacao === 'REA');
  if (!veRelato()) {
    return [{titulo: 'A família', texto: f.nome_referencia + (situacao ? ', ' + situacao.toLowerCase() + desde : '') + '. ' +
      (visitas[0] ? 'Última visita em ' + diaLongo(visitas[0].data) + '.' : semVisitaGuardada())}];
  }
  const moradores = (d.moradores || []).slice().sort((a, b) => (a.id_vinculo === 'TIT' ? -1 : 0) - (b.id_vinculo === 'TIT' ? -1 : 0))
      .map((m) => {
        const nome = nomeDe(m.id_pessoa) || m.nome || '';
        const vinculo = m.id_vinculo === 'TIT' ? 'responsável' : estado.vinculos[m.id_vinculo] || '';
        return nome ? nome + (vinculo ? ', ' + vinculo : '') : '';
      }).filter(Boolean);
  const partes = [{titulo: 'A família', texto: f.nome_referencia + (situacao ? ', ' + situacao.toLowerCase() + desde : '') +
    '. ' + (moradores.length ? 'Moram na casa: ' + moradores.join('; ') + '.' : '') +
    (visitas.length ? '' : ' ' + semVisitaGuardada())}];
  visitas.slice(0, 5).forEach((v, i) => {
    const quem = (v.participantes || []).map((p) => nomeDe(p.id_pessoa)).filter(Boolean).join(' e ');
    const titulo = (i === 0 ? 'Última visita' : 'Visita') + ', ' + diaLongo(v.data);
    // Os combinados primeiro; depois, só o resumo: o relato nunca é lido aqui (decisões de 30/11/2026).
    partes.push({titulo, texto: (v.combinados ? 'Combinamos: ' + ponto(v.combinados) : 'Nada anotado como combinado.') +
      (quem ? ' Com ' + quem + '.' : '') + ' ' + (v.resumo ? ponto(v.resumo) : 'Visita sem resumo.')});
  });
  return partes;
}

// O tocador se redesenha sozinho (sem redesenhar a tela, que pararia os áudios dos trechos).
resumo.eventos.addEventListener('mudou', () => {
  const el = document.getElementById('tocadorResumo');
  if (el) {
    el.outerHTML = resumo.htmlTocador();
  }
});

/**
 * A faixa fixa do alto (abaixo da barra da tela): o próximo passo, o Modo Bolso e o "?". Só na visita de agora, com
 * o deslocamento por terminar.
 */
function desenharFaixa() {
  const faixa = document.getElementById('faixaDeslocamento');
  if (!faixa) {
    return;
  }
  const r = estado.rascunho;
  const n = r ? r.toques.filter(Boolean).length : 4;
  if (!r || r.modo !== 'agora' || n === 4 || !podeRegistrar() || estado.carregando || estado.erro) {
    faixa.innerHTML = '';
    return;
  }
  faixa.innerHTML = `
    <div class="faixa-linha">
      <button type="button" class="btn-toque" data-faixa="toque">${esc(TOQUES[n])}${n ?
    // Sem o nome do passo anterior: o tutorial acha o botão pelo nome (o da Chegada não pode conter "Início").
    `<small>último passo às ${esc(hora(r.toques[n - 1]))}</small>` : ''}</button>
      <button type="button" class="btn-bolso" data-faixa="bolso">Modo Bolso</button>
      <button type="button" class="btn-ajuda-redonda" data-faixa="explica" aria-expanded="${estado.explicaAberta}"
        aria-controls="explicaBolso" aria-label="Modo Bolso: por que e como usar">?</button>
    </div>
    ${n === 3 ? '<button type="button" class="btn-link-texto faixa-ainda" data-faixa="ainda">Ainda estou na visita</button>' : ''}
    ${estado.perguntaFone ? `<div class="faixa-explica" role="alertdialog" aria-labelledby="perguntaFone">
      <h3 id="perguntaFone">Está com fone de ouvido?</h3>
      <p>No caminho, o celular lê o resumo da família. Sem fone, outras pessoas ouviriam: ele não lê.</p>
      <div class="detalhe-acoes"><button type="button" class="btn-submit" data-faixa="com-fone">Sim, com fone</button>
        <button type="button" class="btn-secundario" data-faixa="sem-fone">Não, sem fone</button>
        <button type="button" class="btn-link-texto" data-faixa="fone-cancelar">Cancelar</button></div></div>` : ''}
    ${estado.explicaAberta ? `<div class="faixa-explica" id="explicaBolso">${EXPLICA_BOLSO}
      <button type="button" class="btn-link-texto" data-faixa="explica">Fechar</button></div>` : ''}`;
  if (!faixa.dataset.ligada) {
    faixa.dataset.ligada = 'sim';
    faixa.addEventListener('click', (e) => {
      const b = e.target.closest('[data-faixa]');
      if (!b || !areaAtual || !estado.rascunho) {
        return;
      }
      if (b.dataset.faixa === 'explica') {
        estado.explicaAberta = !estado.explicaAberta;
        desenharFaixa();
      } else if (b.dataset.faixa === 'ainda') {
        aindaNaVisita();
      } else if (b.dataset.faixa === 'bolso') {
        pedirBolso();
      } else if (b.dataset.faixa === 'fone-cancelar') {
        estado.perguntaFone = false;
        desenharFaixa();
      } else if (b.dataset.faixa === 'com-fone' || b.dataset.faixa === 'sem-fone') {
        estado.perguntaFone = false;
        estado.rascunho.fone = b.dataset.faixa === 'com-fone' ? 'SIM' : 'NÃO';
        desenharFaixa();
        entrarNoBolso(false);
      } else {
        acao(areaAtual, 'toque');
      }
    });
  }
}

/**
 * "Ainda estou na visita" (01/12/2026): a Saída foi registrada sem querer. Apaga a hora e volta ao silêncio. O que foi
 * gravado depois dela pode ter pegado a família sem ela saber: oferece apagar.
 */
async function aindaNaVisita() {
  const r = estado.rascunho;
  vibrar();
  if (!r || !r.toques[2] || r.toques[3]) {
    return;
  }
  lerCampos(areaAtual);
  const depois = r.trechos.filter((t) => t.ini >= r.toques[2] && !t.transcrito);
  if (depois.length && confirm('Há áudio gravado depois da Saída, que pode ter pegado a família. Apagar esse áudio?')) {
    const ids = depois.map((t) => t.id);
    r.trechos = r.trechos.filter((t) => !ids.includes(t.id));
    await audios.apagarTrechos(estado.cf, ids).catch(() => {});
  }
  r.toques[2] = null;
  await gravarRascunho().catch(() => {});
  avisar('A Saída foi desfeita.');
  desenhar();
}

/** @return {string} "HH:MM" sugerido para o Término: o fim do último trecho gravado depois da Saída, ou agora. */
function terminoSugerido() {
  const r = estado.rascunho;
  const fins = r.trechos.map((t) => new Date(t.ini).getTime() + (t.ms || 0)).filter((f) => f > new Date(r.toques[2]).getTime());
  const d = new Date(fins.length ? Math.max(...fins) : Date.now());
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

/** O botão Modo Bolso: na ida, pergunta uma vez por visita se está com fone (o navegador não sabe dizer). */
function pedirBolso() {
  const r = estado.rascunho;
  if (veRelato() && !r.toques[1] && !r.fone) {
    vibrar();
    estado.perguntaFone = true;
    estado.explicaAberta = false;
    desenharFaixa();
    const botao = document.querySelector('[data-faixa="com-fone"]');
    if (botao) {
      botao.focus();
    }
    return;
  }
  entrarNoBolso(false);
}

/** Abre o Modo Bolso nesta visita. @param {boolean} gravar Depois da saída, já começar a gravar (botão de gravar). */
function entrarNoBolso(gravar) {
  vibrar();
  if (areaAtual) {
    lerCampos(areaAtual);
  }
  const r = estado.rascunho;
  estado.audioDecidido = false; // pode gravar mais: Salvar pergunta de novo
  modoBolso.entrar({
    faltaRoteiro: () => !r.roteiro,
    marcarRoteiro: () => {
      r.roteiro = true;
      gravarDepois();
    },
    msGravados: () => r.trechos.reduce((s, t) => s + (t.ms || 0), 0),
    avisouTempo: () => Boolean(r.aviso_tempo),
    marcarTempo: () => {
      r.aviso_tempo = true;
      gravarDepois();
    },
    cf: estado.cf,
    idFamilia: estado.id,
    lerResumo: veRelato() && r.fone === 'SIM',
    gravarAoEntrar: gravar,
    passo: () => r.toques.findIndex((t) => !t),
    registrarPasso: async (i) => {
      if (!r.toques[i]) {
        r.toques[i] = new Date().toISOString();
        await gravarRascunho().catch(() => {});
      }
    },
    aoNovoTrecho: (t) => {
      r.trechos.push({id: t.id, ini: t.ini, ms: 0, tipo: t.tipo, parte: 'relato'});
      gravarRascunho().catch(() => {});
    },
    aoAtualizarTrecho: (t) => {
      const meu = r.trechos.find((x) => x.id === t.id);
      if (meu) {
        meu.ms = t.ms;
        gravarDepois();
      }
    },
    aoSair: async () => {
      await gravarRascunho().catch(() => {});
      desenhar();
      const alvo = areaAtual && areaAtual.querySelector(r.trechos.length ? '#cartaoRelato' : '#cartaoDeslocamento');
      if (alvo) {
        alvo.scrollIntoView({block: 'start'});
      }
    },
  });
}

// Na casa da família (da Chegada à Saída, na visita de agora), o resumo não é lido em voz alta (30/11/2026).
resumo.definirSilencio(() => {
  const r = estado.rascunho;
  return Boolean(r && r.modo === 'agora' && r.toques[1] && !r.toques[2]);
});

/** O contador da transcrição (29/11/2026): {inicio, base: o texto do andamento, timer}. */
const contador = {inicio: 0, base: '', timer: 0};

/** @return {string} "12 s" desde o toque em Transcrever. */
const segundosDecorridos = () => Math.floor((Date.now() - contador.inicio) / 1000) + ' s';

/** Atualiza o botão e a mensagem com os segundos, sem redesenhar (o que pararia um áudio tocando). */
function mostrarContador() {
  if (!areaAtual) {
    return;
  }
  const botao = areaAtual.querySelector('[data-visita="transcrever"]');
  if (botao) {
    botao.textContent = '⏳ Transcrevendo… ' + segundosDecorridos();
  }
  const caixa = areaAtual.querySelector('.relato-situacao');
  if (caixa && contador.base) {
    caixa.textContent = contador.base + ' ' + segundosDecorridos();
  }
}

/** Escreve o andamento na mensagem do cartão Relato, sem redesenhar (o que pararia um áudio tocando). */
function mostrarAndamento(texto) {
  estado.situacaoRelato = texto;
  contador.base = texto;
  if (areaAtual && areaAtual.querySelector('.relato-situacao')) {
    mostrarContador();
  } else {
    mudar(areaAtual);
  }
}

/**
 * "📝 Transcrever agora" (entrega 2): os trechos que ainda não foram transcritos vão ao script do CC. O relato, os
 * combinados e o resumo entram nos campos, junto do que já estava escrito, para o vicentino revisar.
 * @param {!HTMLElement} area
 */
async function transcreverAgora(area) {
  const r = estado.rascunho;
  if (estado.transcrevendo || !r) {
    return;
  }
  if (!navigator.onLine) {
    estado.situacaoRelato = 'Sem internet agora: o áudio continua guardado. Transcreva quando houver internet.';
    mudar(area);
    return;
  }
  const faltam = r.trechos.filter((t) => !t.transcrito);
  if (!faltam.length) {
    estado.situacaoRelato = 'Todos os trechos já foram transcritos. Revise o relato e os combinados.';
    mudar(area);
    return;
  }
  estado.transcrevendo = true;
  estado.limite = false;
  estado.situacaoRelato = 'Preparando o áudio…';
  contador.inicio = Date.now();
  contador.base = estado.situacaoRelato;
  mudar(area);
  clearInterval(contador.timer);
  contador.timer = setInterval(mostrarContador, 250);
  const juntar = (atual, novo, sep) => [String(atual || '').trim(), String(novo || '').trim()].filter(Boolean).join(sep);
  const preencher = (res) => {
    r.relato = juntar(r.relato, res.relato, '\n\n');
    r.combinados = juntar(r.combinados, res.combinados, ' ');
    if (res.resumo) {
      // Com trechos transcritos antes, o resumo novo só fala dos de agora: junta, sem perder o que já havia.
      r.resumo = r.transcrito ? juntar(r.resumo, res.resumo, ' ') : res.resumo;
    }
    r.nomes_citados = [...new Set((r.nomes_citados || []).concat(res.nomes || []))];
    trocarNomesDaAta();
    res.feitos.forEach((id) => {
      const t = r.trechos.find((x) => x.id === id);
      if (t) {
        t.transcrito = true;
      }
    });
    if (res.feitos.length) {
      r.transcrito = true;
    }
  };
  try {
    const res = await transcrever({trechos: faltam, idVisita: r.id, blobDe: (id) => audios.blobDoTrecho(estado.cf, id),
      chamar: (acao, dados) => chamarComSessao(acao, dados), aoAvancar: mostrarAndamento,
      aoContar: anotarUso});
    preencher(res);
    if (r.trechos.every((t) => t.transcrito)) {
      esquecerLembrete(estado.cf, estado.id).catch(() => {});
    }
    estado.situacaoRelato = 'Transcrito' + (res.resumo ? ' e resumido' : '') + ' em ' + res.segundos + ' s. ' +
      (res.avisos.length ? res.avisos.join(' ') + ' ' : '') + 'Revise o relato, os combinados e o resumo antes de salvar.';
  } catch (erro) {
    if (erro.parcial) {
      preencher(erro.parcial);
    }
    estado.limite = /^LIMITE_/.test(erro.codigo || '');
    if (erro.codigo === 'LIMITE_DIA' && estado.usoTranscricao) {
      anotarUso({visitas_hoje: estado.usoTranscricao.limite, limite_visitas_dia: estado.usoTranscricao.limite});
    }
    estado.situacaoRelato = (erro.parcial && erro.parcial.feitos.length ? 'Parte dos trechos foi transcrita. ' : '') +
      erro.message;
  } finally {
    clearInterval(contador.timer);
    contador.base = '';
    estado.transcrevendo = false;
    await gravarRascunho().catch(() => {});
    if (estado.rascunho === r) {
      const topo = area.scrollTop;
      desenhar();
      area.scrollTop = topo;
    }
  }
}

/** "✨ Gerar resumo": o relato revisado (texto) vai ao script do CC (rota "resumir"). @param {!HTMLElement} area */
async function resumirAgora(area) {
  const r = estado.rascunho;
  if (estado.resumindo || !r) {
    return;
  }
  if (String(r.relato || '').trim().length < 20) {
    estado.situacaoRelato = 'Escreva ou transcreva o relato antes de pedir o resumo.';
    mudar(area);
    return;
  }
  if (!navigator.onLine) {
    estado.situacaoRelato = 'Sem internet agora: o resumo pode ser escrito à mão ou gerado depois.';
    mudar(area);
    return;
  }
  estado.resumindo = true;
  mudar(area);
  try {
    const resposta = await chamarComSessao('resumir', {id_visita: r.id, relato: r.relato, combinados: r.combinados,
      _esperaMs: 120000});
    r.resumo = resposta.resumo || '';
    trocarNomesDaAta();
    estado.situacaoRelato = 'Resumo gerado. Confira: é o que o celular lê na próxima ida.';
  } catch (erro) {
    estado.situacaoRelato = erro.message;
  } finally {
    estado.resumindo = false;
    await gravarRascunho().catch(() => {});
    if (estado.rascunho === r) {
      mudar(area);
    }
  }
}

/** Os áudios dos trechos, decifrados para tocar (só enquanto a tela está aberta). */
async function montarAudios() {
  const r = estado.rascunho;
  if (!r || !r.trechos.length) {
    return;
  }
  for (const t of r.trechos) {
    if (!estado.urls[t.id]) {
      const blob = await audios.blobDoTrecho(estado.cf, t.id);
      if (blob) {
        estado.urls[t.id] = URL.createObjectURL(blob);
      }
    }
    const el = areaAtual && areaAtual.querySelector(`[data-trecho="${CSS.escape(t.id)}"] audio`);
    if (el && estado.urls[t.id] && el.getAttribute('src') !== estado.urls[t.id]) {
      el.src = estado.urls[t.id];
    }
  }
}

/** Esquece os áudios da memória e, com apagar, do celular (visita salva ou descartada). @param {boolean} apagar */
async function soltarAudios(apagar) {
  Object.values(estado.urls).forEach((u) => URL.revokeObjectURL(u));
  estado.urls = {};
  const r = estado.rascunho;
  if (apagar && r && r.trechos.length) {
    await audios.apagarTrechos(estado.cf, r.trechos.map((t) => t.id)).catch(() => {});
  }
}

// ---------------------------------------------------------------------------
// Desenho
// ---------------------------------------------------------------------------

function desenhar() {
  const area = areaAtual;
  const [base, idNaRota, outro] = location.hash.split('/');
  if (!area || base !== '#visita' || outro !== undefined || decodeURIComponent(idNaRota || '') !== estado.id) {
    return;
  }
  const nome = estado.d ? estado.d.familia.nome_referencia : 'Família';
  definirBarra({titulo: 'Visita · ' + nome, voltar: estado.voltarPara || '#familias/' + encodeURIComponent(estado.id)});
  let corpo;
  if (estado.carregando) {
    corpo = `<p class="tela-texto">Buscando os dados${CARD_BAIXANDO}</p>`;
  } else if (estado.erro) {
    corpo = `<p class="feedback-msg erro">${esc(estado.erro)}</p>
      <a class="btn-secundario btn-link" href="#familias/${encodeURIComponent(estado.id)}">Voltar para a família</a>`;
  } else if (!podeRegistrar()) {
    corpo = '<p class="tela-texto">Seu papel na conferência não registra visitas.</p>';
  } else {
    resumo.definirPartes(nome, montarPartes());
    corpo = formulario();
  }
  area.innerHTML = `<div class="tela-pessoas tela-detalhe tela-visita">${corpo}</div>`;
  desenharFaixa();
  ligarEventos(area);
  montarAudios().catch(() => {});
}

/** @return {string} HTML */
function formulario() {
  const r = estado.rascunho;
  const ultima = ultimaVisita();
  return `
    <section class="md-card detalhe-secao">
      <h2 class="detalhe-titulo">Antes de bater na porta</h2>
      <div class="visita-antes">
        ${botaoRegra('oracao_visita', 'Oração antes da visita', {titulo: 'Oração antes da visita', classe: 'origem-grande'})}
      </div>
      <p class="detalhe-nota">${veRelato() ? 'A família e as últimas visitas, para chegar com tudo fresco na memória. No ' +
        'Modo Bolso, o celular lê no fone.' : (ultima ? 'Última visita em ' + esc(diaCurto(ultima.data)) + '.' :
    esc(semVisitaGuardada()))}</p>
      ${resumo.htmlTocador()}
      <p class="origens">${botaoRegraCurto('oracao_antes')}</p>
    </section>
    ${r.modo === 'agora' ? cartaoToques() : cartaoPassada()}
    <section class="md-card detalhe-secao">
      <h2 class="detalhe-titulo">Dupla</h2>
      <p class="tela-texto">${esc(estado.sessao.perfil.nome_exibicao)} (você) registra. Com quem você foi?</p>
      ${estado.membros.length ? `<div class="visita-chips" role="group" aria-label="Quem foi junto">
        ${estado.membros.map((m) => `<button type="button" class="chip-escolha" data-parceiro="${esc(m.id)}"
          aria-pressed="${r.parceiros.includes(m.id)}">${r.parceiros.includes(m.id) ? '✓ ' : ''}${esc(m.nome)}</button>`).join('')}
      </div>` : '<p class="detalhe-nota">Nenhum outro vicentino ou aspirante na lista desta conferência.</p>'}
      ${r.parceiros.length ? '' : '<p class="detalhe-nota">A Regra pede a visita de preferência em dupla.</p>'}
      <p class="origens">${botaoRegraCurto('visita_semanal')}${botaoCombinado('dupla_registra')}</p>
    </section>
    <section class="md-card detalhe-secao" id="cartaoRelato">
      <h2 class="detalhe-titulo">Relato da visita</h2>
      ${r.modo === 'agora' && r.toques[SAIDA] ? `<button type="button" class="btn-submit bolso-botao" data-visita="bolso">🎙️ ${
  r.trechos.length ? 'Continuar gravando no Modo Bolso' : 'Gravar no Modo Bolso'}</button>` : ''}
      ${r.trechos.length ? `<ul class="trechos">${r.trechos.map(cartaoTrecho).join('')}</ul>
      ${temTranscricao() ? `<button type="button" class="btn-submit bolso-botao" data-visita="transcrever"${
  estado.transcrevendo ? ' disabled' : ''}>${estado.transcrevendo ? '⏳ Transcrevendo… ' + segundosDecorridos() :
    '📝 Transcrever agora'}</button>
      ${textoRestantes() ? `<p class="detalhe-nota">${esc(textoRestantes())}</p>` : ''}
      <p class="detalhe-nota">Com internet, o Conselho Central transcreve o áudio (pelo Gemini, do Google) e devolve o
        relato, os combinados e um resumo para você revisar. Nada fica guardado lá.</p>` :
    '<p class="detalhe-nota">Ouça os trechos e escreva (ou dite) o relato e os combinados.</p>'}
      ${estado.limite ? `<div class="detalhe-acoes"><button type="button" class="btn-secundario" data-visita="amanha">
        Transcrever amanhã</button><button type="button" class="btn-secundario" data-visita="digitar">Digitar agora</button>
        </div>` : ''}
      <p class="detalhe-nota">O áudio fica só neste celular, protegido pela sua senha, e sai dele quando a visita chega à
        planilha (ou quando você a descarta).</p>` : ''}
      ${estado.situacaoRelato ? `<p class="relato-situacao" role="status">${esc(estado.situacaoRelato)}</p>` : ''}
      <div class="form-grupo resumo-destaque"><label class="form-label" for="vis_resumo">Resumo da visita, para a ata</label>
        <textarea id="vis_resumo" class="form-input form-textarea" rows="5" maxlength="700" aria-describedby="nomesConferir"
          placeholder="Três ou quatro frases: como a família está, o que fizeram e do que ela precisa.">${esc(r.resumo || '')}</textarea>
        <p class="nomes-conferir" id="nomesConferir" role="status">${htmlNomesAConferir()}</p>
        <p class="detalhe-nota">Será lido na reunião e registrado na ata: deixe doença, violência e dívida só no relato. Sem
          resumo, dá para salvar, e o secretário escreve na reunião. O celular também lê o resumo na próxima ida.</p>
        ${temTranscricao() ? `<button type="button" class="btn-secundario" data-visita="resumir"${estado.resumindo ?
    ' disabled' : ''}>${estado.resumindo ? '⏳ Resumindo…' : r.resumo ? '✨ Gerar o resumo de novo' : '✨ Gerar resumo'}</button>` : ''}
        ${String(r.resumo || '').trim() ? '<button type="button" class="btn-secundario" data-visita="ouvir-resumo">🔊 Ouvir o resumo</button>' : ''}
      </div>
      <div class="form-grupo"><label class="form-label" for="vis_combinados">O que combinamos</label>
        <input id="vis_combinados" class="form-input" maxlength="500" autocomplete="off" value="${esc(r.combinados)}"
          placeholder="Ex.: levar a lista de vagas na próxima visita">
        <p class="detalhe-nota">Na próxima visita, o resumo de "Antes de bater na porta" lê isto.</p></div>
      <label class="form-label" for="vis_relato">Relato</label>
      <p class="detalhe-nota">Toque no campo e depois em Falar para ditar. Fica protegido: só os vicentinos da
        conferência leem.</p>
      <textarea id="vis_relato" class="form-input form-textarea" rows="6" maxlength="5000"
        placeholder="Como foi a visita? O que a família contou?">${esc(r.relato)}</textarea>
      <p class="origens">${botaoRegraCurto('sigilo')}</p>
    </section>
    <section class="md-card detalhe-secao">
      <h2 class="detalhe-titulo">Auxílios entregues</h2>
      ${r.auxilios.map((a, i) => linhaAuxilio(a, i)).join('')}
      <button type="button" class="btn-secundario" data-visita="auxilio">+ Adicionar auxílio</button>
    </section>
    <section class="md-card detalhe-secao">
      <h2 class="detalhe-titulo">Fé</h2>
      ${simNao('rezou', 'Rezamos juntos?', r.rezou)}
      ${simNao('falou_de_fe', 'Falamos de fé?', r.falou_de_fe)}
      <p class="origens">${botaoRegraCurto('visita_espiritual')}</p>
    </section>
    <section class="md-card detalhe-secao">
      <h2 class="detalhe-titulo">Como a família está <span class="detalhe-nota">(opcional)</span></h2>
      ${DOMINIOS_OMS.map((c) => `
        <fieldset class="form-conjunto visita-oms"><legend class="form-label">${esc(NOMES_OMS[c])}</legend>
          <div class="visita-rostos">${ROSTOS.map(([rosto, texto], i) => `
            <label class="visita-rosto"><input type="radio" name="oms_${c}" value="${i + 1}"${r.oms[c] === i + 1 ? ' checked' : ''}>
              <span aria-hidden="true">${rosto}</span><span class="visualmente-oculto">${esc(texto)}</span></label>`).join('')}
          </div></fieldset>`).join('')}
      ${Object.keys(r.oms).length ? '<button type="button" class="btn-secundario" data-visita="limpar-oms">Limpar a avaliação</button>' :
    '<p class="detalhe-nota">Pode pular: a visita fica "sem avaliação".</p>'}
    </section>
    <p class="feedback-msg" id="msgVisita" role="status"></p>
    ${estado.escolhaAudio && r.trechos.some((t) => !t.transcrito) ? `<section class="md-card detalhe-secao" id="escolhaAudio"
      role="alert"><p class="tela-texto">Há áudio gravado que ainda não foi transcrito. Se salvar agora, ele sai do
      celular quando a visita chegar à planilha, e não dá mais para transcrever.</p>
      <div class="detalhe-acoes">
        ${temTranscricao() ? '<button type="button" class="btn-submit" data-visita="escolha-transcrever">Transcrever</button>' : ''}
        <button type="button" class="btn-secundario" data-visita="escolha-guardar">Guardar para amanhã</button>
        <button type="button" class="btn-secundario" data-visita="escolha-sem-audio">Salvar sem o áudio</button>
      </div></section>` : ''}
    ${estado.perguntaTermino ? `<section class="md-card detalhe-secao" id="perguntaTermino" role="alert">
      <p class="tela-texto">Faltou registrar o Término. A que horas você chegou em casa ou no trabalho, mais ou menos?</p>
      <div class="form-grupo"><label class="form-label" for="vis_termino">Hora do término</label>
        <input id="vis_termino" class="form-input" type="time" value="${esc(terminoSugerido())}"></div>
      <div class="detalhe-acoes">
        <button type="button" class="btn-submit" data-visita="termino-hora">Salvar com esta hora</button>
        <button type="button" class="btn-secundario" data-visita="termino-sem">Salvar sem o término</button>
      </div></section>` : ''}
    <div class="detalhe-acoes visita-salvar">
      <button type="button" class="btn-submit" data-visita="salvar"${estado.salvando ? ' disabled' : ''}>Salvar a visita</button>
      <button type="button" class="btn-secundario" data-visita="descartar">Descartar esta visita</button>
    </div>`;
}

/** @return {string} HTML do cartão dos 4 toques. */
function cartaoToques() {
  const r = estado.rascunho;
  const n = r.toques.filter(Boolean).length;
  const proximo = r.toques.findIndex((t) => !t);
  const ultimo = proximo > 0 ? r.toques[proximo - 1] : null;
  const esqueceu = proximo > 0 && ultimo && Date.now() - new Date(ultimo).getTime() > HORAS_PARA_PERGUNTAR * 3600000;
  // O botão do próximo passo fica na faixa fixa do alto (desenharFaixa), com o Modo Bolso e o "?".
  return `
    <section class="md-card detalhe-secao" id="cartaoDeslocamento">
      <h2 class="detalhe-titulo">Deslocamento</h2>
      ${esqueceu ? `<div class="visita-esqueceu" role="alert">
        <p class="tela-texto">O último toque foi "${esc(TOQUES[proximo - 1])}", às ${esc(hora(ultimo))}. Esqueceu de
          tocar "${esc(TOQUES[proximo])}"? Que horas foi, mais ou menos?</p>
        <div class="form-grupo"><label class="form-label" for="vis_hora_esquecida">Hora aproximada</label>
          <input id="vis_hora_esquecida" class="form-input" type="time"></div>
        <button type="button" class="btn-secundario" data-visita="hora-esquecida">Guardar esta hora</button>
      </div>` : ''}
      ${n === 4 ? '<button type="button" class="btn-toque completo" disabled>✓ Deslocamento completo</button>' : ''}
      <ol class="visita-horarios">${TOQUES_CURTOS.map((t, i) => `
        <li class="${r.toques[i] ? 'feito' : ''}"><span>${esc(t)}</span> <strong>${r.toques[i] ? esc(hora(r.toques[i])) : '—'}</strong></li>`).join('')}
      </ol>
      ${r.fone && !r.toques[1] ? `<p class="detalhe-nota">${r.fone === 'SIM' ? 'Com fone: o Modo Bolso lê o resumo na ida.' :
    'Sem fone: o Modo Bolso não lê o resumo.'} <button type="button" class="btn-link-texto" data-visita="mudar-fone">
        Mudar</button></p>` : ''}
      ${n ? '<button type="button" class="btn-link-texto" data-visita="desfazer-toque">Desfazer o último</button>' : ''}
      <fieldset class="form-conjunto"><legend class="form-label">Vou de</legend>
        <div class="visita-chips">${estado.meios.map((m) => `
          <button type="button" class="chip-escolha" data-meio="${esc(m.sigla)}" aria-pressed="${r.meio === m.sigla}">
            <span aria-hidden="true">${esc(m.icone || '')}</span> ${esc(m.significado)}</button>`).join('')}
        </div></fieldset>
      <button type="button" class="btn-link-texto" data-visita="passada">Registrar uma visita que já aconteceu</button>
    </section>`;
}

/** @return {string} HTML do cartão da visita já feita (sem os toques). */
function cartaoPassada() {
  const r = estado.rascunho;
  return `
    <section class="md-card detalhe-secao">
      <h2 class="detalhe-titulo">Quando foi</h2>
      <div class="form-grupo"><label class="form-label" for="vis_data">Data da visita</label>
        <input id="vis_data" class="form-input" type="date" max="${hojeLocal()}" value="${esc(r.data)}"></div>
      <div class="form-grupo"><label class="form-label" for="vis_chegada">Hora em que chegou (opcional)</label>
        <input id="vis_chegada" class="form-input" type="time" value="${esc(r.chegada)}"></div>
      <div class="form-grupo"><label class="form-label" for="vis_duracao">Quanto tempo ficou, em minutos (opcional)</label>
        <input id="vis_duracao" class="form-input" type="number" inputmode="numeric" min="1" max="600" value="${esc(r.duracao)}"></div>
      <button type="button" class="btn-link-texto" data-visita="agora">Voltar para os toques (visita de agora)</button>
    </section>`;
}

/** @param {number} ms @return {string} "1:05" */
const minSeg = (ms) => {
  const s = Math.round((ms || 0) / 1000);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};

/** Um trecho gravado no Modo Bolso: ouvir, marcar como relato ou combinados, excluir. @return {string} HTML */
function cartaoTrecho(t, i) {
  return `<li class="trecho" data-trecho="${esc(t.id)}">
    <div class="trecho-topo"><span>Trecho ${i + 1}</span><span>${esc(minSeg(t.ms))} · ${esc(hora(t.ini))}</span></div>
    <audio controls preload="metadata"></audio>
    <div class="trecho-acoes">
      <button type="button" class="chip-escolha" data-trecho-parte="relato" aria-pressed="${t.parte !== 'combinados'}">${
  t.parte !== 'combinados' ? '✓ ' : ''}Relato</button>
      <button type="button" class="chip-escolha" data-trecho-parte="combinados" aria-pressed="${t.parte === 'combinados'}">${
  t.parte === 'combinados' ? '✓ ' : ''}Combinados</button>
      <button type="button" class="trecho-excluir" data-trecho-excluir>Excluir</button>
    </div></li>`;
}

/** @param {!Object} a @param {number} i @return {string} HTML */
function linhaAuxilio(a, i) {
  return `
    <div class="visita-auxilio">
      <label class="visualmente-oculto" for="vis_aux_tipo_${i}">Auxílio</label>
      <select id="vis_aux_tipo_${i}" class="form-select" data-aux-tipo="${i}">
        ${estado.auxilios.map((s) => `<option value="${esc(s.sigla)}"${s.sigla === a.tipo ? ' selected' : ''}>${
  esc((s.icone ? s.icone + ' ' : '') + s.significado)}</option>`).join('')}
      </select>
      <label class="visualmente-oculto" for="vis_aux_qtd_${i}">Quantidade</label>
      <input id="vis_aux_qtd_${i}" class="form-input visita-qtd" type="number" inputmode="numeric" min="1" max="99"
        value="${esc(a.quantidade)}" data-aux-qtd="${i}">
      <span class="detalhe-nota">${esc(unidadeDe(a.tipo))}</span>
      <button type="button" class="btn-secundario" data-aux-remover="${i}" aria-label="Tirar este auxílio">✕</button>
    </div>`;
}

/** @param {string} sigla @return {string} */
const unidadeDe = (sigla) => ((estado.auxilios.find((s) => s.sigla === sigla) || {}).unidade_padrao || '');

/** @param {string} campo @param {string} pergunta @param {string} valor @return {string} HTML */
function simNao(campo, pergunta, valor) {
  return `
    <fieldset class="form-conjunto visita-simnao"><legend class="form-label">${esc(pergunta)}</legend>
      <div class="visita-chips">
        ${['SIM', 'NÃO'].map((v) => `<button type="button" class="chip-escolha" data-simnao="${campo}" data-valor="${v}"
          aria-pressed="${valor === v}">${valor === v ? '✓ ' : ''}${v === 'SIM' ? 'Sim' : 'Não'}</button>`).join('')}
      </div></fieldset>`;
}

// ---------------------------------------------------------------------------
// Eventos
// ---------------------------------------------------------------------------

/** Lê os campos de texto para o rascunho (sem redesenhar). @param {!HTMLElement} area */
function lerCampos(area) {
  const r = estado.rascunho;
  const v = (id) => {
    const c = area.querySelector('#' + id);
    return c ? c.value : undefined;
  };
  const relato = area.querySelector('#vis_relato');
  if (relato) {
    r.relato = relato.value;
    r.relato_voz = r.relato_voz || relato.dataset.ditado === 'sim';
  }
  ['combinados', 'resumo', 'data', 'chegada', 'duracao'].forEach((c) => {
    const valor = v('vis_' + c);
    if (valor !== undefined) {
      r[c] = valor;
    }
  });
  r.auxilios.forEach((a, i) => {
    const tipo = v('vis_aux_tipo_' + i);
    const qtd = v('vis_aux_qtd_' + i);
    if (tipo !== undefined) {
      a.tipo = tipo;
    }
    if (qtd !== undefined) {
      a.quantidade = qtd;
    }
  });
  DOMINIOS_OMS.forEach((c) => {
    const marcado = area.querySelector(`input[name="oms_${c}"]:checked`);
    if (marcado) {
      r.oms[c] = Number(marcado.value);
    }
  });
}

/** Lê os campos, guarda e redesenha, sem perder a posição da tela. @param {!HTMLElement} area */
function mudar(area) {
  lerCampos(area);
  gravarDepois();
  const topo = area.scrollTop;
  desenhar();
  area.scrollTop = topo;
}

/** @param {!HTMLElement} area */
function ligarEventos(area) {
  if (!estado.rascunho) {
    return;
  }
  const r = estado.rascunho;
  // Os nomes da ata: o aviso acompanha o que se escreve; ao sair do campo, o nome completo vira o de exibição.
  ['resumo', 'combinados'].forEach((campo) => {
    const c = area.querySelector('#vis_' + campo);
    if (c) {
      c.addEventListener('input', () => {
        r[campo] = c.value;
        mostrarNomesAConferir();
      });
      c.addEventListener('change', () => {
        r[campo] = c.value;
        const t = trocarNomes(c.value, pessoasDaVisita());
        if (t.trocas.length) {
          r[campo] = t.texto;
          c.value = t.texto;
          avisar('Na ata: ' + t.trocas.map((x) => x.de + ' → ' + x.para).join(', ') + '.');
        }
        mostrarNomesAConferir();
      });
    }
  });
  // No contêiner da tela (refeito a cada desenho): os ouvintes não se acumulam nem pegam outras telas.
  const tela = area.querySelector('.tela-visita');
  tela.addEventListener('input', () => {
    lerCampos(area);
    gravarDepois();
  });
  tela.addEventListener('change', (e) => {
    lerCampos(area);
    gravarDepois();
    if (e.target.matches('[data-aux-tipo]')) {
      mudar(area); // a unidade muda com o tipo
    }
  });
  area.querySelectorAll('[data-parceiro]').forEach((b) => b.addEventListener('click', () => {
    vibrar();
    const id = b.dataset.parceiro;
    r.parceiros = r.parceiros.includes(id) ? r.parceiros.filter((x) => x !== id) : r.parceiros.concat(id);
    mudar(area);
  }));
  area.querySelectorAll('[data-meio]').forEach((b) => b.addEventListener('click', () => {
    vibrar();
    r.meio = r.meio === b.dataset.meio ? '' : b.dataset.meio;
    mudar(area);
  }));
  area.querySelectorAll('[data-simnao]').forEach((b) => b.addEventListener('click', () => {
    vibrar();
    const campo = b.dataset.simnao;
    r[campo] = r[campo] === b.dataset.valor ? '' : b.dataset.valor;
    mudar(area);
  }));
  area.querySelectorAll('[data-aux-remover]').forEach((b) => b.addEventListener('click', () => {
    vibrar();
    lerCampos(area);
    r.auxilios.splice(Number(b.dataset.auxRemover), 1);
    mudar(area);
  }));
  area.querySelectorAll('[data-visita]').forEach((b) => b.addEventListener('click', () => acao(area, b.dataset.visita)));
  // O tocador do resumo: os botões são refeitos pelo próprio tocador, então o toque é pego no contêiner.
  tela.addEventListener('click', (e) => {
    const b = e.target.closest('[data-leitor]');
    if (b) {
      vibrar();
      resumo.tocarBotao(b.dataset.leitor);
    }
  });
  area.querySelectorAll('[data-trecho-parte]').forEach((b) => b.addEventListener('click', () => {
    vibrar();
    const t = r.trechos.find((x) => x.id === b.closest('[data-trecho]').dataset.trecho);
    if (t) {
      t.parte = b.dataset.trechoParte;
      mudar(area);
    }
  }));
  area.querySelectorAll('[data-trecho-excluir]').forEach((b) => b.addEventListener('click', async () => {
    const id = b.closest('[data-trecho]').dataset.trecho;
    const i = r.trechos.findIndex((x) => x.id === id);
    if (i < 0 || !confirm('Excluir o trecho ' + (i + 1) + '? O áudio sai do celular e não pode ser recuperado.')) {
      return;
    }
    lerCampos(area);
    r.trechos.splice(i, 1);
    if (estado.urls[id]) {
      URL.revokeObjectURL(estado.urls[id]);
      delete estado.urls[id];
    }
    await audios.apagarTrechos(estado.cf, [id]).catch(() => {});
    avisar('Trecho excluído.');
    mudar(area);
  }));
}

/** @param {!HTMLElement} area @param {string} qual */
async function acao(area, qual) {
  const r = estado.rascunho;
  vibrar();
  lerCampos(area);
  if (qual === 'toque') {
    const i = r.toques.findIndex((t) => !t);
    if (i < 0) {
      return;
    }
    r.toques[i] = new Date().toISOString();
    if (i === 1) {
      resumo.pausar(); // chegou: silêncio
    }
    vibrar(80);
    await gravarRascunho().catch(() => {});
    avisar('✓ ' + TOQUES[i] + ', às ' + hora(r.toques[i]) + '.');
    mudar(area);
    return;
  }
  if (qual === 'desfazer-toque') {
    const i = r.toques.findIndex((t) => !t);
    r.toques[(i < 0 ? 4 : i) - 1] = null;
    mudar(area);
    return;
  }
  if (qual === 'mudar-fone') {
    r.fone = r.fone === 'SIM' ? 'NÃO' : 'SIM';
    mudar(area);
    return;
  }
  if (qual === 'hora-esquecida') {
    const campo = area.querySelector('#vis_hora_esquecida');
    const i = r.toques.findIndex((t) => !t);
    if (!campo.value || i < 1) {
      campo.focus();
      return;
    }
    const [h, m] = campo.value.split(':').map(Number);
    const base = new Date(r.toques[i - 1]);
    const quando = new Date(base.getFullYear(), base.getMonth(), base.getDate(), h, m);
    if (quando < base) {
      quando.setDate(quando.getDate() + 1); // passou da meia-noite
    }
    r.toques[i] = quando.toISOString();
    mudar(area);
    return;
  }
  if (qual === 'passada' || qual === 'agora') {
    r.modo = qual;
    mudar(area);
    return;
  }
  if (qual === 'auxilio') {
    r.auxilios.push({tipo: (estado.auxilios[0] || {}).sigla || '', quantidade: 1});
    mudar(area);
    return;
  }
  if (qual === 'limpar-oms') {
    r.oms = {};
    mudar(area);
    return;
  }
  if (qual === 'ouvir-resumo') {
    lerEmVozAlta(String(r.resumo || '').trim());
    return;
  }
  if (qual === 'ouvir') {
    const v = ultimaVisita();
    if (v) {
      lerEmVozAlta(textoDaVisita(v, nomeDe));
    }
    return;
  }
  if (qual === 'bolso') {
    entrarNoBolso(true);
    return;
  }
  if (qual === 'transcrever') {
    transcreverAgora(area);
    return;
  }
  if (qual === 'resumir') {
    resumirAgora(area);
    return;
  }
  if (qual === 'amanha' || qual === 'digitar') {
    if (qual === 'amanha') {
      lembrarDepois(estado.cf, estado.id).catch(() => {});
    }
    estado.limite = false;
    estado.situacaoRelato = qual === 'amanha' ? 'Fica para amanhã: o áudio continua guardado no celular. Amanhã, toque ' +
      'em Transcrever agora.' : 'Ouça os trechos e escreva o relato (ou dite pelo Falar).';
    mudar(area);
    if (qual === 'digitar') {
      const campo = area.querySelector('#vis_relato');
      if (campo) {
        campo.focus();
      }
    }
    return;
  }
  if (qual === 'descartar') {
    if (!confirm('Descartar esta visita? O que foi preenchido aqui se perde' + (r.trechos.length ?
      ', inclusive o áudio gravado.' : '.'))) {
      return;
    }
    clearTimeout(esperaGravar);
    await soltarAudios(true);
    await esquecerLembrete(estado.cf, estado.id).catch(() => {});
    await db.apagarConfig(chaveRascunho(estado.cf, estado.id));
    estado.rascunho = null;
    voltar('#familias/' + encodeURIComponent(estado.id));
    return;
  }
  if (qual === 'salvar') {
    seguirSalvando(area);
    return;
  }
  if (qual === 'escolha-transcrever') {
    estado.escolhaAudio = false;
    mudar(area);
    const cartao = area.querySelector('#cartaoRelato');
    if (cartao) {
      cartao.scrollIntoView({block: 'start'});
    }
    transcreverAgora(area);
    return;
  }
  if (qual === 'escolha-guardar') {
    if (!cofre.aberto(estado.cf)) {
      avisar('Não deu para guardar: os dados não estão abertos no celular.');
      return;
    }
    try {
      await gravarRascunho();
    } catch (erro) {
      avisar('Não deu para guardar no celular: ' + erro.message);
      return;
    }
    estado.escolhaAudio = false;
    await lembrarDepois(estado.cf, estado.id).catch(() => {});
    avisar('Visita e áudio guardados no celular. Amanhã o app lembra.');
    voltar('#familias/' + encodeURIComponent(estado.id));
    return;
  }
  if (qual === 'escolha-sem-audio') {
    estado.audioDecidido = true;
    estado.escolhaAudio = false;
    seguirSalvando(area);
    return;
  }
  if (qual === 'termino-hora' || qual === 'termino-sem') {
    const campo = area.querySelector('#vis_termino');
    if (qual === 'termino-hora') {
      if (!campo.value) {
        campo.focus();
        return;
      }
      const [h, m] = campo.value.split(':').map(Number);
      const saida = new Date(r.toques[2]);
      const quando = new Date(saida.getFullYear(), saida.getMonth(), saida.getDate(), h, m);
      saida.setSeconds(0, 0);
      if (quando < saida) {
        quando.setDate(quando.getDate() + 1); // passou da meia-noite
      }
      r.toques[3] = quando.toISOString();
    }
    estado.terminoDecidido = true;
    estado.perguntaTermino = false;
    mudar(area);
    seguirSalvando(area);
  }
}

// ---------------------------------------------------------------------------
// Salvar
// ---------------------------------------------------------------------------

/**
 * Monta as operações da visita (um item só na fila).
 * @param {!Object} r Rascunho.
 * @param {{id_familia: string, eu: string, tmp: string}} ctx
 * @return {{operacoes: !Array<!Object>, visita: !Object}} Rejeita (lança) com a mensagem do que falta.
 */
export function montarOperacoes(r, ctx) {
  const falta = (texto) => {
    throw new Error(texto);
  };
  if (!String(r.relato || '').trim()) {
    falta('Escreva ou dite o relato da visita.');
  }
  let data;
  let horas = ['', '', '', ''];
  let chegada;
  let duracao;
  const hhmm = (iso) => {
    if (!iso) {
      return '';
    }
    const d = new Date(iso);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  };
  if (r.modo === 'agora') {
    if (!r.toques[1] || !r.toques[2]) {
      falta('Toque em "' + (r.toques[1] ? TOQUES[2] : TOQUES[1]) + '", ou use "Registrar uma visita que já aconteceu".');
    }
    const t = r.toques.map((x) => (x ? new Date(x) : null));
    const d = t[1];
    data = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    horas = r.toques.map(hhmm);
    chegada = horas[1];
    duracao = Math.max(1, Math.round((t[2] - t[1]) / 60000));
  } else {
    data = String(r.data || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) {
      falta('Escolha a data da visita.');
    }
    if (data > hojeLocal()) {
      falta('A data da visita não pode ser depois de hoje.');
    }
    chegada = String(r.chegada || '');
    duracao = Number(r.duracao) || '';
    if (duracao !== '' && (duracao < 1 || duracao > 600)) {
      falta('O tempo da visita vai de 1 a 600 minutos.');
    }
  }
  // relato_origem: BOLSO quando o relato veio da transcrição do áudio do Modo Bolso (29/11/2026).
  const dados = {id_familia: ctx.id_familia, id_status_visita: 'REA', data_visita: data,
    relato: String(r.relato).trim(), relato_origem: r.transcrito ? 'BOLSO' : r.relato_voz ? 'VOZ' : 'TECLADO'};
  if (String(r.resumo || '').trim()) {
    dados.resumo = String(r.resumo).trim();
  }
  if (chegada) {
    dados.hora_visita = chegada;
  }
  if (duracao) {
    dados.duracao_minutos = duracao;
  }
  if (String(r.combinados || '').trim()) {
    dados.combinados = String(r.combinados).trim();
  }
  ['rezou', 'falou_de_fe'].forEach((c) => {
    if (r[c]) {
      dados[c] = r[c];
    }
  });
  Object.keys(r.oms || {}).forEach((c) => {
    dados['oms_' + c] = r.oms[c];
  });
  const dupla = [ctx.eu].concat(r.parceiros || []);
  const operacoes = [{acao: 'inserir', aba: 'visitas', temp_uuid: ctx.tmp, dados}];
  dupla.forEach((id) => {
    const p = {id_visita: ctx.tmp, id_pessoa: id};
    // Um registra pelos dois: os horários e o meio do parceiro vêm iguais (decisão de 14/11/2026).
    COLUNAS_TOQUES.forEach((c, i) => {
      if (horas[i]) {
        p[c] = horas[i];
      }
    });
    if (r.modo === 'agora' && r.meio) {
      p.meio_transporte = r.meio;
    }
    operacoes.push({acao: 'inserir', aba: 'visitas_participantes', dados: p});
  });
  const auxilios = (r.auxilios || []).filter((a) => a.tipo);
  auxilios.forEach((a) => {
    const q = Number(a.quantidade) || 1;
    if (q < 1 || q > 99) {
      falta('A quantidade do auxílio vai de 1 a 99.');
    }
    operacoes.push({acao: 'inserir', aba: 'visitas_auxilios', dados: {id_visita: ctx.tmp, id_familia: ctx.id_familia,
      id_tipo_auxilio: a.tipo, quantidade: q, unidade_medida: a.unidade || '', data_entrega: data}});
  });
  const visita = {id: ctx.tmp, data, situacao: 'REA', duracao: Number(duracao) || 0, relato: dados.relato,
    combinados: dados.combinados || '', resumo: dados.resumo || '', rezou: r.rezou || '', falou_de_fe: r.falou_de_fe || '', oms: {...(r.oms || {})},
    participantes: dupla.map((id) => ({id_pessoa: id, meio_transporte: r.modo === 'agora' ? r.meio || '' : ''})),
    auxilios: auxilios.map((a) => ({tipo: a.tipo, quantidade: Number(a.quantidade) || 1, unidade: a.unidade || ''}))};
  return {operacoes, visita};
}

/**
 * Salvar, passo a passo: o áudio que ainda não virou texto (salvar o apagaria depois da confirmação), o Término que
 * faltou e, por fim, a visita.
 * @param {!HTMLElement} area
 */
function seguirSalvando(area) {
  const r = estado.rascunho;
  const perguntar = (qual, id) => {
    estado[qual] = true;
    mudar(area);
    const caixa = area.querySelector('#' + id);
    if (caixa) {
      caixa.scrollIntoView({block: 'center'});
    }
  };
  estado.perguntaTermino = false;
  if (!estado.audioDecidido && r.trechos.some((t) => !t.transcrito)) {
    perguntar('escolhaAudio', 'escolhaAudio');
    return;
  }
  if (!estado.terminoDecidido && r.modo === 'agora' && r.toques[1] && r.toques[2] && !r.toques[3]) {
    perguntar('perguntaTermino', 'perguntaTermino');
    return;
  }
  mudar(area);
  salvar(area);
}

/** @param {!HTMLElement} area */
async function salvar(area) {
  const msg = area.querySelector('#msgVisita');
  const r = estado.rascunho;
  r.auxilios.forEach((a) => {
    a.unidade = unidadeDe(a.tipo);
  });
  trocarNomesDaAta();
  let montado;
  try {
    montado = montarOperacoes(r, {id_familia: estado.id, eu: estado.sessao.perfil.id_pessoa, tmp: sync.novoProvisorio()});
  } catch (falta) {
    msg.textContent = falta.message;
    msg.className = 'feedback-msg erro';
    msg.scrollIntoView({block: 'center'});
    return;
  }
  estado.salvando = true;
  const nome = estado.d.familia.nome_referencia;
  try {
    await sync.enfileirar({conferencia: estado.cf, url_api: estado.sessao.url_api, tipo: 'visita', id_pessoa: estado.id,
      descricao: 'Visita à ' + nome + ' (' + diaCurto(montado.visita.data) + ')', operacoes: montado.operacoes,
      efeito_familia: {id: estado.id, ultima_visita: montado.visita.data}, efeito_visita: montado.visita});
  } catch (falha) {
    estado.salvando = false;
    msg.textContent = 'Não deu para guardar no celular: ' + falha.message;
    msg.className = 'feedback-msg erro';
    return;
  }
  clearTimeout(esperaGravar);
  // Entrega 3: o áudio do Modo Bolso só sai do celular quando a planilha confirmar a visita (js/core/audios.js).
  await audios.aguardarConfirmacao(estado.cf, montado.visita.id, r.trechos.map((t) => t.id)).catch(() => {});
  await soltarAudios(false);
  await db.apagarConfig(chaveRascunho(estado.cf, estado.id)).catch(() => {});
  await esquecerLembrete(estado.cf, estado.id).catch(() => {});
  const d = {...estado.d, visitas: [montado.visita].concat(estado.d.visitas || [])};
  await guardarFamilia(estado.cf, estado.id, d).catch(() => {});
  estado.rascunho = null;
  avisar('✓ Visita à ' + nome + ' salva.' + (navigator.onLine ? '' :
    ' Guardada no celular: vai para a nuvem quando houver internet.'));
  voltar('#familias/' + encodeURIComponent(estado.id));
}

/** @return {string} */
function textoParaOuvir() {
  if (!estado.rascunho || !estado.d) {
    return 'Visita. Buscando os dados da família.';
  }
  const r = estado.rascunho;
  const i = r.toques.findIndex((t) => !t);
  return 'Visita à ' + estado.d.familia.nome_referencia + '. ' + (r.modo === 'agora' ? (i < 0 ?
    'Deslocamento completo.' : 'Próximo toque: ' + TOQUES[i] + '.') : 'Visita que já aconteceu.');
}
