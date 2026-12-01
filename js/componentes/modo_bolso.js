/**
 * @fileoverview Modo Bolso (29/11/2026; entrega 1 no app, a partir do testes/relatos_visitas/t4_ida_e_volta.html).
 *
 * O celular fica no bolso do começo ao fim do deslocamento, contra roubo na rua. Tela preta, tema escuro e a tela
 * acesa (Wake Lock); só a faixa do alto (25% da altura) responde, e só a um toque segurado (0,7 a 2,5 s), para o
 * tecido não disparar nada. Segurar a faixa faz o próximo passo:
 * - na ida (próximo passo: Chegada): registra a chegada; segurar uns 3 s lê o resumo da família de novo;
 * - na casa da família (próximo passo: Saída): registra a saída, e só isso. Da chegada à saída o app não fala nem grava
 *   (30/11/2026): a saída só vibra (no iPhone, que não vibra pelo navegador, um bipe curto);
 * - depois da saída: um segundo toque, 3 s ou mais depois do primeiro, começa a gravar o relato;
 * - na volta: pausa e continua a gravação (o botão do fone também).
 * Entrar no Modo Bolso antes do Início registra o início. Ao sair, depois da saída, oferece registrar o término.
 * O áudio é gravado em trechos, um pedaço a cada 5 s, cifrado com o cofre (js/core/audios.js).
 * As falas "gravando", "pausado", "parou" e "guardado" são áudios gravados (sons/falas/); "chegada registrada",
 * a voz do celular.
 * Estados: fora, ida, visita (silêncio), saiu (esperando o toque de gravar), gravando, pausado, falhou e mudando.
 */

import * as audios from '../core/audios.js';
import * as cofre from '../core/cofre.js';
import * as resumo from './resumo_falado.js';
import {avisar} from '../casca.js';

const CONFIG = {pedacoMs: 5000, bits: 24000, toqueMinMs: 700, toqueMaxMs: 2500, resumoMs: 3000, resumoMaxMs: 8000,
  moverMaxPx: 28, lembreteMs: 30000, esperaGravarMs: 3000, avisoMs: 8 * 60000, bateriaMin: 0.15};
const FALAS = ['gravando', 'pausado', 'parou', 'guardado', 'pausa', 'continua', 'proxima', 'anterior', 'inicio', 'fim',
  'roteiro', 'oito_minutos', 'bateria'];
const CHEGADA = 1;
const SAIDA = 2;
const TERMINO = 3;

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const vibrar = (p) => {
  try {
    if (navigator.vibrate) {
      navigator.vibrate(p);
    }
  } catch (erro) {
    // sem vibração
  }
};

/** @return {boolean} O navegador vibra (o do iPhone, não). */
const vibra = () => typeof navigator.vibrate === 'function';

/** O estado do Modo Bolso (um por vez). */
const S = {op: null, ctx: null, sons: {}, stream: null, rec: null, trecho: null, fila: Promise.resolve(), estado: 'fora',
  aoParar: null, parando: false, wake: null, lembrete: 0, toque: null, ativos: new Set(), tinhaClaro: false, saiuEm: 0, bateria: null, avisouBateria: false};

/** @return {boolean} O Modo Bolso está na tela. */
export const ativo = () => S.estado !== 'fora';

// ---------------------------------------------------------------------------
// A tela do Modo Bolso (criada uma vez)
// ---------------------------------------------------------------------------

