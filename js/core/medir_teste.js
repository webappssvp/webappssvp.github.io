/**
 * @fileoverview Testes do app (23/12/2026, dev_local/pensar_ideia.md): só o acesso DEV, só no ssvpdev.
 *
 * Cada teste usa um treino da Ajuda como roteiro. Dois jeitos:
 * - "Eu faço": a pessoa faz o treino, e o app mede os toques (no lugar certo, fora, no card), quanto ela levou para
 *   achar cada passo e quanto o app levou para responder.
 * - "O robô faz": o app faz o treino sozinho, tocando nos mesmos botões, com uma pausa para dar para acompanhar. Mede
 *   o que é do celular e da rede: espera depois de cada passo, servidor e travadas.
 *
 * No fim, um relatório em texto (sem nada do que foi digitado: só números, telas e títulos dos passos), que vai pelo
 * compartilhar do Android (WhatsApp) ou é baixado. Nome: AAAA-MM-DD_HHhMM_<teste>_<eu|robo>_<celular>.txt.
 */

import {PAUSA_SEM_AJUDA_MS, eventosTreino, iniciarTreino, passoDoTreino, treinarSemAjuda} from
  '../componentes/tutorial.js';
import {eventosServidor, medirEtapasNoServidor} from './api_cc.js';
import {eventosFalar} from './voz.js';

/** Os testes. dados: o que o robô escreve em cada campo (endereço comercial, nunca o de uma família). */
export const TESTES = [
  {id: 'cadastrar-pessoa', titulo: 'Cadastrar uma pessoa', treino: 'pessoa_cadastrar',
    dados: {'#novo_nome': 'Teste Robô Silva', '#novo_celular': '(11) 98765-4321', '#novo_cep': '01310-100',
      '#novo_logradouro': 'Avenida Paulista', '#novo_numero': '1000', '#novo_ponto_referencia': 'Perto do metrô',
      '#novo_bairro': 'Bela Vista'}},
];

/** A pausa do treino depois de cada acerto (tutorial.js, acertouNoTreino): sai da espera do app. */
const PAUSA_DO_TREINO_MS = 900;
/** A pausa do robô antes de cada passo, para dar para acompanhar na tela. Não conta como espera do app. */
const PAUSA_DO_ROBO_MS = 150; // sem a ajuda na tela, não há o que acompanhar (23/12/2026: era 0,7 s)
/** O robô tenta o mesmo passo até isto, com esta espera entre as tentativas. */
const TENTATIVAS_DO_ROBO = 40;
const ESPERA_ENTRE_TENTATIVAS_MS = 1500;
/** Tela parada por pelo menos isso conta como travada. */
const TRAVADA_MS = 200;
/** Depois do fim, quanto espera a Nuvem ficar verde (o envio do cadastro). */
const ESPERA_NUVEM_MS = 30000;
const CHAVE_RELATORIO = 'ssvp_ultimo_relatorio_teste';
/** O robô repete o teste (23/12/2026): o Google varia de um minuto para o outro, e a mediana de 5 compara melhor. */
export const RODADAS_DO_ROBO = 5;
/** Pausa entre as rodadas do robô. */
const PAUSA_ENTRE_RODADAS_MS = 2000;

/** @type {?Object} O teste em andamento. */
let med = null;

/** @return {boolean} Há um teste em andamento. */
export function testeEmAndamento() {
  return Boolean(med);
}

/** @return {?{nome: string, texto: string}} O último relatório, guardado neste aparelho. */
export function ultimoRelatorio() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_RELATORIO) || 'null');
  } catch (erro) {
    return null;
  }
}

const agora = () => performance.now() - med.inicio;

/**
 * Começa um teste.
 * @param {string} id
 * @param {'eu'|'robo'} jeito
 * @param {function(): void} aoTerminar Chamada no fim, com o relatório já guardado.
 */
