/**
 * @fileoverview Filtros guardados (04/12/2026): o que estava marcado nas Opções de Pessoas, Famílias e Visitas volta
 * aplicado na próxima vez que o app abrir. Uma chave por tela e por conferência, na store de configurações do
 * IndexedDB. Só os filtros: a busca por nome não fica guardada. Ao sair da conferência, as chaves saem junto (app.js).
 */

import * as db from './db.js';

/** As telas que guardam filtros. */
export const TELAS = ['pessoas', 'familias', 'visitas'];

/** @param {string} tela @param {string} cf @return {string} */
const chave = (tela, cf) => 'filtros_' + tela + ':' + cf;

/** @return {!Array<string>} Os começos das chaves, para apagar ao sair da conferência (chave + id da conferência). */
export const PREFIXOS = TELAS.map((t) => 'filtros_' + t + ':');

/** @param {*} v @return {boolean} Lista de textos curtos. */
const listaDeTextos = (v) => Array.isArray(v) && v.length <= 20 && v.every((x) => typeof x === 'string' && x.length <= 40);

/**
 * @param {string} tela
 * @param {string} cf
 * @param {!Object<string, string>} tipos Campo → 'lista' (filtros de escolha múltipla) ou 'texto' (o bairro).
 * @return {!Promise<!Object>} Só os campos válidos; {} se nada guardado.
 */
export async function lerFiltros(tela, cf, tipos) {
  const guardado = await db.lerConfig(chave(tela, cf));
  const filtros = {};
  if (!guardado || typeof guardado !== 'object') {
    return filtros;
  }
  Object.entries(tipos).forEach(([campo, tipo]) => {
    const v = guardado[campo];
    if (tipo === 'lista' ? listaDeTextos(v) : typeof v === 'string' && v.length <= 80) {
      filtros[campo] = tipo === 'lista' ? v.slice() : v;
    }
  });
  return filtros;
}

/**
 * @param {string} tela
 * @param {string} cf
 * @param {!Object} filtros
 */
export function guardarFiltros(tela, cf, filtros) {
  if (cf) {
    // Sem esperar: a lista já está desenhada. Banco indisponível: o filtro vale só até fechar o app.
    db.salvarConfig(chave(tela, cf), filtros).catch(() => {});
  }
}