function montar() {
  if (document.getElementById('modoBolso')) {
    return;
  }
  const el = document.createElement('div');
  el.id = 'modoBolso';
  el.className = 'modo-bolso';
  el.setAttribute('aria-label', 'Modo Bolso');
  el.innerHTML = `
    <div class="bolso-zona" id="bolsoZona"><strong id="bolsoTexto">Segure para gravar</strong>
      <small id="bolsoDica">segure um instante e solte</small></div>
    <div class="bolso-preto"></div>
    <div class="bolso-base">
      <button type="button" id="bolsoSair">Sair do Modo Bolso</button>
      <div class="bolso-confirmar"><p>Sair do Modo Bolso?</p>
        <button type="button" id="bolsoSairTermino" hidden>Sair e registrar o término</button>
        <button type="button" id="bolsoSimSair">Sim, sair</button>
        <button type="button" id="bolsoVoltar">Voltar</button></div>
    </div>`;
  document.body.appendChild(el);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  const zona = el.querySelector('#bolsoZona');
  zona.addEventListener('pointerdown', (e) => {
    S.ativos.add(e.pointerId);
    if (S.ativos.size > 1) {
      if (S.toque) {
        S.toque.ruim = true;
      }
      return;
    }
    const t = {id: e.pointerId, x: e.clientX, y: e.clientY, inicio: performance.now(), ruim: false};
    S.toque = t;
    t.aviso = setTimeout(() => {
      if (S.toque === t && !t.ruim) {
        vibrar(25);
        // Na casa da família, o bipe (mais baixo) só onde não há vibração.
        const quieto = S.estado === 'visita' || S.estado === 'saiu';
        if (S.ctx && !(quieto && vibra())) {
          bipe(1200, quieto ? 60 : 28, quieto ? 0.12 : 0.5);
        }
      }
    }, CONFIG.toqueMinMs);
    // Na ida, a segunda vibração: soltar agora lê o resumo de novo.
    t.aviso2 = setTimeout(() => {
      if (S.toque === t && !t.ruim && S.estado === 'ida' && S.op.lerResumo) {
        vibrar([40, 60, 40]);
      }
    }, CONFIG.resumoMs);
  });
  zona.addEventListener('pointermove', (e) => {
    const t = S.toque;
    if (t && t.id === e.pointerId && Math.hypot(e.clientX - t.x, e.clientY - t.y) > CONFIG.moverMaxPx) {
      t.ruim = true;
    }
  });
  const soltar = (e, cancelado) => {
    S.ativos.delete(e.pointerId);
    const t = S.toque;
    if (!t || t.id !== e.pointerId) {
      return;
    }
    S.toque = null;
    clearTimeout(t.aviso);
    clearTimeout(t.aviso2);
    const ms = performance.now() - t.inicio;
    if (cancelado || t.ruim || S.estado === 'mudando') {
      return;
    }
    if (S.estado === 'ida' && S.op.lerResumo && ms >= CONFIG.resumoMs && ms <= CONFIG.resumoMaxMs) {
      resumo.lerDesde(resumo.leitor.parte);
      return;
    }
    if (ms < CONFIG.toqueMinMs || ms > CONFIG.toqueMaxMs) {
      return;
    }
    if (S.estado === 'gravando') {
      pausar();
    } else if (S.estado === 'pausado' || S.estado === 'falhou') {
      gravar();
    } else if (S.estado === 'ida' || S.estado === 'visita') {
      passo();
    } else if (S.estado === 'saiu') {
      gravarSePassou();
    }
  };
  zona.addEventListener('pointerup', (e) => soltar(e, false));
  zona.addEventListener('pointercancel', (e) => soltar(e, true));
  el.querySelector('#bolsoSair').addEventListener('click', () => {
    const comTermino = S.op && S.op.passo() === TERMINO;
    el.querySelector('#bolsoSairTermino').hidden = !comTermino;
    el.querySelector('#bolsoSimSair').textContent = comTermino ? 'Só sair' : 'Sim, sair';
    el.classList.add('confirmando');
  });
  el.querySelector('#bolsoVoltar').addEventListener('click', () => el.classList.remove('confirmando'));
  el.querySelector('#bolsoSimSair').addEventListener('click', () => sair(false));
  el.querySelector('#bolsoSairTermino').addEventListener('click', () => sair(true));
}

function mostrarZona() {
  const el = document.getElementById('modoBolso');
  if (!el) {
    return;
  }
  const gravando = S.estado === 'gravando';
  el.classList.toggle('gravando', gravando);
  let texto = 'Segure para gravar';
  let dica = 'segure um instante e solte';
  if (gravando) {
    texto = 'Segure para pausar';
  } else if (S.estado === 'ida') {
    texto = 'Segure para registrar a chegada';
    dica = 'segure um instante e solte' + (S.op.lerResumo ? ' · uns 3 segundos: ouvir o resumo de novo' : '');
  } else if (S.estado === 'visita') {
    texto = 'Segure para registrar a saída';
    dica = 'em silêncio · nada é gravado aqui';
  } else if (S.estado === 'saiu') {
    texto = 'Já fora da casa? Segure para gravar';
    dica = 'a partir de 3 segundos depois da saída';
  }
  el.querySelector('#bolsoTexto').textContent = texto;
  el.querySelector('#bolsoDica').textContent = dica;
}

// ---------------------------------------------------------------------------
// Sons
// ---------------------------------------------------------------------------

