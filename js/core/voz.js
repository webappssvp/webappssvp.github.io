/**
 * @fileoverview Botão central da barra inferior: FALAR (ditado) e OUVIR (leitura em voz alta).
 * - Toque rápido: faz a ação do modo (ditar no campo, ou ler / parar a leitura).
 * - Segurar 0,6 s: troca entre Falar e Ouvir.
 * O ditado vai para o último campo de texto tocado. O que é lido vem da tela atual (definirLeitor).
 * Com o plano pago do Conselho Central (22/12/2026), o Falar grava a fala e o servidor a transforma em texto (rota
 * "ditar"), em vez do ditado do Chrome: assim nomes e assuntos da família vão pelo contrato pago do Gemini.
 * Origem: testes/app/t3_casca.html. Decisões: mvp/telas/00_casca.md
 */

import {vibrar, bipar} from './preferencias.js';
import {paraComplemento, paraEmail, paraFalar, paraLogradouro, paraNumeroDoEndereco} from './numeros_falados.js';

const TEMPO_SEGURAR_MS = 600;

const estado = {
  modo: 'falar', // 'falar' ou 'ouvir'
  lendo: false,
  timer: null,
  foiLongo: false,
  /** @type {?HTMLInputElement|?HTMLTextAreaElement} */
  campo: null,
  /** O ditado em andamento (fica guardado para o Chrome não descartá-lo no meio). */
  reconhecedor: null,
  /** @type {function(): string} */
  leitor: () => '',
  avisar: (texto) => {},
  bloqueado: () => false,
  /** @type {function(): boolean} O Falar usa o servidor (plano pago). */
  ditadoPago: () => false,
  /** @type {?function(!Blob, function(string), number): !Promise<string>} */
  ditarNoServidor: null,
  /** A gravação do ditado pago em andamento: {parar: function()}. */
  gravacao: null,
  /** O áudio do ditado pago está indo ao servidor. */
  enviandoDitado: false,
  /** O microfone do ditado pago está ligando (o segundo toque não abre outra gravação). */
  preparandoDitado: false,
};
const el = {};

/**
 * Cada Falar que terminou (23/12/2026): os Testes (medir_teste.js) comparam o Falar e o teclado em cada campo.
 * 'falou' {campo (id), jeito ('servidor'|'chrome'), ok, falaMs (do bip ao fim da fala), esperaMs (do fim da fala ao
 * texto no campo)}. Nada do que foi falado.
 */
export const eventosFalar = new EventTarget();

/** @param {!Object} detalhe */
function avisarFalar(detalhe) {
  eventosFalar.dispatchEvent(new CustomEvent('falou', {detail: detalhe}));
}

/**
 * @param {{avisar: function(string): void, bloqueado: function(): boolean, ditadoPago: (function(): boolean|undefined),
 *     ditarNoServidor: (function(!Blob): !Promise<string>|undefined)}} opcoes
 *     avisar mostra um aviso curto; bloqueado diz se o modo de ajuda está ligado; ditadoPago diz se o Conselho Central
 *     tem o plano pago, e ditarNoServidor manda a fala gravada e devolve o texto.
 */
export function iniciarBotaoVoz(opcoes) {
  estado.avisar = opcoes.avisar;
  estado.bloqueado = opcoes.bloqueado;
  estado.ditadoPago = opcoes.ditadoPago || (() => false);
  estado.ditarNoServidor = opcoes.ditarNoServidor || null;
  ['btnAudioHub', 'imgMicSvg', 'svgSpeaker', 'svgStop', 'lblAudioTexto'].forEach((id) => {
    el[id] = document.getElementById(id);
  });
  const b = el.btnAudioHub;
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  b.addEventListener('pointerdown', apertar);
  b.addEventListener('pointerup', soltar);
  b.addEventListener('pointerleave', cancelar);
  b.addEventListener('pointercancel', cancelar);
  // Teclado (Enter/Espaço) também aciona, sem o toque longo.
  b.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      acao();
    }
  });

  document.addEventListener('focusin', (e) => {
    const t = e.target;
    if (t instanceof HTMLTextAreaElement || (t instanceof HTMLInputElement && /^(text|search|email|tel|)$/.test(t.type))) {
      estado.campo = t;
    }
  });
  mostrarModo();
}

