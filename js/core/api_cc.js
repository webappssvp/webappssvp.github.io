/**
 * @fileoverview Conversa com o Apps Script de um Conselho Central (dev_local/implement/appscript_cc).
 * Cada CC tem o seu script; o endereço (url_api) vem de siglas/siglas_conselhos_centrais.json.
 * Pedido: POST com JSON {acao, ...}. Content-Type text/plain para o navegador não fazer pré-consulta (CORS).
 * Resposta: {status: 'success', ...} ou {status: 'erro', codigo, mensagem}.
 * Módulo: js/core/api_cc.js
 */

import {respostaDoServidor} from './uso.js';
import {comecou, terminou} from './progresso.js';

/** Tempo máximo de espera por resposta do script (o Apps Script pode demorar a "acordar"). */
const ESPERA_MS = 30000;

/**
 * Servidor demorando (01/12/2026): em 30/11 parte dos pedidos a um CC ficou mais de 90 s sem resposta, e outros, no mesmo
 * minuto, responderam. Nestas ações, que podem ser repetidas sem efeito, sai um segundo pedido, sem cancelar o primeiro,
 * e vale o que responder antes. Uma repetição só. O "entrar" leva um número de tentativa: o script conta uma vez
 * (script 0.18.0). As que gravam nunca são repetidas aqui (a fila cuida delas).
 */
const REPETIR_DEPOIS_MS = {conferencias: 8000, perfil: 8000, listar: 8000, listar_varias: 8000, obter: 8000,
  aniversarios: 8000, acessos_da_conferencia: 8000, consolidacao: 8000, entrar: 12000};
/** Ações em que a pessoa está esperando, sem repetição: só o aviso. */
const SO_AVISAR = ['pedir_codigo', 'criar_senha'];
const AVISO_MS = 8000;
/** O aviso "O servidor está demorando" sai 1 s depois da repetição; se a resposta chegar antes, não sai (11/12/2026). */
const ATRASO_DO_AVISO_MS = 1000;

/** "demorando": {detail: {acao, repetindo}} */
export const eventosServidor = new EventTarget();