export function comecarTeste(id, jeito, aoTerminar) {
  const teste = TESTES.find((t) => t.id === id);
  if (!teste || med) {
    return;
  }
  med = {teste, jeito, aoTerminar, data: new Date(), ouvintes: [], observador: null, roboAgindo: false,
    vezes: jeito === 'robo' ? RODADAS_DO_ROBO : 1, rodadas: []};
  novaRodada();
  if (jeito === 'robo') {
    treinarSemAjuda(true); // sem card, anel, voz nem a pausa de 0,9 s
  }
  const ouvir = (alvo, tipo, fn, opcoes) => {
    alvo.addEventListener(tipo, fn, opcoes);
    med.ouvintes.push(() => alvo.removeEventListener(tipo, fn, opcoes));
  };
  ouvir(eventosTreino, 'passo', (e) => aoPasso(e.detail));
  ouvir(eventosTreino, 'acertou', () => {
    const p = med.passos[med.passos.length - 1];
    if (p && p.acertou === null) {
      p.acertou = agora();
    }
  });
  ouvir(eventosTreino, 'errou', () => {
    const p = med.passos[med.passos.length - 1];
    if (p) {
      p.erros += 1;
    }
  });
  ouvir(eventosTreino, 'sem-saida', (e) => {
    med.semSaida = e.detail.texto || '';
    terminar(false);
  });
  ouvir(eventosTreino, 'fim', (e) => terminar(Boolean(e.detail.concluiu)));
  ouvir(eventosServidor, 'resposta', (e) => med.servidor.push({t: agora(), ...e.detail}));
  // Falar ou teclado em cada campo (23/12/2026): o Falar avisa quando termina; o teclado gera "input" do próprio
  // navegador (isTrusted). O que o Falar e o robô põem no campo não é isTrusted.
  ouvir(eventosFalar, 'falou', (e) => {
    const p = med.passos[med.passos.length - 1];
    if (p) {
      p.falas.push(e.detail);
    }
  });
  ouvir(document, 'input', (e) => {
    const p = med.passos[med.passos.length - 1];
    if (p && e.isTrusted && p.acertou === null) {
      p.teclas += 1;
    }
  }, true);
  medirEtapasNoServidor(true);
  ouvir(window, 'hashchange', () => med.telas.push(location.hash));
  ouvir(document, 'pointerdown', aoTocar, true);
  try {
    med.observador = new PerformanceObserver((lista) => {
      lista.getEntries().filter((e) => e.duration >= TRAVADA_MS).forEach((e) => {
        med.travadas.push({t: e.startTime - med.inicio, ms: Math.round(e.duration), tela: location.hash});
      });
    });
    med.observador.observe({type: 'longtask', buffered: false});
  } catch (erro) {
    med.observador = null; // navegador sem longtask: o relatório diz que não mediu
  }
  iniciarTreino(teste.treino);
}

/** Zera o que é medido em cada rodada. */
function novaRodada() {
  Object.assign(med, {inicio: performance.now(), passos: [], toques: {total: 0, certo: 0, fora: 0, card: 0, falar: 0},
    servidor: [], travadas: [], telas: [location.hash], semSaida: '', concluiu: false, terminando: false, fim: 0,
    nuvem: null});
}

/** @param {{n: number, total: number, titulo: string, tipo: string}} d */
function aoPasso(d) {
  const t = agora();
  const anterior = med.passos[med.passos.length - 1];
  if (anterior && anterior.acertou !== null && anterior.proximo === null) {
    anterior.proximo = t;
  }
  med.total = d.total;
  med.passos.push({n: d.n, titulo: d.titulo, tipo: d.tipo, apareceu: t, primeiroToque: null, primeiroCerto: null,
    toques: 0, erros: 0, acertou: null, proximo: null, falas: [], teclas: 0});
  if (med.jeito === 'robo') {
    agirComoRobo(d.n);
  }
}

