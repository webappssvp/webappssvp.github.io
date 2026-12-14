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
 * @param {boolean} cadastrando É o de cadastrar: a próxima pessoa nova é a de treino.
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

/** @return {boolean} O cadastro de agora é o do treino: vai marcado para a planilha, que o apaga de madrugada. */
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
  const [base, id] = (cartao.getAttribute('href') || '').split('/');
  return base === '#pessoas' && estado.ids.includes(decodeURIComponent(id || ''));
}

// A pessoa de treino é apagada de madrugada (Treino.gs): uma mudança nela que chega depois disso sai da fila sem erro.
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