async function prepararSom() {
  if (!S.ctx) {
    S.ctx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (S.ctx.state !== 'running') {
    await Promise.race([S.ctx.resume(), esperar(500)]);
  }
  await Promise.all(FALAS.filter((n) => !S.sons[n]).map(async (n) => {
    try {
      const dados = await (await fetch('sons/falas/' + n + '.wav')).arrayBuffer();
      S.sons[n] = await new Promise((ok, erro) => S.ctx.decodeAudioData(dados, ok, erro));
    } catch (erro) {
      // sem a fala, fica o bipe
    }
  }));
}

/** @param {string} nome @return {!Promise<boolean>} false se a fala não está pronta. */
async function falar(nome) {
  const som = S.sons[nome];
  if (!som || !S.ctx) {
    return false;
  }
  if (S.ctx.state !== 'running') {
    await Promise.race([S.ctx.resume(), esperar(500)]);
  }
  await new Promise((ok) => {
    const f = S.ctx.createBufferSource();
    f.buffer = som;
    f.connect(S.ctx.destination);
    const fim = setTimeout(ok, som.duration * 1000 + 300);
    f.onended = () => {
      clearTimeout(fim);
      ok();
    };
    f.start();
  });
  return true;
}

async function bipe(hz, ms, volume = 0.5) {
  if (!S.ctx) {
    return;
  }
  if (S.ctx.state !== 'running') {
    await Promise.race([S.ctx.resume(), esperar(500)]);
  }
  const o = S.ctx.createOscillator();
  const g = S.ctx.createGain();
  const t = S.ctx.currentTime;
  o.frequency.value = hz;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + 0.012);
  g.gain.setValueAtTime(volume, t + Math.max(0.02, ms / 1000 - 0.03));
  g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
  o.connect(g).connect(S.ctx.destination);
  o.start(t);
  o.stop(t + ms / 1000 + 0.01);
  await esperar(ms + 70);
}

// ---------------------------------------------------------------------------
// Gravação
// ---------------------------------------------------------------------------

const tipoDeAudio = () => ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((m) => MediaRecorder.isTypeSupported(m)) ||
  '';

async function ligarMicrofone() {
  if (S.stream && S.stream.getAudioTracks().some((t) => t.readyState === 'live')) {
    return;
  }
  S.stream = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: false, noiseSuppression: true,
    autoGainControl: true}});
  S.stream.getAudioTracks()[0].addEventListener('ended', () => falhar());
}

/**
 * Na volta (01/12/2026): bateria a 15% ou menos, uma vez (o iPhone não informa). Nunca na ida nem na casa da família.
 * @return {!Promise<void>}
 */
async function conferirBateria() {
  const b = S.bateria;
  if (b && !S.avisouBateria && !b.charging && b.level <= CONFIG.bateriaMin &&
      ['gravando', 'pausado', 'falhou'].includes(S.estado)) {
    S.avisouBateria = true;
    await falar('bateria');
  }
}

/** Aos 8 minutos gravados nesta visita, avisa uma vez: a transcrição aceita 10. */
async function conferirTempo() {
  if (S.estado === 'gravando' && S.op && !S.op.avisouTempo() && S.op.msGravados() >= CONFIG.avisoMs) {
    S.op.marcarTempo();
    await falar('oito_minutos');
  }
}

async function gravar() {
  S.estado = 'mudando';
  clearInterval(S.lembrete);
  try {
    await ligarMicrofone();
    vibrar(60);
    if (S.op.faltaRoteiro()) {
      S.op.marcarRoteiro(); // uma vez por visita: o que contar
      await falar('roteiro');
    }
    await falar('gravando');
    await bipe(880, 130);
    const tipo = tipoDeAudio();
    const rec = new MediaRecorder(S.stream, tipo ? {mimeType: tipo, audioBitsPerSecond: CONFIG.bits} :
      {audioBitsPerSecond: CONFIG.bits});
    const trecho = {id: 'TR' + Date.now(), ini: new Date().toISOString(), ms: 0, tipo: rec.mimeType || tipo,
      parte: 'relato'};
    const inicio = Date.now();
    let n = 0;
    S.trecho = trecho;
    S.op.aoNovoTrecho(trecho);
    rec.ondataavailable = (e) => {
      if (!e.data || !e.data.size) {
        return;
      }
      const pedaco = e.data;
      const ordem = n++;
      S.fila = S.fila.then(async () => {
        await audios.guardarPedaco(S.op.cf, S.op.idFamilia, trecho.id, ordem, await pedaco.arrayBuffer(), trecho.tipo);
        trecho.ms = Date.now() - inicio;
        S.op.aoAtualizarTrecho(trecho);
        // Fora da fila: a fala não segura a gravação dos pedaços.
        conferirTempo().then(conferirBateria).catch(() => {});
      }).catch(() => falhar());
    };
    rec.onstop = () => {
      trecho.ms = Date.now() - inicio;
      const a = S.aoParar;
      S.aoParar = null;
      if (a) {
        a();
      } else if (!S.parando && S.estado === 'gravando') {
        falhar();
      }
    };
    S.rec = rec;
    S.parando = false;
    rec.start(CONFIG.pedacoMs);
    S.estado = 'gravando';
  } catch (erro) {
    S.estado = 'gravando';
    await falhar();
    return;
  }
  mostrarZona();
}

