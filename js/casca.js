/**
 * @fileoverview Casca do app: menu ⋮, gaveta superior (Sincronização, Configurações, Ajuda),
 * gaveta de telas (Menu), botão Sair e avisos. O modo "O que é isso?" saiu em 20/11/2026: a Ajuda de cada tela está
 * em js/componentes/tutorial.js.
 * Origem: testes/app/t3_casca.html. Decisões: mvp/telas/00_casca.md
 */

import {prefs, definirPreferencia, eventosPreferencias, vibrar, bipar, tipoDeRede} from './core/preferencias.js';
import {pararLeitura} from './core/voz.js';
import {mostrarAvisosDeNovo} from './componentes/tutorial.js';
import {redesenharBarra} from './componentes/barra_tela.js';

const estado = {
  timerAviso: null,
  avisoQueFica: '', // manterAviso
  aoSair: async () => {},
  aoSincronizar: async () => {},
  aoAbrirSincronizacao: () => {},
};

const $ = (id) => document.getElementById(id);

/**
 * @param {{aoSair: function(): !Promise<void>, aoSincronizar: function(): !Promise<void>,
 *     aoAbrirSincronizacao: function(): void}} opcoes
 */
export function iniciarCasca(opcoes) {
  estado.aoSair = opcoes.aoSair;
  estado.aoSincronizar = opcoes.aoSincronizar;
  estado.aoAbrirSincronizacao = opcoes.aoAbrirSincronizacao || (() => {});
  ligarMenuOverflow();
  ligarGavetaSuperior();
  ligarConfiguracoes();
  ligarAjuda();
  ligarGavetaTelas();
  $('btnFooterSair').addEventListener('click', sair);
  window.addEventListener('online', mostrarRede);
  window.addEventListener('offline', mostrarRede);
  mostrarRede();
}

/** Aviso curto no rodapé da tela. @param {string} texto */
/**
 * @param {string} texto
 * @param {number=} ms Quanto tempo fica (avisos longos, como a dica do microfone, ficam mais; 20/12/2026).
 */
export function avisar(texto, ms = 2600) {
  const t = $('toastMsg');
  t.textContent = texto;
  t.classList.add('visivel');
  clearTimeout(estado.timerAviso);
  estado.timerAviso = setTimeout(() => {
    if (estado.avisoQueFica) {
      t.textContent = estado.avisoQueFica; // um aviso curto passou por cima: volta o que fica
    } else {
      t.classList.remove('visivel');
    }
  }, ms);
}

/**
 * Aviso que fica até o fim de uma espera (baixar a versão nova; 14/12/2026).
 * @param {string} texto Vazio: a espera acabou, e o aviso some.
 */
export function manterAviso(texto) {
  const t = $('toastMsg');
  const antes = estado.avisoQueFica;
  estado.avisoQueFica = texto;
  if (texto) {
    clearTimeout(estado.timerAviso);
    t.textContent = texto;
    t.classList.add('visivel');
  } else if (antes && t.textContent === antes) {
    t.classList.remove('visivel');
  }
}

// ---------------------------------------------------------------------------
// Menu ⋮ e gaveta superior
// ---------------------------------------------------------------------------

function ligarMenuOverflow() {
  const overlay = $('popupOverlay');
  $('btnOverflow').addEventListener('click', (e) => {
    e.stopPropagation();
    vibrar(25);
    overlay.classList.toggle('visivel');
  });
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay || e.target.closest('#btnProcurarVersao, #btnTestes')) { // procurar versão e testes: app.js
      overlay.classList.remove('visivel');
    }
  });
  overlay.querySelectorAll('[data-modulo]').forEach((b) => b.addEventListener('click', () => {
    overlay.classList.remove('visivel');
    abrirGaveta(b.dataset.modulo);
  }));
}

/**
 * Abre a gaveta superior numa aba (o botão Nuvem abre a de Sincronização).
 * @param {string} modulo sincronizacao, configuracoes ou ajuda
 */
export function abrirGaveta(modulo) {
  mudarAba(modulo);
  $('scrimTop').classList.add('aberto');
  vibrar(30);
}

export function fecharGaveta() {
  $('scrimTop').classList.remove('aberto');
}

/** @param {string} modulo */
function mudarAba(modulo) {
  document.querySelectorAll('#topSheet [data-aba]').forEach((b) => {
    const ativo = b.dataset.aba === modulo;
    b.classList.toggle('ativo', ativo);
    b.setAttribute('aria-selected', String(ativo));
    $(b.getAttribute('aria-controls')).classList.toggle('ativo', ativo);
  });
  if (modulo === 'sincronizacao') {
    mostrarRede();
    estado.aoAbrirSincronizacao();
  }
}

function ligarGavetaSuperior() {
  const scrim = $('scrimTop');
  scrim.addEventListener('click', (e) => {
    if (e.target === scrim) {
      fecharGaveta();
    }
  });
  document.querySelectorAll('#topSheet [data-aba]').forEach((b) => b.addEventListener('click', () => mudarAba(b.dataset.aba)));
  document.querySelectorAll('[data-acao="fechar-gaveta"]').forEach((b) => b.addEventListener('click', fecharGaveta));
  $('btnSincronizar').addEventListener('click', sincronizar);
}

// ---------------------------------------------------------------------------
// Sincronização
// ---------------------------------------------------------------------------