/**
 * A tela atual diz o que o modo Ouvir lê.
 * @param {function(): string} leitor
 */
/** @return {function(): string} O leitor atual (o tutorial guarda e devolve ao fechar). */
export function leitorAtual() {
  return estado.leitor;
}

/**
 * O campo que o Falar preenche, sem a pessoa tocar nele antes (20/12/2026): no treino da Ajuda, o campo do passo.
 * @param {?HTMLElement} campo
 */
export function definirCampoDoFalar(campo) {
  if (campo) {
    estado.campo = campo;
  }
}

export function definirLeitor(leitor) {
  estado.leitor = leitor || (() => '');
  pararLeitura();
}

function apertar() {
  if (estado.bloqueado()) {
    return;
  }
  estado.foiLongo = false;
  el.btnAudioHub.classList.add('pressionando');
  vibrar(15);
  estado.timer = setTimeout(() => {
    estado.foiLongo = true;
    trocarModo();
  }, TEMPO_SEGURAR_MS);
}

function soltar() {
  if (estado.bloqueado()) {
    return;
  }
  el.btnAudioHub.classList.remove('pressionando');
  clearTimeout(estado.timer);
  if (!estado.foiLongo) {
    acao();
  }
}

function cancelar() {
  el.btnAudioHub.classList.remove('pressionando');
  clearTimeout(estado.timer);
}

function trocarModo() {
  vibrar(60);
  bipar(880);
  pararLeitura();
  estado.modo = estado.modo === 'falar' ? 'ouvir' : 'falar';
  mostrarModo();
  estado.avisar(estado.modo === 'ouvir' ? 'Modo Ouvir: toque para ouvir a tela' : 'Modo Falar: toque num campo e depois aqui');
}

function mostrarModo() {
  const ouvir = estado.modo === 'ouvir';
  el.btnAudioHub.classList.toggle('modo-ouvir', ouvir);
  el.btnAudioHub.classList.toggle('falando-ativo', estado.lendo);
  // toggleAttribute: o <svg> não tem a propriedade hidden, só o atributo.
  el.imgMicSvg.toggleAttribute('hidden', ouvir);
  el.svgSpeaker.toggleAttribute('hidden', !ouvir || estado.lendo);
  el.svgStop.toggleAttribute('hidden', !(ouvir && estado.lendo));
  el.lblAudioTexto.textContent = !ouvir ? 'Falar' : (estado.lendo ? 'Parar' : 'Ouvir');
}

function acao() {
  vibrar(35);
  if (estado.modo === 'falar') {
    ditar();
  } else if (estado.lendo) {
    pararLeitura();
  } else {
    ler(estado.leitor());
  }
}

// ---------------------------------------------------------------------------
// Ouvir
// ---------------------------------------------------------------------------

/** Cada leitura tem um número: o aviso de uma fala cancelada não mexe na leitura seguinte. */
let vezDaLeitura = 0;

/**
 * Divide em frases de até 200 letras: o Chrome pode interromper uma fala muito longa (23/11/2026).
 * @param {string} texto
 * @return {!Array<string>}
 */
function pedacosDeFala(texto) {
  const frases = String(texto).match(/[^.!?;:]+[.!?;:]*\s*/g) || [String(texto)];
  const pedacos = [];
  frases.forEach((frase) => {
    const ultimo = pedacos.length - 1;
    if (ultimo >= 0 && pedacos[ultimo].length + frase.length <= 200) {
      pedacos[ultimo] += frase;
    } else {
      pedacos.push(frase);
    }
  });
  return pedacos;
}

