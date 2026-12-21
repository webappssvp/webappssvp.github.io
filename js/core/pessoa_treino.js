/**
 * @fileoverview Quem foi cadastrado no treino "Cadastrar uma pessoa" (13/12/2026; dev_local/ajuda_no_app.md, decisão 9).
 *
 * O vicentino escolhe o nome que quiser, então o nome não diz mais quem é de treino. O app guarda neste aparelho só o
 * id de quem foi cadastrado no treino (nunca o nome), para Editar e Desativar aceitarem só o cartão dessa pessoa.
 * IndexedDB (store config): pessoas_treino:<id da conferência> = lista de ids, o mais novo no fim.
 */

import * as db from './db.js';
import * as sync from './sync.js';

const chave = (cf) => 'pessoas_treino:' + cf;
const MAXIMO = 40; // cada pessoa pode ter dois: o provisório e o da planilha

const estado = {
  cadastrando: false, // o treino "Cadastrar uma pessoa" está aberto
  cf: '',
  ids: null, // os da conferência aberta no treino; null: ainda não leu
};

/** @param {string} cf @return {!Promise<!Array<string>>} */
async function ler(cf) {
  const guardados = await db.lerConfig(chave(cf));
  return Array.isArray(guardados) ? guardados.filter((x) => typeof x === 'string') : [];
}

/** @param {string} cf @param {!Array<string>} novos */
async function juntar(cf, novos) {
  const ids = [...new Set([...await ler(cf), ...novos])].slice(-MAXIMO);
  if (cf === estado.cf) {
    estado.ids = ids;
  }
  await db.salvarConfig(chave(cf), ids);
}

/**
 * Um treino começou.
 * @param {string} cf
 * @param {boolean} cadastrando É o de cadastrar (pessoa ou família): a próxima pessoa nova é a de treino.
 */
export function comecou(cf, cadastrando) {
  estado.cadastrando = cadastrando;
  estado.cf = cf;
  estado.ids = null;
  ler(cf).catch(() => []).then((ids) => {
    if (estado.cf === cf && !estado.ids) {
      estado.ids = ids;
    }
  });
}

/** Quantos dias o que é cadastrado no treino fica (15/12/2026, decisão 19; DIAS_TREINO em Treino.gs). */
export const DIAS_TREINO = 3;

const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

/**
 * As datas que os textos do treino dizem: cadastrado na segunda, fica até quarta-feira e é apagado na madrugada de
 * quinta.
 * @param {!Date=} hoje
 * @return {{fica: string, sai: string}}
 */
export function datasDoTreino(hoje = new Date()) {
  const dia = (n) => DIAS[(hoje.getDay() + n) % 7];
  return {fica: dia(DIAS_TREINO - 1), sai: dia(DIAS_TREINO).replace('-feira', '')};
}

/**
 * @param {string} texto Com {fica} e {sai}.
 * @param {!Date=} hoje
 * @return {string}
 */
export function comDatas(texto, hoje) {
  const {fica, sai} = datasDoTreino(hoje);
  return String(texto).replace(/\{fica\}/g, fica).replace(/\{sai\}/g, sai);
}

/** @param {!Date} data @return {string} "aaaa-mm-dd" no horário de Brasília (o da limpeza, Treino.gs). */
const diaEmBrasilia = (data) => new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Sao_Paulo', year: 'numeric',
  month: '2-digit', day: '2-digit'}).format(data);

/**
 * A linha no fim do card (Pessoas, Famílias e Visitas) de um cadastro da Ajuda (15/12/2026): cadastrado na segunda, é
 * apagado na madrugada de quinta.
 * @param {*} criadoEm A data do cadastro na planilha (criado_em).
 * @param {!Date=} agora
 * @return {string} Vazio sem a data.
 */