/** "Eu faço": cada toque, onde foi. @param {!PointerEvent} e */
function aoTocar(e) {
  if (!med || med.jeito !== 'eu' || !(e.target instanceof Element)) {
    return;
  }
  med.toques.total += 1;
  const p = med.passos[med.passos.length - 1];
  const atual = passoDoTreino();
  let onde = 'fora';
  if (e.target.closest('.tutorial-card')) {
    onde = 'card';
  } else if (e.target.closest('#btnAudioHub')) {
    onde = 'falar';
  } else if (atual && atual.el && atual.el.contains(e.target)) {
    onde = 'certo';
  }
  med.toques[onde] += 1;
  if (p && p.acertou === null && onde !== 'card') {
    p.toques += 1;
    if (p.primeiroToque === null) {
      p.primeiroToque = agora();
      p.primeiroCerto = onde === 'certo' || onde === 'falar';
    }
  }
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Como o campo foi preenchido: Falar (com o tempo de fala e o de espera do texto), teclado, os dois, ou o app.
 * @param {!Object} p O passo.
 * @param {'eu'|'robo'} jeito
 * @return {string}
 */
function jeitoDeEscrever(p, jeito) {
  if (jeito === 'robo') {
    return 'robô';
  }
  const falas = p.falas.map((f) => (f.jeito === 'chrome' ? 'Falar do Chrome' : `Falar (fala ${seg(f.falaMs)}, ` +
    `espera do texto ${seg(f.esperaMs)})`) + (f.ok ? '' : ' sem texto'));
  const partes = [...falas];
  if (p.teclas) {
    partes.push(`teclado (${p.teclas} ${p.teclas === 1 ? 'tecla' : 'teclas'})`);
  }
  return partes.length ? partes.join(' + ') : 'já estava preenchido';
}

/**
 * O valor serve para o passo (como o treino confere em continuarTreino).
 * @param {!Object} passo
 * @param {string} valor
 * @return {boolean}
 */
function valeParaOPasso(passo, valor) {
  const v = valor.trim();
  return v.length >= (passo.minimo || 5) && (!passo.confere || passo.confere(v));
}

/**
 * "O robô faz": espera a pausa e faz o passo n, nos mesmos botões que a pessoa tocaria.
 * @param {number} n
 */
async function agirComoRobo(n) {
  await esperar(PAUSA_DO_ROBO_MS);
  // Tenta de novo enquanto o passo não anda (23/12/2026: com a tela ainda ocupada, buscando o CEP ou montando a
  // lista, o robô desistia e ficava parado). Ocupado, só espera.
  const meuTeste = med;
  for (let tentativa = 0; tentativa < TENTATIVAS_DO_ROBO; tentativa++) {
    const atual = passoDoTreino();
    if (!med || med !== meuTeste || !atual || atual.n !== n) {
      return;
    }
    if (!atual.ocupado && atual.el) {
      await fazerPasso(atual);
    }
    await esperar(ESPERA_ENTRE_TENTATIVAS_MS);
  }
}

/**
 * Faz o passo uma vez, como a pessoa faria.
 * @param {{passo: !Object, el: !Element}} atual
 */
async function fazerPasso(atual) {
  const {passo, el} = atual;
  const continuar = () => {
    const b = document.querySelector('.tutorial-card [data-tutorial="continuar"]');
    if (b && !b.hidden) {
      b.click();
    }
  };
  if (passo.tipo === 'tocar') {
    const alvo = el.matches(passo.alvo) ? el : el.querySelector(passo.alvo) || el;
    alvo.click(); // passa pelo treino como um toque certo
  } else if (passo.tipo === 'escrever') {
    const campo = el.matches('input, textarea') ? el : el.querySelector('input, textarea');
    const dado = med.teste.dados[passo.alvo] || passo.exemplo || '';
    // O que o app já preencheu (a rua e o bairro pelo CEP) fica, como a pessoa faria.
    if (campo && dado && !(campo.value.trim() && valeParaOPasso(passo, campo.value))) {
      campo.focus({preventScroll: true});
      campo.value = dado;
      campo.dispatchEvent(new Event('input', {bubbles: true}));
      campo.dispatchEvent(new Event('change', {bubbles: true}));
      await esperar(300);
    }
    continuar();
  } else {
    continuar(); // escolher (o nome na lista já vem escolhido) e fim (Pronto)
  }
}

/** @param {boolean} concluiu */
async function terminar(concluiu) {
  if (!med || med.terminando) {
    return;
  }
  med.terminando = true;
  med.concluiu = concluiu;
  med.fim = agora();
  const ultimo = med.passos[med.passos.length - 1];
  if (ultimo && ultimo.acertou !== null && ultimo.proximo === null) {
    ultimo.proximo = med.fim;
  }
  // O cadastro vai para a fila: do toque que gravou (o último acerto) até o servidor responder ao envio (lote) e a
  // Nuvem ficar verde.
  med.nuvem = null;
  const gravou = med.passos.reduce((t, p) => (p.acertou !== null ? p.acertou : t), null);
  if (concluiu && gravou !== null) {
    const limite = Date.now() + ESPERA_NUVEM_MS;
    while (Date.now() < limite) {
      const envio = med.servidor.find((x) => x.acao === 'lote' && !x.falhou && x.t >= gravou);
      const rotulo = document.getElementById('lblNuvem');
      if (envio && rotulo && /enviado/i.test(rotulo.textContent)) {
        med.nuvem = agora() - gravou;
        break;
      }
      await esperar(200);
    }
  }
  const {passos, toques, servidor, travadas, telas, semSaida, fim, nuvem, total} = med;
  med.rodadas.push({passos, toques, servidor, travadas, telas, semSaida, concluiu, fim, nuvem, total});
  // O robô repete: a próxima rodada começa do mesmo jeito (o treino abre a tela certa).
  if (concluiu && med.jeito === 'robo' && med.rodadas.length < med.vezes) {
    await esperar(PAUSA_ENTRE_RODADAS_MS);
    if (med) {
      novaRodada();
      iniciarTreino(med.teste.treino);
    }
    return;
  }
  med.ouvintes.forEach((tirar) => tirar());
  medirEtapasNoServidor(false);
  treinarSemAjuda(false);
  if (med.observador) {
    med.observador.disconnect();
  }
  const relatorio = await montarRelatorio(med);
  try {
    localStorage.setItem(CHAVE_RELATORIO, JSON.stringify(relatorio));
  } catch (erro) {
    // sem espaço: o relatório ainda vai para a tela
  }
  const aoTerminar = med.aoTerminar;
  med = null;
  aoTerminar(relatorio);
}

// ---------------------------------------------------------------------------
// Relatório
// ---------------------------------------------------------------------------

/** @param {number} ms @return {string} "1,2 s" */
const seg = (ms) => (ms / 1000).toFixed(1).replace('.', ',') + ' s';
const dois = (n) => String(n).padStart(2, '0');

/** @return {!Promise<{modelo: string, android: string}>} */
async function aparelho() {
  try {
    const v = await navigator.userAgentData.getHighEntropyValues(['model', 'platform', 'platformVersion']);
    return {modelo: v.model || '', android: [v.platform, (v.platformVersion || '').split('.')[0]].filter(Boolean).join(' ')};
  } catch (erro) {
    const m = navigator.userAgent.match(/Android ([\d.]+); ([^;)]+)/);
    return {modelo: m && m[2] !== 'K' ? m[2] : '', android: m ? 'Android ' + m[1] : ''};
  }
}