/** @param {string} texto */
function ler(texto) {
  if (!texto) {
    estado.avisar('Nada para ler nesta tela.');
    return;
  }
  if (!('speechSynthesis' in window)) {
    estado.avisar('Este navegador não lê em voz alta.');
    return;
  }
  window.speechSynthesis.cancel();
  const vez = ++vezDaLeitura;
  const terminar = () => {
    if (vez === vezDaLeitura) {
      estado.lendo = false;
      mostrarModo();
    }
  };
  const pedacos = pedacosDeFala(texto);
  pedacos.forEach((pedaco, i) => {
    const fala = new SpeechSynthesisUtterance(paraFalar(pedaco));
    fala.lang = 'pt-BR';
    fala.rate = 0.95; // um pouco mais devagar, para quem tem mais idade
    fala.onstart = () => {
      if (vez === vezDaLeitura) {
        estado.lendo = true;
        mostrarModo();
      }
    };
    fala.onerror = terminar;
    if (i === pedacos.length - 1) {
      fala.onend = terminar;
    }
    window.speechSynthesis.speak(fala);
  });
}

/**
 * Lê um texto em voz alta, fora do modo Ouvir (ex.: o "Ouvir" da gaveta "O que diz a Regra").
 * @param {string} texto
 */
export function lerEmVozAlta(texto) {
  ler(texto);
}

export function pararLeitura() {
  vezDaLeitura++;
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  estado.lendo = false;
  if (el.btnAudioHub) {
    mostrarModo();
  }
}

// ---------------------------------------------------------------------------
// Falar (ditado)
// ---------------------------------------------------------------------------

/**
 * Campo de endereço que converte números falados (15/11/2026): pelo data-voz, ou pelo fim do id
 * (novo_numero, end_complemento, fam_logradouro…).
 * @param {!HTMLElement} campo
 * @return {string} numero, complemento, logradouro ou ''.
 */
function tipoDoCampo(campo) {
  if (campo.dataset.voz) {
    return campo.dataset.voz;
  }
  if (campo.type === 'email' || /_email$/.test(campo.id || '')) {
    return 'email'; // sem espaços nem maiúsculas (24/11/2026)
  }
  if (/_(nome|nome_exibicao|bairro|cidade)$/.test(campo.id || '')) {
    return 'nome'; // nomes de pessoa, família e morador; bairro e cidade (20/12/2026)
  }
  if (/_ponto_referencia$/.test(campo.id || '')) {
    return 'frase'; // "Em frente à igreja": só a primeira letra
  }
  const m = /_(numero|complemento|logradouro)$/.exec(campo.id || '');
  return m ? m[1] : '';
}

/**
 * @param {string} tipo
 * @param {string} texto O que o reconhecedor mandou.
 * @return {string} Número e complemento em algarismos; rua na grafia dos Correios (por extenso); o resto como veio.
 */
/**
 * Nome ditado com as iniciais maiúsculas (20/12/2026): "maria da silva" → "Maria da Silva". Da, de, do, das, dos e
 * "e" ficam minúsculos, menos no começo do campo.
 * @param {string} texto
 * @param {boolean} comeco O campo estava vazio.
 * @return {string}
 */
export function paraNome(texto, comeco = true) {
  return texto.trim().split(/\s+/).map((p, i) => {
    if ((i > 0 || !comeco) && /^(d[aeo]s?|e)$/i.test(p)) {
      return p.toLowerCase();
    }
    return p.charAt(0).toLocaleUpperCase('pt-BR') + p.slice(1);
  }).join(' ');
}

function converterDitado(tipo, texto, comeco = true) {
  if (tipo === 'nome') {
    return paraNome(texto, comeco);
  }
  if (tipo === 'frase') {
    return comeco ? texto.charAt(0).toLocaleUpperCase('pt-BR') + texto.slice(1) : texto;
  }
  if (tipo === 'numero') {
    return paraNumeroDoEndereco(texto);
  }
  if (tipo === 'complemento') {
    return paraComplemento(texto);
  }
  if (tipo === 'logradouro') {
    return paraLogradouro(texto, {datas: 'extenso'}); // a grafia dos Correios ("Avenida Vinte e Três de Maio"; 15/11/2026)
  }
  if (tipo === 'email') {
    return paraEmail(texto);
  }
  return texto;
}