/** @return {string} */
function novoNumero() {
  if (crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Erro com a mensagem e o código que o script devolveu.
 */
export class ErroCC extends Error {
  /**
   * @param {string} mensagem
   * @param {string=} codigo
   */
  constructor(mensagem, codigo) {
    super(mensagem);
    this.codigo = codigo || '';
  }
}

/** Nos Testes (medir_teste.js, 23/12/2026): os pedidos pedem ao servidor o tempo de cada etapa (etapas_ms). */
let medirEtapas = false;

/** @param {boolean} sim */
export function medirEtapasNoServidor(sim) {
  medirEtapas = Boolean(sim);
}

/**
 * @param {string} urlApi Endereço /exec do script do CC.
 * @param {string} acao Ex.: 'conferencias', 'entrar', 'pedir_codigo', 'criar_senha'.
 * @param {!Object=} dados Demais campos do pedido.
 * @return {Promise<!Object>} A resposta com status 'success'.
 */
export async function chamarCC(urlApi, acao, dados = {}) {
  if (acao === 'registrar_uso') {
    return chamarCCSemMedir(urlApi, acao, dados); // o envio do resumo não entra no resumo
  }
  const inicio = performance.now();
  const pedido = comecou(typeof dados.aba === 'string' ? `${acao}:${dados.aba}` : acao);
  try {
    const corpo = await chamarCCSemMedir(urlApi, acao, dados);
    respostaDoServidor(acao, performance.now() - inicio, false);
    avisarResposta(acao, performance.now() - inicio, false, corpo.ms_servidor, corpo.etapas_ms);
    terminou(pedido, true);
    return corpo;
  } catch (erro) {
    // Recusa normal (senha errada) também mede o tempo do script; sem conexão, não.
    terminou(pedido, Boolean(erro.codigo) && !['SEM_INTERNET', 'SEM_URL_API', 'SEM_CONEXAO', 'RESPOSTA_INVALIDA']
      .includes(erro.codigo));
    // Sem resposta ou resposta estranha conta como falha; recusa normal (senha errada) é resposta.
    if (erro.codigo !== 'SEM_INTERNET' && erro.codigo !== 'SEM_URL_API') {
      respostaDoServidor(acao, performance.now() - inicio, ['SEM_CONEXAO', 'RESPOSTA_INVALIDA'].includes(erro.codigo));
    }
    avisarResposta(acao, performance.now() - inicio, true, 0);
    throw erro;
  }
}

/**
 * @param {string} urlApi
 * @param {string} acao
 * @param {!Object} dados _esperaMs (não vai ao servidor): espera maior que a de sempre (a transcrição de um áudio).
 *     _aoAvancar (não vai ao servidor; 22/12/2026): recebe 'enviando', 'transcrevendo' e 'resposta' (o card do Falar).
 * @return {!Promise<!Object>}
 */
async function chamarCCSemMedir(urlApi, acao, dados) {
  if (!urlApi) {
    throw new ErroCC('Este Conselho Central ainda não está ligado ao aplicativo.', 'SEM_URL_API');
  }
  if (!navigator.onLine) {
    throw new ErroCC('Sem internet agora. Tente de novo quando estiver conectado.', 'SEM_INTERNET');
  }
  const {_esperaMs: esperaMs, _aoAvancar: aoAvancar, ...campos} = dados;
  if (acao === 'entrar') {
    return entrarComNumero(urlApi, campos, esperaMs);
  }
  const corpo = JSON.stringify({...campos, acao, ...(medirEtapas ? {medir: true} : {})});
  const repetirEm = REPETIR_DEPOIS_MS[acao];
  if (!repetirEm) {
    const aviso = SO_AVISAR.includes(acao) ? setTimeout(() => avisarDemora(acao, false), AVISO_MS + ATRASO_DO_AVISO_MS) : 0;
    try {
      return await umPedido(urlApi, corpo, esperaMs, new AbortController(), aoAvancar);
    } finally {
      clearTimeout(aviso);
    }
  }
  return comRepeticao(urlApi, acao, corpo, esperaMs, repetirEm);
}

/**
 * O login que ficou sem resposta e é pedido de novo com os mesmos dados ("Tentar de novo") leva o mesmo número: se o
 * primeiro chegou ao servidor, não conta duas vezes. Só na memória, e só até o servidor responder.
 */
let tentativaAberta = null;

/** @param {string} urlApi @param {!Object} campos @param {number|undefined} esperaMs @return {!Promise<!Object>} */
async function entrarComNumero(urlApi, campos, esperaMs) {
  const chave = JSON.stringify([urlApi, campos]);
  if (!tentativaAberta || tentativaAberta.chave !== chave) {
    tentativaAberta = {chave, numero: novoNumero()};
  }
  const minha = tentativaAberta;
  let respondeu = true;
  try {
    return await comRepeticao(urlApi, 'entrar', JSON.stringify({...campos, id_tentativa: minha.numero, acao: 'entrar'}),
        esperaMs, REPETIR_DEPOIS_MS.entrar);
  } catch (erro) {
    respondeu = !semResposta(erro);
    throw erro;
  } finally {
    if (respondeu && tentativaAberta === minha) {
      tentativaAberta = null;
    }
  }
}

/**
 * Cada resposta do servidor, para a tela Testes (22/12/2026, medir_teste.js): a ação, o tempo total e o do servidor.
 * @param {string} acao
 * @param {number} ms
 * @param {boolean} falhou
 * @param {number|undefined} msServidor
 * @param {!Array<!Array>=} etapas O tempo de cada etapa no servidor (só nos Testes).
 */
function avisarResposta(acao, ms, falhou, msServidor, etapas) {
  eventosServidor.dispatchEvent(new CustomEvent('resposta', {detail: {acao, ms: Math.round(ms), falhou,
    msServidor: Number(msServidor) || 0, etapas: Array.isArray(etapas) ? etapas : null}}));
}

/** @param {string} acao @param {boolean} repetindo */
function avisarDemora(acao, repetindo) {
  eventosServidor.dispatchEvent(new CustomEvent('demorando', {detail: {acao, repetindo}}));
}

/** @param {!Error} erro @return {boolean} O servidor não chegou a responder (uma recusa, como senha errada, é resposta). */
const semResposta = (erro) => ['SEM_CONEXAO', 'RESPOSTA_INVALIDA'].includes(erro.codigo);

/**
 * Um pedido e, se ele demorar, outro igual. Vale a primeira resposta do servidor (certa ou recusa); o outro é largado.
 * @param {string} urlApi
 * @param {string} acao
 * @param {string} corpo
 * @param {number|undefined} esperaMs
 * @param {number} repetirEm
 * @return {!Promise<!Object>}
 */
function comRepeticao(urlApi, acao, corpo, esperaMs, repetirEm) {
  return new Promise((ok, falhar) => {
    const controles = [];
    let pendentes = 0;
    let acabou = false;
    let relogio = 0;
    let relogioDoAviso = 0;
    const acabar = (fn, valor) => {
      if (acabou) {
        return;
      }
      acabou = true;
      clearTimeout(relogio);
      clearTimeout(relogioDoAviso);
      controles.forEach((c) => c.abort());
      fn(valor);
    };
    const lancar = () => {
      const controle = new AbortController();
      controles.push(controle);
      pendentes++;
      umPedido(urlApi, corpo, esperaMs, controle).then((r) => acabar(ok, r), (erro) => {
        pendentes--;
        // Sem resposta, mas o outro ainda pode responder.
        if (!semResposta(erro) || !pendentes) {
          acabar(falhar, erro);
        }
      });
    };
    lancar();
    relogio = setTimeout(() => {
      if (!acabou && navigator.onLine) {
        lancar();
        relogioDoAviso = setTimeout(() => avisarDemora(acao, true), ATRASO_DO_AVISO_MS);
      }
    }, repetirEm);
  });
}

/**
 * @param {string} urlApi
 * @param {string} pedido JSON
 * @param {number|undefined} esperaMs
 * @param {!AbortController} controle
 * @return {!Promise<!Object>}
 */
async function umPedido(urlApi, pedido, esperaMs, controle, aoAvancar) {
  const espera = setTimeout(() => controle.abort(), esperaMs || ESPERA_MS);
  // As etapas do envio (22/12/2026). O navegador não diz quando o envio terminou: medir o envio faria o Google pedir
  // uma licença antes (CORS), que o Apps Script não dá. Então o fim do envio é estimado pelo tamanho e pela rede.
  // Medido (22/12/2026): cada resposta traz ms_servidor, o tempo de trabalho do servidor; o resto do total é a ida e a
  // volta pela internet. As médias ficam no aparelho e marcam as etapas da próxima vez. Sem medida ainda, o envio é
  // estimado pelo tamanho e pela rede.
  const etapas = [];
  const comecou = performance.now();
  const medida = aoAvancar ? lerTemposDeEtapas() : null;
  if (aoAvancar) {
    aoAvancar('enviando');
    let envio;
    let servidor;
    if (medida) {
      envio = medida.rede * PARTE_DA_IDA;
      servidor = medida.servidor;
    } else {
      const mbps = Math.max(0.3, ((navigator.connection && navigator.connection.downlink) || 3) / 3); // envio é mais lento
      envio = Math.min(8000, Math.max(600, 300 + pedido.length * 8 / (mbps * 1000)));
      servidor = 6000;
    }
    etapas.push(setTimeout(() => aoAvancar('transcrevendo'), envio));
    etapas.push(setTimeout(() => aoAvancar('resposta'), envio + servidor));
  }
  let resposta;
  try {
    resposta = await fetch(urlApi, {
      method: 'POST',
      headers: {'Content-Type': 'text/plain;charset=utf-8'},
      body: pedido,
      signal: controle.signal,
    });
  } catch (erro) {
    clearTimeout(espera);
    throw new ErroCC(erro.name === 'AbortError' ? 'O servidor demorou demais para responder. Tente de novo.' :
      'Não consegui falar com o servidor do Conselho Central. Confira a internet.', 'SEM_CONEXAO');
  } finally {
    etapas.forEach(clearTimeout);
  }
  if (aoAvancar) {
    aoAvancar('resposta');
  }
  let corpo;
  try {
    corpo = await resposta.json();
  } catch (erro) {
    if (erro.name === 'AbortError') {
      throw new ErroCC('O servidor demorou demais para responder. Tente de novo.', 'SEM_CONEXAO');
    }
    throw new ErroCC('O servidor do Conselho Central respondeu algo inesperado.', 'RESPOSTA_INVALIDA');
  } finally {
    clearTimeout(espera);
  }
  if (aoAvancar && corpo && corpo.status === 'success' && corpo.ms_servidor > 0) {
    guardarTemposDeEtapas(performance.now() - comecou, corpo.ms_servidor);
  }
  if (!corpo || corpo.status !== 'success') {
    throw new ErroCC((corpo && corpo.mensagem) || 'Não deu certo. Tente de novo.', corpo && corpo.codigo);
  }
  return corpo;
}

/** Onde ficam as médias dos tempos do Falar pago (só neste aparelho). */
const CHAVE_TEMPOS_ETAPAS = 'ssvp_tempos_ditado';
/** Da ida e volta pela internet, a parte da ida (o áudio subindo); o resto é a volta da resposta. */
const PARTE_DA_IDA = 0.6;

/** @return {?{rede: number, servidor: number}} As médias medidas, ou null. */
function lerTemposDeEtapas() {
  try {
    const t = JSON.parse(localStorage.getItem(CHAVE_TEMPOS_ETAPAS) || 'null');
    return t && t.rede > 0 && t.servidor > 0 ? t : null;
  } catch (erro) {
    return null;
  }
}

/**
 * Junta a medida nova às anteriores (metade de cada), para acompanhar a rede de agora sem pular com um caso fora do
 * comum.
 * @param {number} totalMs Do envio até a resposta.
 * @param {number} servidorMs O ms_servidor da resposta.
 */
function guardarTemposDeEtapas(totalMs, servidorMs) {
  const rede = Math.max(200, totalMs - servidorMs);
  const antes = lerTemposDeEtapas();
  const t = antes ? {rede: (antes.rede + rede) / 2, servidor: (antes.servidor + servidorMs) / 2} :
    {rede, servidor: servidorMs};
  try {
    localStorage.setItem(CHAVE_TEMPOS_ETAPAS, JSON.stringify({rede: Math.round(t.rede), servidor: Math.round(t.servidor)}));
  } catch (erro) {
    // sem armazenamento: fica a estimativa
  }
}