function mostrarRede() {
  const badge = $('badgeRedeStatus');
  if (!badge) {
    return;
  }
  const rede = tipoDeRede();
  if (!navigator.onLine) {
    badge.textContent = '🔴 Sem internet';
  } else if (rede === 'wifi' || rede === 'ethernet') {
    badge.textContent = '🟢 Wi-Fi';
  } else if (rede === 'cellular') {
    badge.textContent = '🟡 Dados móveis';
  } else {
    badge.textContent = '🟢 Com internet';
  }
}

/** "Sincronizar agora": quem chama decide sobre a internet e os dados móveis (js/componentes/painel_sync.js). */
async function sincronizar() {
  vibrar(35);
  await estado.aoSincronizar();
}

// ---------------------------------------------------------------------------
// Configurações (cada controle tem data-pref com a chave da preferência)
// ---------------------------------------------------------------------------

function ligarConfiguracoes() {
  document.querySelectorAll('[data-pref]').forEach((controle) => {
    const chave = controle.dataset.pref;
    if (controle instanceof HTMLInputElement) {
      controle.checked = Boolean(prefs[chave]);
      controle.addEventListener('change', async () => {
        await definirPreferencia(chave, controle.checked);
        vibrar(25);
        bipar(600);
        if (chave === 'ajudarApp') {
          avisar(controle.checked ? 'Obrigado! O app vai mandar como está sendo usado, nunca o que você escreve.' :
            'Desligado: o app não manda mais como está sendo usado.');
        }
        if (chave === 'somenteWifi') {
          avisar(controle.checked ? '📶 Vai sincronizar só no Wi-Fi' : '📶 Vai sincronizar no Wi-Fi e nos dados móveis');
        }
      });
    } else if (controle instanceof HTMLSelectElement) {
      controle.value = String(prefs[chave]);
      controle.addEventListener('change', async () => {
        await definirPreferencia(chave, controle.value);
        vibrar(25);
        if (chave === 'trancar') {
          avisar('O app tranca depois de ' + (controle.value === '1' ? '1 minuto' : controle.value + ' minutos') +
            ' parado.');
        }
        if (chave === 'envio') {
          avisar(controle.value === 'quando_mandar' ? 'Vai juntar as mudanças: envie pela Nuvem quando quiser.' :
            'Vai enviar cada mudança assim que salvar.');
        }
      });
    }
  });
  // Mudou em outro lugar (ex.: a tela "Como o app guarda e envia"): o controle mostra o valor novo.
  eventosPreferencias.addEventListener('mudou', (e) => {
    document.querySelectorAll(`[data-pref="${e.detail.chave}"]`).forEach((controle) => {
      if (controle instanceof HTMLInputElement) {
        controle.checked = Boolean(e.detail.valor);
      } else {
        controle.value = String(e.detail.valor);
      }
    });
  });
}

// ---------------------------------------------------------------------------
// Ajuda (gaveta do alto)
// ---------------------------------------------------------------------------

function ligarAjuda() {
  $('btnAvisosAjuda').addEventListener('click', async () => {
    await mostrarAvisosDeNovo();
    vibrar(25);
    fecharGaveta();
    avisar('O ícone de Ajuda volta a pulsar em cada tela.');
    redesenharBarra(); // a tela aberta fica com o ícone pulsando
  });
}

// ---------------------------------------------------------------------------
// Gaveta de telas (botão Menu) e Sair
// ---------------------------------------------------------------------------

function ligarGavetaTelas() {
  const scrim = $('scrimBottom');
  ligarCardsDoMenu();
  $('btnFooterMenu').addEventListener('click', () => {
    vibrar(25);
    scrim.classList.add('aberto');
  });
  scrim.addEventListener('click', (e) => {
    if (e.target === scrim || e.target.closest('.nav-item-btn') || e.target.closest('[data-acao="fechar-telas"]')) {
      scrim.classList.remove('aberto');
    }
  });
}

/** Marca na gaveta de telas a tela atual. @param {string} hash Ex.: '#pessoas' */
export function marcarTelaAtual(hash) {
  document.querySelectorAll('#bottomSheet .nav-item-btn').forEach((a) => {
    const atual = a.getAttribute('href') === hash;
    a.classList.toggle('ativo', atual);
    if (atual) {
      a.setAttribute('aria-current', 'page');
    } else {
      a.removeAttribute('aria-current');
    }
  });
}

/**
 * Cards do menu de Telas (23/12/2026): da primeira vez, fechados; depois, o app lembra se cada um ficou aberto ou
 * fechado.
 */
const CHAVE_CARDS_MENU = 'ssvp_cards_menu';

function ligarCardsDoMenu() {
  let abertos = {};
  try {
    abertos = JSON.parse(localStorage.getItem(CHAVE_CARDS_MENU) || '{}') || {};
  } catch (erro) {
    abertos = {};
  }
  document.querySelectorAll('#bottomSheet .menu-card').forEach((card) => {
    const nome = card.dataset.menuCard;
    card.open = abertos[nome] === true;
    card.addEventListener('toggle', () => {
      abertos[nome] = card.open;
      try {
        localStorage.setItem(CHAVE_CARDS_MENU, JSON.stringify(abertos));
      } catch (erro) {
        // sem armazenamento: vale até fechar o app
      }
    });
  });
}

async function sair() {
  pararLeitura();
  vibrar(50);
  bipar(440);
  await estado.aoSair();
}