export function linhaDaAjuda(criadoEm, agora = new Date()) {
  const criado = criadoEm ? new Date(criadoEm) : null;
  if (!criado || isNaN(criado.getTime())) {
    return '';
  }
  const [a, m, d] = diaEmBrasilia(criado).split('-').map(Number);
  const sai = new Date(Date.UTC(a, m - 1, d + DIAS_TREINO, 12));
  const vespera = new Date(Date.UTC(a, m - 1, d + DIAS_TREINO - 1, 12)).toISOString().slice(0, 10);
  if (diaEmBrasilia(agora) >= vespera) {
    return 'Cadastrada na Ajuda. Será apagada nesta madrugada.';
  }
  return 'Cadastrada na Ajuda. Será apagada na madrugada de ' + DIAS[sai.getUTCDay()].replace('-feira', '') + '.';
}

/**
 * A linha em HTML, em duas linhas: "Cadastrada na Ajuda." e o dia (15/12/2026). Só texto fixo: não precisa de esc.
 * @param {*} criadoEm
 * @return {string} Vazio sem a data.
 */
export function htmlDaLinhaDaAjuda(criadoEm) {
  const texto = linhaDaAjuda(criadoEm);
  const i = texto.indexOf('. ');
  return texto ? `<span class="cartao-da-ajuda"><span>${texto.slice(0, i + 1)}</span> <span>${texto.slice(i + 2)}</span></span>` : '';
}

/**
 * @param {?Object} familia Da lista (familia_dados.js).
 * @return {boolean} É a família socorrida da Ajuda que ainda vai ser apagada (a tornada assistida fica).
 */
export const familiaSaiDaAjuda = (familia) => Boolean(familia && familia.treino === 'ajuda' &&
  familia.situacao === 'SOC' && !familia.encerrada);

/** @return {boolean} O cadastro de agora é o do treino: vai marcado para a planilha, que o apaga depois de 3 dias. */
export const cadastrandoNoTreino = () => estado.cadastrando;

/** O treino terminou ou foi fechado. */
export function terminou() {
  estado.cadastrando = false;
}

/**
 * Nova pessoa guardada na fila (pessoa_nova.js): se foi no treino, guarda o id.
 * @param {string} cf
 * @param {string} id
 */
export async function cadastrou(cf, id) {
  if (!estado.cadastrando) {
    return;
  }
  try {
    await juntar(cf, [id]);
  } catch {
    // banco indisponível: vale até fechar o app
  }
}

/**
 * @param {!Element} cartao Link do cartão, em Pessoas.
 * @return {boolean} É de alguém cadastrado no treino neste aparelho. Sem nenhum guardado, vale o nome com "Treino",
 *     como era até 13/12/2026.
 */
export function ehDeTreino(cartao) {
  if (!estado.ids) {
    return false;
  }
  if (!estado.ids.length) {
    return /treino/i.test(cartao.textContent);
  }
  // O link é o nome, dentro do cartão (17/12/2026); antes, o cartão inteiro.
  const link = cartao.matches('a[href]') ? cartao : cartao.querySelector('a[href]');
  const [base, id] = ((link && link.getAttribute('href')) || '').split('/');
  return base === '#pessoas' && estado.ids.includes(decodeURIComponent(id || ''));
}

// A pessoa de treino é apagada depois de 3 dias (Treino.gs): uma mudança nela que chega depois disso sai da fila sem erro.
sync.definirDescarte(async (item, codigos) => codigos.includes('REGISTRO_INEXISTENTE') &&
    (await ler(item.conferencia)).includes(item.id_pessoa));

// A planilha confirmou o cadastro: guarda também o id definitivo.
sync.eventos.addEventListener('confirmado', async (e) => {
  const {conferencia, trocas} = e.detail;
  try {
    const definitivos = (await ler(conferencia)).map((id) => trocas[id]).filter(Boolean);
    if (definitivos.length) {
      await juntar(conferencia, definitivos);
    }
  } catch {
    // banco indisponível
  }
});
