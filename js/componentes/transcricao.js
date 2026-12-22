/**
 * @fileoverview Transcrição do relato gravado no Modo Bolso (29/11/2026; entrega 2, a partir do T4).
 *
 * Cada trecho é decifrado, convertido em WAV de 16 kHz mono e cortado em pedaços de até 110 segundos (o script do CC
 * aceita até 120). Os pedaços vão um por vez à rota "transcrever" do script do CC (Transcricao.gs), que chama o
 * Gemini com a chave do Conselho Central. O último pedaço vai com o texto dos anteriores: o Gemini devolve, numa
 * chamada só, o relato inteiro sem os combinados, os combinados e o resumo para a ata. Os trechos que o
 * vicentino marcou como "Combinados" vão como combinados já separados.
 */

const SEGUNDOS_POR_PEDACO = 110;
/** A transcrição de um pedaço pode passar dos 30 s de espera de sempre. */
const ESPERA_MS = 300000;

/** Amostras (Float32, 16 kHz, mono) → WAV PCM de 16 bits. @param {!Float32Array} amostras @return {!Uint8Array} */
function paraWav(amostras) {
  const b = new DataView(new ArrayBuffer(44 + amostras.length * 2));
  const texto = (i, t) => [...t].forEach((c, j) => b.setUint8(i + j, c.charCodeAt(0)));
  texto(0, 'RIFF'); b.setUint32(4, 36 + amostras.length * 2, true); texto(8, 'WAVE'); texto(12, 'fmt ');
  b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 16000, true);
  b.setUint32(28, 32000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); texto(36, 'data');
  b.setUint32(40, amostras.length * 2, true);
  for (let i = 0; i < amostras.length; i++) {
    b.setInt16(44 + i * 2, Math.max(-1, Math.min(1, amostras[i])) * 0x7fff, true);
  }
  return new Uint8Array(b.buffer);
}

/** Uint8Array → base64, em blocos (btoa de uma vez estoura a pilha com áudios grandes). @return {string} */
function emBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(s);
}

/** @type {?AudioContext} */
let ctx = null;

/**
 * Um trecho (webm ou mp4) → pedaços WAV de até SEGUNDOS_POR_PEDACO, em 16 kHz mono.
 * @param {!Blob} blob
 * @return {!Promise<!Array<!Uint8Array>>}
 */
async function pedacosWav(blob) {
  ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
  const audio = await ctx.decodeAudioData(await blob.arrayBuffer());
  const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(audio.duration * 16000)), 16000);
  const fonte = off.createBufferSource();
  fonte.buffer = audio;
  fonte.connect(off.destination);
  fonte.start();
  const amostras = (await off.startRendering()).getChannelData(0);
  const tamanho = SEGUNDOS_POR_PEDACO * 16000;
  const saida = [];
  for (let i = 0; i < amostras.length; i += tamanho) {
    saida.push(paraWav(amostras.subarray(i, i + tamanho)));
  }
  return saida;
}

/** Neste aparelho, o Gemini recusou o áudio comprimido: o ditado vai em WAV (22/12/2026). */
const CHAVE_DITADO_WAV = 'ssvp_ditado_wav';

/**
 * Ditado do botão "Falar" com o plano pago (22/12/2026): a fala gravada (até 1 minuto) → texto, pela rota "ditar".
 * Vai o áudio comprimido que o navegador gravou, perto de 10 vezes menor que o WAV (script 0.55.0). Se o servidor ou
 * o Gemini recusarem, manda de novo em WAV; recusa de formato fica guardada, e o aparelho passa a mandar só WAV.
 * @param {!Blob} blob A gravação (webm ou mp4).
 * @param {function(string, !Object): !Promise<!Object>} chamar
 * @param {function(string)=} aoAvancar As etapas: 'enviando', 'transcrevendo', 'resposta'.
 * @param {number=} segundos A duração da gravação.
 * @return {!Promise<string>} O texto ('' sem fala). Lança o erro do servidor (ex.: limite do dia).
 */
export async function ditarAudio(blob, chamar, aoAvancar, segundos) {
  const avancar = aoAvancar || (() => {});
  avancar('enviando');
  const formato = String(blob.type || '').split(';')[0];
  let soWav = false;
  try {
    soWav = localStorage.getItem(CHAVE_DITADO_WAV) === 'sim';
  } catch (erro) {
    soWav = false;
  }
  if (!soWav && /^audio\/(webm|ogg|mp4|aac|mpeg)$/.test(formato) && segundos > 0) {
    try {
      const r = await chamar('ditar', {audio_base64: emBase64(new Uint8Array(await blob.arrayBuffer())), formato,
        segundos: Math.round(segundos * 10) / 10, _esperaMs: 90000, _aoAvancar: aoAvancar});
      return String(r.texto || '').trim();
    } catch (erro) {
      // Limites, idade, plano e falta de internet valem para o WAV também: não adianta mandar de novo.
      if (!['AUDIO_INVALIDO', 'TRANSCRICAO_FALHOU'].includes(erro.codigo)) {
        throw erro;
      }
      if (erro.codigo === 'AUDIO_INVALIDO' || /mime|format|unsupported|invalid|inv[aá]lid/i.test(erro.message || '')) {
        try {
          localStorage.setItem(CHAVE_DITADO_WAV, 'sim');
        } catch (e) {
          // sem armazenamento: tenta o comprimido de novo na próxima vez
        }
      }
      avancar('enviando');
    }
  }
  const wavs = await pedacosWav(blob);
  const r = await chamar('ditar', {audio_base64: emBase64(wavs[0]), _esperaMs: 90000, _aoAvancar: aoAvancar});
  return String(r.texto || '').trim();
}

