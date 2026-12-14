/**
 * @fileoverview Card "Instalar no celular", no painel de entrar, logo abaixo do botão Entrar (13/12/2026).
 * O mesmo desenho do Caminhar e dos outros PWAs:
 * - App aberto pelo ícone (instalado): o card não aparece.
 * - Chrome e Edge oferecem o pedido de instalação (beforeinstallprompt): aparece o botão "Instalar", que abre a
 *   janela do próprio navegador.
 * - Sem esse pedido (iPhone, iPad e alguns navegadores): o passo a passo daquele aparelho.
 */

import {tipoDeAparelho} from '../core/uso.js';
import {avisar} from '../casca.js';

const PASSOS_APPLE = [
  'Abra este endereço no <strong>Safari</strong>.',
  'Toque em <strong>Compartilhar</strong> (o quadrado com uma seta para cima).',
  'Role a lista e toque em <strong>Adicionar à Tela de Início</strong>.',
  'Toque em <strong>Adicionar</strong>. Depois, abra o app pelo ícone e entre por lá.',
];

/** Os passos de cada aparelho, com os nomes de tipoDeAparelho(). */
const PASSOS = {
  'iPhone': PASSOS_APPLE,
  'iPad': PASSOS_APPLE,
  'Android': [
    'Toque no menu do navegador (os três pontinhos).',
    'Toque em <strong>Instalar app</strong> ou <strong>Adicionar à tela inicial</strong>.',
    'Confirme. O ícone aparece na tela do celular.',
  ],
  'Computador': [
    'Abra este endereço no <strong>Chrome</strong> ou no <strong>Edge</strong>.',
    'Clique no ícone de instalar, no fim da barra de endereço.',
  ],
};

/** O pedido do navegador, guardado até a pessoa tocar em Instalar. Só pode ser usado uma vez. */
let pedido = null;
/** Redesenha o card, depois de montado. */
let atualizar = () => {};

// Ao carregar o módulo, e não ao montar o card: o pedido pode chegar antes.
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  pedido = e;
  atualizar();
});
window.addEventListener('appinstalled', () => {
  pedido = null;
  document.getElementById('cardInstalar')?.setAttribute('hidden', '');
});

/** @return {boolean} O app foi aberto pelo ícone. */
function abertoPeloIcone() {
  return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

/** @return {string} */
export function htmlInstalar() {
  const aparelho = tipoDeAparelho();
  const onde = aparelho === 'Computador' ? 'computador' : aparelho === 'iPad' ? 'iPad' : 'celular';
  return `
    <details class="sobre-pergunta card-instalar" id="cardInstalar" hidden>
      <summary><span class="card-instalar-titulo">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20h14v-2H5v2zM19 9h-4V3H9v6H5l7 7 7-7z"/></svg>
        Instalar no ${onde}</span></summary>
      <div class="sobre-resposta">
        <p>O app abre por um ícone, como os outros, e não passa pela loja de aplicativos. Ocupa pouco espaço.</p>
        <button type="button" class="btn-submit" id="btnInstalar" hidden>Instalar</button>
        <div id="passosInstalar">
          <ol>${PASSOS[aparelho].map((p) => `<li>${p}</li>`).join('')}</ol>
          <p>Se já instalou, abra pelo ícone.</p>
        </div>
      </div>
    </details>`;
}

/** Liga o card, depois que o HTML dele está na página. */
export function ligarInstalar() {
  const card = document.getElementById('cardInstalar');
  const botao = document.getElementById('btnInstalar');
  const passos = document.getElementById('passosInstalar');
  atualizar = () => {
    card.hidden = abertoPeloIcone();
    botao.hidden = !pedido;
    passos.hidden = Boolean(pedido);
  };
  botao.addEventListener('click', async () => {
    if (!pedido) {
      return;
    }
    const usado = pedido;
    pedido = null;
    let aceitou = false;
    try {
      await usado.prompt();
      aceitou = (await usado.userChoice).outcome === 'accepted';
    } catch {
      // O navegador não abriu a janela: fica o passo a passo.
    }
    atualizar();
    if (aceitou) {
      card.hidden = true;
      avisar('Instalando. Depois, abra pelo ícone do app.');
    }
  });
  atualizar();
}