function pararGravador() {
  const rec = S.rec;
  S.rec = null;
  if (!rec || rec.state === 'inactive') {
    return S.fila;
  }
  S.parando = true;
  return new Promise((ok) => {
    const fim = setTimeout(ok, 2000);
    S.aoParar = () => {
      clearTimeout(fim);
      ok();
    };
    try {
      rec.stop();
    } catch (erro) {
      clearTimeout(fim);
      ok();
    }
  }).then(() => S.fila);
}

function lembrar(nome) {
  clearInterval(S.lembrete);
  S.lembrete = setInterval(() => {
    if (S.estado === 'pausado' || S.estado === 'falhou') {
      falar(nome);
    }
  }, CONFIG.lembreteMs);
}

async function pausar() {
  S.estado = 'mudando';
  await pararGravador();
  S.op.aoAtualizarTrecho(S.trecho);
  vibrar([80, 40, 80]);
  await bipe(330, 650);
  await falar('pausado');
  S.estado = 'pausado';
  mostrarZona();
  lembrar('pausado');
}

async function falhar() {
  if (S.estado !== 'gravando') {
    return;
  }
  S.estado = 'mudando';
  await pararGravador();
  vibrar([200, 80, 200]);
  await bipe(300, 700);
  await falar('parou');
  S.estado = 'falhou';
  mostrarZona();
  lembrar('parou');
}

// ---------------------------------------------------------------------------
// Entrar, passos e sair
// ---------------------------------------------------------------------------

/** Um sinal discreto: vibra ou, onde não há vibração, um bipe curto e baixo. Sem fala. */
async function sinalDiscreto() {
  if (vibra()) {
    vibrar([80, 60, 80]);
  } else {
    await bipe(880, 90, 0.15);
  }
}

/** Depois da saída: começa a gravar, se já passaram 3 s (dois toques sem querer não gravam a família). */
function gravarSePassou() {
  if (Date.now() - S.saiuEm >= CONFIG.esperaGravarMs) {
    gravar();
  }
}

/** Espera o toque de gravar. */
function esperarGravar() {
  S.saiuEm = Date.now();
  S.estado = 'saiu';
  mostrarZona();
}

/** Na ida: registra a chegada. Na casa da família: registra a saída (só isso; gravar é outro toque). */
async function passo() {
  const p = S.op.passo();
  if (p !== CHEGADA && p !== SAIDA) {
    return;
  }
  S.estado = 'mudando';
  resumo.pausar();
  await S.op.registrarPasso(p);
  if (p === CHEGADA) {
    vibrar(80);
    // A voz de alguns celulares não avisa que terminou: espera no máximo 4 s.
    await Promise.race([resumo.falarTexto('Chegada registrada.'), esperar(4000)]);
    S.estado = 'visita';
    mostrarZona();
  } else {
    await sinalDiscreto();
    esperarGravar();
  }
}

/**
 * Entra no Modo Bolso (num toque da pessoa: o navegador só libera som, microfone e tela acesa assim).
 * @param {{cf: string, idFamilia: string, passo: function(): number, registrarPasso: function(number): !Promise,
 *     aoNovoTrecho: function(!Object), aoAtualizarTrecho: function(!Object), aoSair: function(): !Promise,
 *     lerResumo: boolean, gravarAoEntrar: boolean, faltaRoteiro: function(): boolean, marcarRoteiro: function(),
 *     msGravados: function(): number, avisouTempo: function(): boolean, marcarTempo: function()}} op gravarAoEntrar: o botão tocado foi o de gravar.
 */