/** @return {!Promise<string>} A versão do app (do sw.js, que o service worker guarda). */
async function versaoDoApp() {
  try {
    const texto = await (await fetch('./sw.js', {cache: 'no-store'})).text();
    return (texto.match(/const VERSAO = '([^']+)'/) || [])[1] || '';
  } catch (erro) {
    return '';
  }
}

/** @param {!Array<number>} v @return {number} A mediana (0 sem valores). */
function mediana(v) {
  if (!v.length) {
    return 0;
  }
  const o = v.slice().sort((a, b) => a - b);
  const meio = Math.floor(o.length / 2);
  return o.length % 2 ? o[meio] : (o[meio - 1] + o[meio]) / 2;
}

/**
 * As rodadas do robô, uma por linha, e a mediana de cada etapa no servidor, por ação.
 * @param {!Array<!Object>} rodadas
 * @return {!Array<string>}
 */
function relatorioDasRodadas(rodadas) {
  const linhas = ['RODADAS (tempo do treino; cadastro enviado (Nuvem verde); envio do cadastro: total e no servidor; ' +
    'pedidos)'];
  rodadas.forEach((r, i) => {
    const lote = r.servidor.find((s) => s.acao === 'lote' && !s.falhou);
    linhas.push(`${i + 1}. ${r.concluiu ? seg(r.fim) : 'parou'}; Nuvem ${r.nuvem === null ? '—' : seg(r.nuvem)}; ` +
      (lote ? `envio ${seg(lote.ms)} (servidor ${seg(lote.msServidor)})` : 'sem envio') + `; ${r.servidor.length} pedidos`);
  });
  const nuvens = rodadas.map((r) => r.nuvem).filter((n) => n !== null);
  linhas.push('', `MEDIANAS DAS ${rodadas.length} RODADAS`);
  linhas.push(`- Cadastro enviado (Nuvem verde): ${nuvens.length ? seg(mediana(nuvens)) : '—'}`);
  linhas.push(`- Pedidos ao servidor por rodada: ${mediana(rodadas.map((r) => r.servidor.length))}`);
  // Por ação: total, servidor, internet e cada etapa (sem o número de linhas no nome, para juntar as rodadas).
  const porAcao = {};
  rodadas.forEach((r) => r.servidor.filter((s) => !s.falhou).forEach((s) => {
    const a = porAcao[s.acao] = porAcao[s.acao] || {total: [], servidor: [], internet: [], etapas: {}};
    a.total.push(s.ms);
    a.servidor.push(s.msServidor);
    a.internet.push(Math.max(0, s.ms - s.msServidor));
    (s.etapas || []).forEach(([nome, ms]) => {
      const chave = String(nome).replace(/ \(\d+ (linhas|registros)\)/, '');
      (a.etapas[chave] = a.etapas[chave] || []).push(ms);
    });
  }));
  // O envio do cadastro primeiro; depois, as outras ações, das mais pedidas às menos.
  Object.keys(porAcao).sort((x, y) => (x === 'lote' ? -1 : y === 'lote' ? 1 : porAcao[y].total.length -
    porAcao[x].total.length)).forEach((acao) => {
    const a = porAcao[acao];
    linhas.push('', `${acao}: ${a.total.length} pedido(s); total ${seg(mediana(a.total))}; servidor ` +
      `${seg(mediana(a.servidor))}; internet ${seg(mediana(a.internet))}`);
    Object.keys(a.etapas).forEach((nome) => {
      const m = mediana(a.etapas[nome]);
      if (m >= 50 && nome !== 'fim') {
        linhas.push(`    ${nome}: ${seg(m)}`);
      }
    });
  });
  return linhas;
}