/**
 * O Falar terminou sem ouvir nada (20/12/2026). No Moto E7, a permissão do microfone do Chrome ficou presa: o Chrome
 * recebia só silêncio, e desativar e ativar a permissão no Android resolveu. O aviso ensina isso.
 */
const AVISO_SEM_SOM = 'Não ouvi nada. Fale logo depois do bip. Se acontecer sempre, vá em Configurações → Apps → ' +
  'Chrome → Permissões → Microfone, desative e ative de novo.';

/**
 * Põe o que foi falado no campo, com a conversão do tipo dele.
 * @param {!HTMLInputElement|!HTMLTextAreaElement} campo
 * @param {string} falado
 */
function colocarNoCampo(campo, falado) {
  const tipo = tipoDoCampo(campo);
  // No número, ditar de novo é corrigir: substitui. No e-mail, continua do que já estava (ditar em partes) e
  // converte tudo junto, para não repetir o final. Nos outros campos, junta ao que já estava, com um espaço.
  if (tipo === 'email') {
    campo.value = converterDitado(tipo, campo.value + ' ' + falado);
  } else {
    const texto = converterDitado(tipo, falado, !campo.value.trim());
    campo.value = tipo === 'numero' || !campo.value ? texto : campo.value + ' ' + texto;
  }
  campo.dataset.ditado = 'sim'; // a visita grava relato_origem = VOZ
  campo.dispatchEvent(new Event('input', {bubbles: true}));
  bipar(1046.5);
}

function ditar() {
  if (estado.gravacao) {
    estado.gravacao.parar(); // segundo toque: terminou de falar
    return;
  }
  if (estado.enviandoDitado) {
    estado.avisar('Aguarde: escrevendo o que você falou…');
    return;
  }
  if (estado.preparandoDitado) {
    estado.avisar('Aguarde: ligando o microfone…');
    return;
  }
  const campo = estado.campo && document.contains(estado.campo) ? estado.campo : null;
  if (!campo) {
    estado.avisar('Toque primeiro no campo onde quer escrever.');
    return;
  }
  if (estado.ditadoPago() && estado.ditarNoServidor) {
    estado.preparandoDitado = true;
    ditarPeloServidor(campo).catch((erro) => {
      // Nada pode deixar o Falar preso (22/12/2026: no celular, o app "travou" ao tocar em Falar).
      estado.gravacao = null;
      estado.enviandoDitado = false;
      el.btnAudioHub.classList.remove('gravando-ativo', 'enviando-ditado');
      campo.classList.remove('gravando-voz');
      esconderEtapaDitado();
      estado.avisar('O Falar não funcionou (' + ((erro && (erro.name || erro.message)) || 'erro') + '). Tente de novo ' +
          'ou use o teclado.', 10000);
    }).finally(() => {
      estado.preparandoDitado = false;
    });
    return;
  }
  const Reconhecedor = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Reconhecedor) {
    estado.avisar('Este navegador não reconhece a fala. Use o teclado.');
    return;
  }
  const ligar = (sim) => {
    campo.classList.toggle('gravando-voz', sim);
    el.btnAudioHub.classList.toggle('gravando-ativo', sim);
  };
  try {
    // Guardado em estado (20/12/2026): só numa variável local, o Chrome pode descartar o reconhecedor no meio da
    // fala, e ele termina sem resultado. E nenhuma voz fala junto, para o microfone ouvir só a pessoa.
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    const rec = new Reconhecedor();
    estado.reconhecedor = rec;
    rec.lang = 'pt-BR';
    rec.continuous = false;
    rec.interimResults = false;
    rec.onstart = () => {
      ligar(true);
      bipar(700);
      estado.avisar('🎙️ Pode falar…');
    };
    let ouviu = false;
    rec.onresult = (e) => {
      ouviu = true;
      colocarNoCampo(campo, e.results[0][0].transcript);
      avisarFalar({campo: campo.id, jeito: 'chrome', ok: true, falaMs: 0, esperaMs: 0});
    };
    // O motivo vai no aviso (20/12/2026): no celular, o Falar bipava e não escrevia nada, sem dizer por quê.
    rec.onerror = (e) => {
      ouviu = true; // o aviso do erro basta
      if (e.error === 'no-speech' || e.error === 'audio-capture') {
        estado.avisar(AVISO_SEM_SOM, 10000);
        return;
      }
      const motivo = {'not-allowed': 'falta permitir o microfone', 'network': 'sem internet (o Falar precisa dela)',
        'aborted': 'o ditado foi interrompido'}[e.error] || e.error;
      estado.avisar('Não consegui ouvir: ' + motivo + '. Tente de novo.');
    };
    rec.onend = () => {
      ligar(false);
      if (estado.reconhecedor === rec) {
        estado.reconhecedor = null;
      }
      if (!ouviu) {
        estado.avisar(AVISO_SEM_SOM, 10000);
      }
    };
    rec.start();
  } catch (erro) {
    ligar(false);
    estado.avisar('Precisa permitir o uso do microfone.');
  }
}