/**
 * Transcreve os trechos.
 * @param {{trechos: !Array<{id: string, parte: string}>, idVisita: string,
 *     blobDe: function(string): !Promise<?Blob>, chamar: function(string, !Object): !Promise<!Object>,
 *     aoAvancar: function(string), treino: (boolean|undefined)}} op treino: comércio de treino, onde "em promoção"
 *     faz o papel de "combinamos" (07/12/2026).
 * @return {!Promise<{relato: string, combinados: string, resumo: string, avisos: !Array<string>, segundos: number,
 *     completo: boolean, feitos: !Array<string>, atencao: boolean}>} atencao: o relato fala de risco à vida (não vai ao
 *     resumo; proposta H da TCC). feitos: os trechos que saíram. Lança o erro do servidor (ex.: limite
 *     do dia), com o que já saiu em erro.parcial.
 */
export async function transcrever(op) {
  const inicio = Date.now();
  const textos = {relato: [], combinados: []};
  const avisos = [];
  const feitos = [];
  let completo = null;
  const resultado = () => {
    let relato = textos.relato.join('\n\n');
    let combinados = textos.combinados.join(' ');
    if (completo) {
      relato = completo.relato;
      combinados = completo.combinados;
    } else {
      // Sem a resposta completa (servidor antigo ou fora do formato): o corte pela palavra "combinamos" (no comércio de
      // treino, também "em promoção"; 07/12/2026).
      const achado = relato.match(op.treino ? /\b(em promo[çc][ãa]o|combinamos)\b[\s:,.-]*/i : /\bcombinamos\b[\s:,.-]*/i);
      if (achado) {
        combinados = [relato.slice(achado.index + achado[0].length).trim(), combinados].filter(Boolean).join(' ');
        relato = relato.slice(0, achado.index).trim();
      }
    }
    return {relato, combinados, resumo: completo ? completo.resumo || '' : '',
      nomes: completo && Array.isArray(completo.nomes) ? completo.nomes.map(String) : [], avisos, feitos,
      atencao: Boolean(completo && completo.atencao === true),
      segundos: Math.round((Date.now() - inicio) / 1000), completo: Boolean(completo)};
  };
  try {
    op.aoAvancar('Preparando o áudio…');
    const preparados = [];
    for (const t of op.trechos) {
      const blob = await op.blobDe(t.id);
      if (blob) {
        preparados.push({t, wavs: await pedacosWav(blob)});
      }
    }
    const total = preparados.reduce((s, p) => s + p.wavs.length, 0);
    if (!total) {
      throw new Error('Não há áudio para transcrever neste celular.');
    }
    let feitosPedacos = 0;
    for (let i = 0; i < preparados.length; i++) {
      const {t, wavs} = preparados[i];
      const doTrecho = [];
      for (let j = 0; j < wavs.length; j++) {
        feitosPedacos++;
        const ultimo = feitosPedacos === total;
        op.aoAvancar('Transcrevendo o trecho ' + (i + 1) + ' de ' + preparados.length +
          (wavs.length > 1 ? ' (parte ' + (j + 1) + ' de ' + wavs.length + ')' : '') + (ultimo ? ' e fazendo o resumo' : '') + '…');
        const pedido = {id_visita: op.idVisita, parte: feitosPedacos, audio_base64: emBase64(wavs[j]), _esperaMs: ESPERA_MS};
        if (ultimo) {
          Object.assign(pedido, {ultimo: true, anteriores: textos.relato.concat(doTrecho).join('\n\n'),
            combinados_marcados: textos.combinados.join(' '), treino: op.treino === true});
        }
        const r = await op.chamar('transcrever', pedido);
        if (op.aoContar) {
          op.aoContar(r); // quantas visitas já contam no limite de hoje
        }
        if (r.texto) {
          doTrecho.push(r.texto);
        }
        if (r.aviso) {
          avisos.push(r.aviso);
        }
        if (ultimo && r.relato !== undefined) {
          completo = r;
        }
      }
      textos[t.parte === 'combinados' ? 'combinados' : 'relato'].push(...doTrecho);
      feitos.push(t.id);
    }
    return resultado();
  } catch (erro) {
    erro.parcial = resultado();
    throw erro;
  }
}