/**
 * @param {!Object} m O teste que terminou.
 * @return {!Promise<{nome: string, texto: string}>}
 */
async function montarRelatorio(m) {
  const d = m.data;
  const {modelo, android} = await aparelho();
  const versao = await versaoDoApp();
  const celular = (modelo || 'celular').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '') || 'celular';
  const nome = `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}_${dois(d.getHours())}h` +
    `${dois(d.getMinutes())}_${m.teste.id}_${m.jeito}_${celular}.txt`;
  const conexao = navigator.connection ? (navigator.connection.effectiveType || '') : '';
  const pausa = m.jeito === 'robo' ? PAUSA_SEM_AJUDA_MS : PAUSA_DO_TREINO_MS;
  const espera = (p) => (p.acertou !== null && p.proximo !== null ?
    Math.max(0, p.proximo - p.acertou - (p.n + 1 < (m.total || 0) ? pausa : 0)) : null);
  const esperas = m.passos.map((p) => ({p, ms: espera(p)})).filter((x) => x.ms !== null);
  const maiorEspera = esperas.reduce((a, b) => (!a || b.ms > a.ms ? b : a), null);
  const servidorOk = m.servidor.filter((s) => !s.falhou);
  const maiorServidor = m.servidor.reduce((a, b) => (!a || b.ms > a.ms ? b : a), null);
  const maiorTravada = m.travadas.reduce((a, b) => (!a || b.ms > a.ms ? b : a), null);
  const linhas = [
    `Teste: ${m.teste.titulo}`,
    `Jeito: ${m.jeito === 'robo' ? 'robô' : 'eu faço'}`,
    `Data: ${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()} ${dois(d.getHours())}:${dois(d.getMinutes())}`,
    `Celular: ${[modelo, android, `tela ${screen.width}×${screen.height}`, conexao && `internet ${conexao}`]
        .filter(Boolean).join(' · ')}`,
    `App: ${versao} · ${location.host}`,
    `Resultado: ${m.concluiu ? 'concluído' : 'parou'} em ${seg(m.fim)} (${m.passos.length} de ${m.total || '?'} passos)` +
      (m.semSaida ? ` — ${m.semSaida}` : ''),
    '',
  ];
  if (m.rodadas.length > 1) {
    linhas.splice(linhas.length - 2, 1, `Rodadas: ${m.rodadas.filter((r) => r.concluiu).length} de ` +
      `${m.rodadas.length} concluídas (a última em ${seg(m.fim)})`);
    linhas.push(...relatorioDasRodadas(m.rodadas), '');
  }
  linhas.push(m.rodadas.length > 1 ? 'RESUMO (só a última rodada; daqui para baixo também)' : 'RESUMO');
  if (m.jeito === 'eu') {
    linhas.push(`- Toques: ${m.toques.total} (no lugar certo: ${m.toques.certo}; fora: ${m.toques.fora}; no card da ` +
      `ajuda: ${m.toques.card}; no Falar: ${m.toques.falar})`);
    const deCara = m.passos.filter((p) => p.primeiroCerto === true).length;
    const comToque = m.passos.filter((p) => p.primeiroCerto !== null).length;
    linhas.push(`- Achou o passo no primeiro toque: ${deCara} de ${comToque}`);
  }
  linhas.push(`- Erros no treino: ${m.passos.reduce((s, p) => s + p.erros, 0)}`);
  linhas.push(`- Espera do app depois dos passos (sem a pausa de ${seg(pausa)} do treino): total ` +
    `${seg(esperas.reduce((s, x) => s + x.ms, 0))}` + (maiorEspera ? `; maior ${seg(maiorEspera.ms)} ` +
    `(${maiorEspera.p.titulo})` : ''));
  linhas.push(`- Servidor: ${m.servidor.length} pedido(s)` + (servidorOk.length ? `; média ` +
    `${seg(servidorOk.reduce((s, x) => s + x.ms, 0) / servidorOk.length)}` : '') +
    (maiorServidor ? `; maior ${seg(maiorServidor.ms)} (${maiorServidor.acao})` : '') +
    (m.servidor.length - servidorOk.length ? `; falharam ${m.servidor.length - servidorOk.length}` : ''));
  linhas.push(m.observador ? `- Travadas (tela parada por ${TRAVADA_MS} ms ou mais): ${m.travadas.length}` +
    (maiorTravada ? `; maior ${maiorTravada.ms} ms` : '') : '- Travadas: este navegador não mede');
  if (m.concluiu) {
    linhas.push(`- Cadastro enviado (Nuvem verde) depois do toque que gravou: ${m.nuvem === null ? 'não ficou em ' +
      seg(ESPERA_NUVEM_MS) : seg(m.nuvem)}`);
  }
  linhas.push('', 'PASSO A PASSO');
  m.passos.forEach((p) => {
    const partes = [`apareceu em ${seg(p.apareceu)}`];
    if (m.jeito === 'eu' && p.primeiroToque !== null) {
      partes.push(`1º toque depois de ${seg(p.primeiroToque - p.apareceu)} (${p.primeiroCerto ? 'no lugar certo' :
        'fora do lugar'})`, `toques ${p.toques}`);
    }
    if (p.acertou !== null) {
      partes.push(`feito em ${seg(p.acertou - p.apareceu)}`);
    }
    if (p.tipo === 'escrever') {
      partes.push(`escreveu: ${jeitoDeEscrever(p, m.jeito)}`);
    }
    if (p.erros) {
      partes.push(`erros ${p.erros}`);
    }
    const e = espera(p);
    if (e !== null) {
      partes.push(`espera depois ${seg(e)}`);
    }
    linhas.push(`${dois(p.n + 1)}. ${p.titulo} (${p.tipo}): ${partes.join('; ')}`);
  });
  const campos = m.passos.filter((p) => p.tipo === 'escrever');
  if (m.jeito === 'eu' && campos.length) {
    linhas.push('', 'FALAR OU TECLADO (campo, jeito, tempo do passo)');
    campos.forEach((p) => linhas.push(`${p.titulo}: ${jeitoDeEscrever(p, m.jeito)}` +
      (p.acertou !== null ? `; ${seg(p.acertou - p.apareceu)}` : '; não terminou')));
  }
  linhas.push('', 'SERVIDOR (quando, ação, tempo total, tempo do servidor; embaixo, as etapas no servidor)');
  m.servidor.forEach((s) => {
    linhas.push(`${seg(s.t)}  ${s.acao}  ${seg(s.ms)}` + (s.msServidor ? ` (servidor ${seg(s.msServidor)})` : '') +
      (s.falhou ? ' FALHOU' : ''));
    if (s.msServidor) {
      linhas.push(`    internet (ida e volta, e o Google acordar o script): ${seg(Math.max(0, s.ms - s.msServidor))}`);
    }
    (s.etapas || []).filter((e) => e[0] !== 'fim' || e[1] >= 50).forEach((e) => linhas.push(`    ${e[0]}: ${seg(e[1])}`));
  });
  if (!m.servidor.length) {
    linhas.push('(nenhum pedido durante o teste)');
  }
  linhas.push('', 'TRAVADAS (quando, duração, tela)');
  m.travadas.forEach((t) => linhas.push(`${seg(t.t)}  ${t.ms} ms  ${t.tela}`));
  if (!m.travadas.length) {
    linhas.push('(nenhuma)');
  }
  linhas.push('', 'TELAS', m.telas.join(' → '), '');
  return {nome, texto: linhas.join('\n')};
}

/**
 * Manda o relatório: pelo compartilhar do Android (WhatsApp), ou baixa o arquivo.
 * @param {{nome: string, texto: string}} rel
 * @return {!Promise<string>} 'compartilhado', 'baixado' ou 'cancelado'.
 */
export async function enviarRelatorio(rel) {
  const arquivo = new File([rel.texto], rel.nome, {type: 'text/plain'});
  if (navigator.canShare && navigator.canShare({files: [arquivo]})) {
    try {
      await navigator.share({files: [arquivo], title: rel.nome});
      return 'compartilhado';
    } catch (erro) {
      if (erro.name === 'AbortError') {
        return 'cancelado';
      }
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(arquivo);
  a.download = rel.nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  return 'baixado';
}