// ---------------------------------------------------------------------------
// Falar pelo servidor (plano pago, 22/12/2026)
// ---------------------------------------------------------------------------

/**
 * Card das etapas do ditado pago, logo acima do Falar (22/12/2026): o resultado leva alguns segundos, e a pessoa vê
 * onde está. Amarelo: a fala indo ou a resposta voltando; verde: o servidor transcrevendo.
 */
// Ícones animados (22/12/2026): nuvem com a seta subindo (enviando) e descendo (recebendo); barrinhas de som e linhas de
// texto aparecendo (transcrevendo: a fala virando escrita). A animação fica em css/casca.css (.card-ditado).
const NUVEM = '<path class="nuvem" d="M7 19h10.5a4 4 0 0 0 .6-7.96A6 6 0 0 0 6.4 9.6 4.75 4.75 0 0 0 7 19z"/>';
const ICONES_DITADO = {
  sobe: NUVEM + '<g class="seta seta-sobe"><path d="M12 16.5v-5.5"/><path d="M9.6 13.3 12 10.9l2.4 2.4"/></g>',
  desce: NUVEM + '<g class="seta seta-desce"><path d="M12 10.5V16"/><path d="M9.6 13.7 12 16.1l2.4-2.4"/></g>',
  escreve: '<g class="som"><path d="M3 10v4"/><path d="M6 7v10"/><path d="M9 9v6"/></g>' +
    '<g class="linhas"><path pathLength="1" d="M13 8h8"/><path pathLength="1" d="M13 12h8"/><path pathLength="1" d="M13 16h5"/></g>',
};
const ETAPAS_DITADO = {
  enviando: {texto: 'Enviando', cor: 'amarela', icone: 'sobe'},
  transcrevendo: {texto: 'Transcrevendo', cor: 'verde', icone: 'escreve'},
  resposta: {texto: 'Recebendo', cor: 'amarela', icone: 'desce'},
};

/** @param {string} etapa enviando, transcrevendo ou resposta. */
function mostrarEtapaDitado(etapa) {
  const info = ETAPAS_DITADO[etapa];
  if (!info) {
    return;
  }
  let card = document.getElementById('cardDitado');
  if (!card) {
    card = document.createElement('div');
    card.id = 'cardDitado';
    card.className = 'card-ditado';
    card.setAttribute('role', 'status');
    card.setAttribute('aria-live', 'polite');
    document.body.appendChild(card);
  }
  if (card.dataset.etapa !== etapa) {
    card.innerHTML = '<svg class="card-ditado-icone" viewBox="0 0 24 24" aria-hidden="true">' +
      ICONES_DITADO[info.icone] + '</svg><span>' + info.texto + '…</span>';
  }
  card.dataset.etapa = etapa;
  card.dataset.cor = info.cor;
  card.classList.add('visivel');
}

