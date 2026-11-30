/**
 * @fileoverview O áudio do relato gravado no Modo Bolso (29/11/2026; entrega 1 do Modo Bolso no app).
 *
 * O MediaRecorder entrega um pedaço a cada 5 segundos; cada pedaço é cifrado com a chave do cofre (a mesma dos
 * dados guardados) e vai para a store "audios", um registro por pedaço. Assim, se a gravação parar de repente (o
 * celular desliga, o app fecha), o que já foi falado não se perde. Sem o cofre aberto, nada é gravado.
 * O que é de cada trecho (início, duração, relato ou combinados) fica no rascunho da visita, também cifrado.
 */

import * as db from './db.js';
import * as cofre from './cofre.js';
import * as sync from './sync.js';

/**
 * Entrega 3 (29/11/2026): o áudio de uma visita salva só sai do celular quando a planilha confirma. Até lá, a visita
 * fica nesta lista ({cf, tmp: id provisório da visita na fila, trechos}). Quando a fila muda e a visita já não está
 * nela (a planilha confirmou, ou o vicentino descartou o envio), os trechos são apagados.
 */
const CHAVE_AGUARDANDO = 'audios_aguardando';

/**
 * @param {string} cf
 * @param {string} tmp temp_uuid da visita na fila.
 * @param {!Array<string>} trechos
 */
export async function aguardarConfirmacao(cf, tmp, trechos) {
  if (!trechos.length) {
    return;
  }
  const lista = (await db.lerConfig(CHAVE_AGUARDANDO)) || [];
  lista.push({cf, tmp, trechos});
  await db.salvarConfig(CHAVE_AGUARDANDO, lista);
}

let limpando = false;
/** Apaga o áudio das visitas que já saíram da fila (confirmadas pela planilha ou descartadas). */
export async function limparConfirmados() {
  if (limpando) {
    return;
  }
  limpando = true;
  try {
    const lista = (await db.lerConfig(CHAVE_AGUARDANDO)) || [];
    if (!lista.length) {
      return;
    }
    const naFila = new Set();
    (await sync.itens()).forEach((i) => (i.operacoes || []).forEach((op) => {
      if (op.temp_uuid) {
        naFila.add(op.temp_uuid);
      }
    }));
    const ficam = [];
    for (const a of lista) {
      if (naFila.has(a.tmp)) {
        ficam.push(a);
      } else {
        await apagarTrechos(a.cf, a.trechos).catch(() => {});
      }
    }
    await db.salvarConfig(CHAVE_AGUARDANDO, ficam);
  } catch (erro) {
    // sem banco: tenta na próxima mudança da fila
  } finally {
    limpando = false;
  }
}
sync.eventos.addEventListener('mudou', () => limparConfirmados());
sync.eventos.addEventListener('confirmado', () => limparConfirmados());

/**
 * Guarda um pedaço do áudio, cifrado.
 * @param {string} cf
 * @param {string} idFamilia
 * @param {string} trecho Id do trecho.
 * @param {number} n Ordem do pedaço no trecho.
 * @param {!ArrayBuffer} dados
 * @param {string} tipo audio/webm, audio/mp4…
 */
export async function guardarPedaco(cf, idFamilia, trecho, n, dados, tipo) {
  const cifrado = await cofre.cifrarBytes(cf, dados);
  await db.gravar(db.STORES.AUDIOS, [{chave: cf + '|' + trecho + '|' + String(n).padStart(5, '0'), conferencia: cf,
    id_familia: idFamilia, trecho, n, tipo, bytes: dados.byteLength, ...cifrado}]);
}

/**
 * O áudio de um trecho, decifrado e junto.
 * @param {string} cf
 * @param {string} trecho
 * @return {!Promise<?Blob>} null se não há pedaços ou o cofre está fechado.
 */
export async function blobDoTrecho(cf, trecho) {
  const regs = (await db.listar(db.STORES.AUDIOS, cf)).filter((r) => r.trecho === trecho).sort((a, b) => a.n - b.n);
  if (!regs.length || !cofre.aberto(cf)) {
    return null;
  }
  const partes = [];
  for (const r of regs) {
    const claro = await cofre.decifrarBytes(cf, r);
    if (claro) {
      partes.push(claro);
    }
  }
  return partes.length ? new Blob(partes, {type: regs[0].tipo}) : null;
}

/**
 * Apaga os trechos (todos os pedaços deles).
 * @param {string} cf
 * @param {!Array<string>} trechos
 */
export async function apagarTrechos(cf, trechos) {
  if (!trechos.length) {
    return;
  }
  const chaves = (await db.listar(db.STORES.AUDIOS, cf)).filter((r) => trechos.includes(r.trecho)).map((r) => r.chave);
  await db.apagar(db.STORES.AUDIOS, chaves);
}

/**
 * Apaga o áudio da visita em andamento de uma família (o vicentino excluiu a visita). O áudio de visitas já salvas,
 * que esperam a confirmação da planilha, fica.
 * @param {string} cf
 * @param {string} idFamilia
 */
export async function apagarDaVisitaEmAndamento(cf, idFamilia) {
  const aguardando = new Set(((await db.lerConfig(CHAVE_AGUARDANDO)) || []).filter((a) => a.cf === cf)
      .flatMap((a) => a.trechos));
  const chaves = (await db.listar(db.STORES.AUDIOS, cf))
      .filter((r) => r.id_familia === idFamilia && !aguardando.has(r.trecho)).map((r) => r.chave);
  await db.apagar(db.STORES.AUDIOS, chaves);
}

/** Apaga todo o áudio da conferência (Sair, sessão vencida: sem a chave do cofre, ele não abre mais). @param {string} cf */
export async function apagarDaConferencia(cf) {
  await db.substituirDaConferencia(db.STORES.AUDIOS, cf, []);
  const lista = (await db.lerConfig(CHAVE_AGUARDANDO)) || [];
  await db.salvarConfig(CHAVE_AGUARDANDO, lista.filter((a) => a.cf !== cf));
}