export async function entrar(op) {
  if (ativo()) {
    return;
  }
  if (!cofre.aberto(op.cf)) {
    avisar('Para gravar, os dados precisam estar abertos no celular: digite a sua senha na tela da família.');
    return;
  }
  const depoisDaSaida = op.passo() === TERMINO || op.passo() < 0;
  try {
    if (!window.isSecureContext || !navigator.mediaDevices || typeof MediaRecorder === 'undefined') {
      throw new Error('Este celular não grava áudio pelo navegador.');
    }
    S.op = op;
    await prepararSom();
    if (depoisDaSaida && op.gravarAoEntrar) {
      await ligarMicrofone();
    } else {
      // Na ida o microfone ainda não grava, mas a autorização é pedida agora, fora do bolso.
      const s = await navigator.mediaDevices.getUserMedia({audio: true});
      s.getTracks().forEach((t) => t.stop());
    }
  } catch (erro) {
    S.op = null;
    avisar(erro.name === 'NotAllowedError' ? 'O microfone não foi autorizado: o Modo Bolso precisa dele para gravar o ' +
      'relato.' : (erro.message || 'Não foi possível usar o Modo Bolso.'));
    return;
  }
  montar();
  const registrouInicio = op.passo() === 0;
  if (registrouInicio) {
    await op.registrarPasso(0); // ainda em casa: entrar no Modo Bolso registra o início
  }
  // Tema escuro no bolso: menos luz pelo tecido. Volta ao que era ao sair.
  S.tinhaClaro = document.body.classList.contains('tema-claro');
  document.body.classList.remove('tema-claro');
  document.body.classList.add('no-bolso');
  if ('wakeLock' in navigator) {
    navigator.wakeLock.request('screen').then((w) => {
      S.wake = w;
    }).catch(() => {});
  }
  S.avisouBateria = false;
  if (navigator.getBattery) {
    navigator.getBattery().then((b) => {
      S.bateria = b;
      b.onlevelchange = () => conferirBateria().catch(() => {});
    }).catch(() => {});
  }
  resumo.ligarSessaoDeMidia();
  resumo.definirFalas(falar);
  // Na ida, o fone comanda a leitura. Na casa da família, nada. Na volta, 1 toque grava, pausa e continua; 2 e 3, nada.
  resumo.definirFone((qual) => {
    if (S.estado === 'ida') {
      if (S.op.lerResumo) {
        resumo.executar(qual);
      }
    } else if (qual !== 'alternar') {
      return;
    } else if (S.estado === 'gravando') {
      pausar();
    } else if (S.estado === 'pausado' || S.estado === 'falhou') {
      gravar();
    } else if (S.estado === 'saiu') {
      gravarSePassou();
    }
  });
  if (depoisDaSaida && !op.gravarAoEntrar) {
    esperarGravar();
    return;
  }
  if (depoisDaSaida) {
    S.estado = 'pausado';
    mostrarZona();
    await gravar();
    return;
  }
  if (op.passo() === SAIDA) {
    S.estado = 'visita'; // já na casa da família: entra sem falar
    mostrarZona();
    await sinalDiscreto();
    return;
  }
  S.estado = 'ida';
  mostrarZona();
  await resumo.falarTexto('Modo Bolso.' + (registrouInicio ? ' Início registrado.' : ''));
  if (S.estado === 'ida' && op.lerResumo && op.passo() === CHEGADA) {
    resumo.lerDesde(0);
  }
}

/**
 * Sai do Modo Bolso.
 * @param {boolean} comTermino Registrar o término do deslocamento.
 */
async function sair(comTermino) {
  const desde = Date.now();
  while (S.estado === 'mudando' && Date.now() - desde < 12000) {
    await esperar(100);
  }
  const gravava = ['gravando', 'pausado', 'falhou'].includes(S.estado);
  const quieto = S.estado === 'visita' || S.estado === 'saiu';
  S.estado = 'mudando';
  clearInterval(S.lembrete);
  resumo.definirFone(null);
  resumo.definirFalas(null);
  resumo.desligarSessaoDeMidia();
  await pararGravador();
  if (S.trecho) {
    S.op.aoAtualizarTrecho(S.trecho);
  }
  if (comTermino && S.op.passo() === TERMINO) {
    await S.op.registrarPasso(TERMINO);
  }
  if (gravava) {
    await falar('guardado');
  } else if (!quieto || comTermino) {
    await resumo.falarTexto(comTermino ? 'Término registrado.' : 'Fora do Modo Bolso.');
  }
  vibrar(250);
  if (S.stream) {
    S.stream.getTracks().forEach((t) => t.stop());
  }
  S.stream = null;
  if (S.wake) {
    S.wake.release().catch(() => {});
  }
  S.wake = null;
  if (S.bateria) {
    S.bateria.onlevelchange = null;
  }
  S.bateria = null;
  S.estado = 'fora';
  S.trecho = null;
  document.body.classList.remove('no-bolso');
  const el = document.getElementById('modoBolso');
  if (el) {
    el.classList.remove('confirmando', 'gravando');
  }
  if (S.tinhaClaro) {
    document.body.classList.add('tema-claro');
  }
  const op = S.op;
  S.op = null;
  await op.aoSair();
}

/** Saiu da tela da visita com o Modo Bolso aberto (ex.: o Voltar do celular): para de gravar e sai. */
export async function sairSeAtivo() {
  if (ativo() && S.estado !== 'mudando') {
    await sair(false);
  }
}