function esconderEtapaDitado() {
  const card = document.getElementById('cardDitado');
  if (card) {
    card.classList.remove('visivel');
  }
}

/** Até 58 s por vez (o servidor aceita 1 minuto). */
const DITADO_MAX_MS = 58000;
/** Depois de ouvir fala, este tempo em silêncio termina a gravação (como o ditado do Chrome). */
const DITADO_SILENCIO_MS = 1800;
/** Sem fala nenhuma neste tempo, desiste. */
const DITADO_SEM_FALA_MS = 8000;

/**
 * Grava a fala, para sozinho no silêncio (ou no segundo toque), manda ao servidor e põe o texto no campo. Sem
 * internet, não usa o ditado do Chrome (ele também mandaria a fala ao Google, fora do contrato pago): pede o teclado.
 * @param {!HTMLInputElement|!HTMLTextAreaElement} campo
 */
async function ditarPeloServidor(campo) {
  if (!navigator.onLine) {
    estado.avisar('Sem internet, o Falar não funciona. Use o teclado.');
    return;
  }
  if (!navigator.mediaDevices || !window.MediaRecorder) {
    estado.avisar('Este navegador não grava a fala. Use o teclado.');
    return;
  }
  const ligar = (sim) => {
    campo.classList.toggle('gravando-voz', sim);
    el.btnAudioHub.classList.toggle('gravando-ativo', sim);
  };
  if (window.speechSynthesis) {
    window.speechSynthesis.cancel(); // nenhuma voz fala junto
  }
  estado.avisar('Ligando o microfone…');
  let stream;
  try {
    // Com prazo: se o celular não liga o microfone, o Falar avisa em vez de ficar parado.
    stream = await Promise.race([
      navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: true}}),
      new Promise((ok, falhar) => setTimeout(() => falhar(new Error('o microfone não respondeu')), 15000)),
    ]);
  } catch (erro) {
    estado.avisar(erro && erro.name === 'NotAllowedError' ? 'Precisa permitir o uso do microfone.' :
      'Não consegui ligar o microfone (' + ((erro && (erro.message || erro.name)) || 'erro') + '). Feche outros ' +
      'apps que usam o microfone e tente de novo.', 10000);
    return;
  }
  const soltarMicrofone = () => stream.getTracks().forEach((t) => t.stop());
  const tipo = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((m) => MediaRecorder.isTypeSupported(m)) || '';
  // 24 kbit/s bastam para a voz e deixam o áudio perto de 10 vezes menor que o WAV (chega mais rápido ao servidor).
  // Se o celular recusar a taxa, grava como ele quiser.
  let rec;
  try {
    rec = new MediaRecorder(stream, tipo ? {mimeType: tipo, audioBitsPerSecond: 24000} : {audioBitsPerSecond: 24000});
  } catch (erro) {
    try {
      rec = new MediaRecorder(stream, tipo ? {mimeType: tipo} : undefined);
    } catch (erro2) {
      soltarMicrofone();
      throw erro2;
    }
  }
  const partes = [];
  rec.ondataavailable = (e) => {
    if (e.data && e.data.size) {
      partes.push(e.data);
    }
  };
  // Medidor de volume: acha a fala e o silêncio depois dela.
  let ctx = null;
  let medidor = null;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {}); // depois da espera do microfone, o navegador pode criá-lo parado
    }
    const analisador = ctx.createAnalyser();
    analisador.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(analisador);
    const amostras = new Float32Array(analisador.fftSize);
    medidor = () => {
      analisador.getFloatTimeDomainData(amostras);
      let soma = 0;
      for (let i = 0; i < amostras.length; i++) {
        soma += amostras[i] * amostras[i];
      }
      return Math.sqrt(soma / amostras.length);
    };
  } catch (erro) {
    medidor = null; // sem medidor: para no segundo toque ou no tempo máximo
  }
  const inicio = Date.now();
  let ouviuFala = false;
  let ultimaFala = 0;
  // O ruído do ambiente, medido no começo. Com teto: quem fala logo no bip não pode virar "ruído", senão a fala nunca
  // passaria dele e o app diria "Não ouvi nada" (22/12/2026).
  let base = 0;
  let leituras = 0;
  let parado = false;
  let porToque = false; // a pessoa tocou para terminar: manda o áudio mesmo sem o medidor ter achado fala
  let relogio = null;
  let fimDaFala = 0;
  const parar = (toque) => {
    if (parado) {
      return;
    }
    parado = true;
    fimDaFala = Date.now();
    porToque = toque === true;
    clearInterval(relogio);
    if (rec.state !== 'inactive') {
      rec.stop();
      // Se o gravador não avisar que parou, o Falar não fica preso.
      setTimeout(() => {
        if (!terminou) {
          terminar();
        }
      }, 3000);
    } else if (!terminou) {
      terminar();
    }
  };
  estado.gravacao = {parar: () => parar(true)};
  relogio = setInterval(() => {
    const agora = Date.now();
    if (agora - inicio > DITADO_MAX_MS) {
      parar();
      return;
    }
    if (!medidor) {
      return;
    }
    const nivel = medidor();
    leituras++;
    if (leituras <= 3) {
      base = Math.min(0.015, Math.max(base, nivel));
      return;
    }
    if (nivel > Math.max(0.02, base * 2.5)) {
      ouviuFala = true;
      ultimaFala = agora;
    } else if (ouviuFala && agora - ultimaFala > DITADO_SILENCIO_MS) {
      parar();
    } else if (!ouviuFala && agora - inicio > DITADO_SEM_FALA_MS) {
      parar();
    }
  }, 100);
  let terminou = false;
  const terminar = async () => {
    if (terminou) {
      return;
    }
    terminou = true;
    soltarMicrofone();
    if (ctx) {
      ctx.close().catch(() => {});
    }
    estado.gravacao = null;
    ligar(false);
    const medida = (ok) => avisarFalar({campo: campo.id, jeito: 'servidor', ok, falaMs: (fimDaFala || Date.now()) - inicio,
      esperaMs: Date.now() - (fimDaFala || Date.now())});
    if (medidor && !ouviuFala && !porToque) {
      estado.avisar(AVISO_SEM_SOM, 10000);
      medida(false);
      return;
    }
    estado.enviandoDitado = true;
    el.btnAudioHub.classList.add('enviando-ditado');
    try {
      const texto = await estado.ditarNoServidor(new Blob(partes, {type: rec.mimeType || tipo || 'audio/webm'}),
          mostrarEtapaDitado, (Date.now() - inicio) / 1000);
      esconderEtapaDitado();
      if (!texto) {
        estado.avisar(AVISO_SEM_SOM, 10000);
      } else if (!document.contains(campo)) {
        estado.avisar('A tela mudou antes de o texto chegar. Toque no campo e fale de novo.');
      } else {
        // Campo de uma linha (nome, rua, número, e-mail): sem o ponto final que o Gemini põe (22/12/2026). No relato
        // (textarea), a pontuação fica.
        colocarNoCampo(campo, campo instanceof HTMLTextAreaElement ? texto : texto.replace(/[\s.!?…;,]+$/, ''));
        estado.avisar('Pronto.');
      }
      medida(Boolean(texto) && document.contains(campo));
    } catch (erro) {
      esconderEtapaDitado();
      medida(false);
      estado.avisar(erro && erro.message ? erro.message : 'Não deu para ouvir agora. Tente de novo ou use o teclado.',
          10000);
    } finally {
      estado.enviandoDitado = false;
      el.btnAudioHub.classList.remove('enviando-ditado');
    }
  };
  rec.onstop = terminar;
  try {
    rec.start(1000);
  } catch (erro) {
    clearInterval(relogio);
    estado.gravacao = null;
    soltarMicrofone();
    if (ctx) {
      ctx.close().catch(() => {});
    }
    throw erro;
  }
  ligar(true);
  bipar(700);
  estado.avisar('🎙️ Pode falar… Ao terminar, espere um instante ou toque em Falar.');
}
