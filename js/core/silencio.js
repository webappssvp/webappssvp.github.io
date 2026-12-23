/**
 * @fileoverview Silêncio do DEV (23/12/2026): com a conta DEV, a opção "Silêncio (DEV)" das Configurações cala o app
 * inteiro, para testar em reunião, na igreja ou com o robô dos Testes sem incomodar ninguém.
 *
 * Em vez de mexer em cada tela, cala as três saídas de som do navegador:
 * - a voz do celular (speechSynthesis): não fala, e avisa logo o fim da fala, para quem espera por ele seguir;
 * - os áudios (<audio>, new Audio): tocam mudos;
 * - o Web Audio (bipes, falas e toques do Modo Bolso): o que vai para o alto-falante passa por um volume zero.
 * O microfone (Falar) e a vibração não mudam. Só é instalado na primeira vez que o silêncio liga.
 */

let ligado = false;
let instalado = false;

/** Volume de cada AudioContext, no caminho para o alto-falante. @type {!WeakMap<!BaseAudioContext, !GainNode>} */
const volumes = new WeakMap();
/** @type {!Array<*>} Referências aos volumes criados (WeakRef quando há). */
const volumesCriados = [];

/** Os áudios que este módulo emudeceu (voltam ao normal quando o silêncio desliga). */
const mudos = new Set();

/** @return {boolean} O silêncio está ligado. */
export function emSilencio() {
  return ligado;
}

/**
 * Liga ou desliga o silêncio.
 * @param {boolean} sim
 */
export function silenciar(sim) {
  ligado = Boolean(sim);
  if (ligado && !instalado) {
    instalar();
  }
  if (ligado && window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
  if (!ligado) {
    mudos.forEach((a) => {
      a.muted = false;
    });
    mudos.clear();
  } else {
    document.querySelectorAll('audio, video').forEach(emudecer);
  }
  if (instalado) {
    // os volumes já criados seguem o interruptor
    volumesCriados.forEach((ref) => {
      const g = ref.deref ? ref.deref() : ref;
      if (g) {
        g.gain.value = ligado ? 0 : 1;
      }
    });
  }
}

/** @param {!HTMLMediaElement} a */
function emudecer(a) {
  if (!a.muted) {
    a.muted = true;
    mudos.add(a);
  }
}

function instalar() {
  instalado = true;
  // A voz do celular
  const sintese = window.speechSynthesis;
  if (sintese && typeof sintese.speak === 'function') {
    const falarDeVerdade = sintese.speak.bind(sintese);
    sintese.speak = (fala) => {
      if (!ligado) {
        falarDeVerdade(fala);
        return;
      }
      // Finge que falou: quem espera o "end" (o treino da Ajuda, o resumo falado) segue em frente.
      setTimeout(() => {
        try {
          fala.dispatchEvent(new Event('start'));
          fala.dispatchEvent(new Event('end'));
        } catch (erro) {
          // fala sem eventos: nada a avisar
        }
      }, 50);
    };
  }
  // Os áudios
  if (typeof HTMLMediaElement !== 'undefined') {
    const tocar = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function() {
      if (ligado) {
        emudecer(this);
      }
      return tocar.apply(this, arguments);
    };
  }
  // O Web Audio: o que liga direto no alto-falante passa por um volume deste módulo.
  if (typeof AudioNode !== 'undefined') {
    const ligar = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function(destino, ...resto) {
      if (destino && typeof AudioDestinationNode !== 'undefined' && destino instanceof AudioDestinationNode) {
        const ctx = destino.context;
        let volume = volumes.get(ctx);
        if (!volume) {
          volume = ctx.createGain();
          volume.gain.value = ligado ? 0 : 1;
          ligar.call(volume, destino);
          volumes.set(ctx, volume);
          volumesCriados.push(typeof WeakRef !== 'undefined' ? new WeakRef(volume) : volume);
        }
        return ligar.call(this, volume, ...resto);
      }
      return ligar.call(this, destino, ...resto);
    };
  }
}
