/**
 * @fileoverview Tutorial de cada tela (pedido de 20/11/2026; substitui o modo "O que é isso?").
 *
 * - O botão "Ajuda" fica na barra da tela (barra_tela.js) quando a tela tem tutorial (tutoriais.js).
 * - Em cada tela, o ícone da Ajuda pulsa até ser tocado ali (23/11/2026, no lugar do aviso que cobria o conteúdo;
 *   config "tutoriais_vistos", neste aparelho).
 * - O card flutuante ocupa a largura da tela, fica logo acima ou logo abaixo do elemento explicado (no lado com mais
 *   espaço) e uma seta liga os dois. O elemento ganha destaque (o resto escurece). ‹ e › passam os passos; ✕ fecha.
 * - Rolando a tela, o card acompanha o elemento; se o elemento sai da tela, o card fica na borda.
 * - O passo cujo elemento não está na tela é pulado. A tela continua usável: tocar em algo que troca de tela fecha
 *   o tutorial.
 * - Ouvir lê o passo aberto. O uso vai para a aba "uso" (tipo tutorial: aberto, terminou ou até que passo foi).
 * - O botão Ajuda fica em todas as telas, também no login (22/11/2026). Com login, ele pergunta: "Conhecer esta tela" ou
 *   "Praticar". No treino (tutoriais.js, TREINOS), a pessoa faz cada passo de verdade: acertou, "Ótimo! Próximo passo";
 *   errou, "Tente de novo" com uma explicação mais detalhada, e o toque errado não tem efeito. Depois de dois erros, o
 *   elemento pulsa e aparece "Mostrar para mim". O treino grava de verdade (ambiente de homologação).
 * - Ajuda com voz (11/12/2026; o card perto do alvo atrapalhava): nos passos e no treino, uma faixa fina embaixo (no
 *   alto quando o alvo está embaixo), um anel no alvo sem escurecer a tela, um círculo pulsando onde tocar (treino) e a
 *   voz do celular lendo cada passo (🔈/🔇 liga e desliga, guardado no aparelho). Os botões do fone seguem o Modo Bolso:
 *   1 toque pausa ou repete; 2 toques, o próximo passo (no treino, faz o passo ou Continua); 3 toques, o anterior (no
 *   treino, repete, se não der para voltar). O card fica só no "Como quer aprender?".
 * - A faixa (13/12/2026): no alto, a tarefa ou a tela e o passo ("Cadastrar pessoa 1/6") e os controles, com os ícones
 *   do Material: passo anterior, pausar ou ouvir de novo, próximo passo, som, texto e fechar. Os três primeiros fazem o
 *   mesmo que os botões do fone.
 * - O olho (14/12/2026) oculta o título e o texto do passo, para ver mais da tela; a voz e os botões continuam. O erro do
 *   treino mostra o texto até o passo seguinte, e sem a voz a ajuda sempre abre com o texto.
 * - O nome da tarefa arrasta a faixa para cima ou para baixo (14/12/2026); um toque nele troca entre o alto e o fim da
 *   tela. O lugar vale para os passos seguintes, até fechar, menos quando cobriria o elemento do passo.
 */

import * as db from '../core/db.js';
import {prefs, vibrar} from '../core/preferencias.js';
import {definirCampoDoFalar, definirLeitor, leitorAtual} from '../core/voz.js';
import {contar} from '../core/uso.js';
import {TAREFAS, TREINOS, TUTORIAIS, chaveDoTutorial} from './tutoriais.js';
import {faseAtual, sessaoAtual} from './barra_conexao.js';
import {voltar} from '../telas/comum.js';
import * as pessoaTreino from '../core/pessoa_treino.js';
import {definirFone, desligarSessaoDeMidia, estadoDoFone, eventos as eventosDaVoz, falarTexto, leitor as voz,
  lerSequencia, ligarSessaoDeMidia, pausar as pausarVoz} from './resumo_falado.js';

/** Ícones do Material Symbols Rounded (Google, licença Apache 2.0), os dos controles da faixa (13/12/2026). */
const ICONES = {
  skip_previous: 'M220-270v-420q0-12.75 8.68-21.38 8.67-8.62 21.5-8.62 12.82 0 21.32 8.62 8.5 8.63 8.5 21.38v420q' +
    '0 12.75-8.68 21.37-8.67 8.63-21.5 8.63-12.82 0-21.32-8.63-8.5-8.62-8.5-21.37Zm473-3L430-455q-7-' +
    '5-10-11.3-3-6.29-3-13.7 0-7.41 3-13.7 3-6.3 10-11.3l263-182q4-3 8-4.5t9-1.5q12 0 21 8.25t9 21.7' +
    '5v366q0 13.5-9 21.75T710-267q-5 0-9-1.5t-8-4.5Z',
  skip_next: 'M680-270v-420q0-12.75 8.68-21.38 8.67-8.62 21.5-8.62 12.82 0 21.32 8.62 8.5 8.63 8.5 21.38v420q' +
    '0 12.75-8.68 21.37-8.67 8.63-21.5 8.63-12.82 0-21.32-8.63-8.5-8.62-8.5-21.37Zm-460-27v-366q0-13' +
    '.5 9-21.75t21-8.25q5 0 9 1.5t8 4.5l263 182q7 5 10 11.3 3 6.29 3 13.7 0 7.41-3 13.7-3 6.3-10 11.' +
    '3L267-273q-4 3-8 4.5t-9 1.5q-12 0-21-8.25T220-297Z',
  replay: 'M480-80q-75 0-140.5-28T225-185q-49-49-77-114.5T120-440q0-13 8.5-21.5T150-470q13 0 21.5 8.5T180-' +
    '440q0 125 87.5 212.5T480-140q125 0 212.5-87.5T780-440q0-125-85-212.5T485-740h-22l52 52q9 9 9 21' +
    't-9 21q-9 9-21 9t-21-9L368-751q-9-9-9-21t9-21l106-106q8-8 20.5-8t20.5 8q8 8 8 20.5t-8 20.5l-58 ' +
    '58h23q75 0 140.5 28T735-695q49 49 77 114.5T840-440q0 75-28 140.5T735-185q-49 49-114.5 77T480-80' +
    'Z',
  pause: 'M615-200q-24.75 0-42.37-17.63Q555-235.25 555-260v-440q0-24.75 17.63-42.38Q590.25-760 615-760h55' +
    'q24.75 0 42.38 17.62Q730-724.75 730-700v440q0 24.75-17.62 42.37Q694.75-200 670-200h-55Zm-325 0q' +
    '-24.75 0-42.37-17.63Q230-235.25 230-260v-440q0-24.75 17.63-42.38Q265.25-760 290-760h55q24.75 0 ' +
    '42.38 17.62Q405-724.75 405-700v440q0 24.75-17.62 42.37Q369.75-200 345-200h-55Z',
  volume_up: 'M780-481q0-94-52.5-169T590-759q-12-5-17-16t0-22q5-12 17.5-16.5t25.5.5q101 41 162.5 131T840-481q' +
    '0 111-61.5 201T616-149q-13 5-25.5.5T573-165q-5-11 0-22t17-16q85-34 137.5-109T780-481ZM280-360H1' +
    '50q-13 0-21.5-8.5T120-390v-180q0-13 8.5-21.5T150-600h130l149-149q14-14 32.5-6.5T480-728v496q0 2' +
    '0-18.5 27.5T429-211L280-360Zm380-120q0 52-26 94t-73 64q-8 4-14.5-1t-6.5-13v-289q0-8 6.5-13t14.5' +
    '-1q47 22 73 65t26 94Z',
  volume_off: 'M681-188q-17 12-35.5 22T607-148q-12 5-24.5 0T565-165q-5-11 .5-22t17.5-16q15-5 28.5-12t26.5-17L4' +
    '73-397v165q0 20-18.5 27.5T422-211L273-360H143q-13 0-21.5-8.5T113-390v-180q0-13 8.5-21.5T143-600' +
    'h126L70-799q-9-9-8.5-21.5T71-842q9-9 21.5-9t21.5 9l721 721q9 9 9 21.5T835-78q-9 9-22 9t-22-9L68' +
    '1-188Zm92-293q0-93-52.5-168.5T583-759q-12-5-17-16t0-22q5-12 17.5-16.5t25.5.5q101 41 162.5 130.5' +
    'T833-481q0 38-7.5 75T802-334q-8 17-19.5 20.5T760-315q-11-5-16.5-14.5t.5-20.5q15-30 22-63t7-68ZM' +
    '576-628q38 23 57.5 63.5T653-480v15q0 7-2 15-2 10-11 13t-17-5l-61-61q-5-5-7-10t-2-11v-91q0-9 7.5' +
    '-13.5t15.5.5Zm-196-57q-5-5-5-11t5-11l42-42q14-14 32.5-6.5T473-728v100q0 10-9.5 13.5T447-618l-67' +
    '-67Z',
  visibility: 'M607.5-372.5Q660-425 660-500t-52.5-127.5Q555-680 480-680t-127.5 52.5Q300-575 300-500t52.5 127.5' +
    'Q405-320 480-320t127.5-52.5Zm-204-51Q372-455 372-500t31.5-76.5Q435-608 480-608t76.5 31.5Q588-54' +
    '5 588-500t-31.5 76.5Q525-392 480-392t-76.5-31.5ZM235.5-272Q125-344 61-462q-5-9-7.5-18.5T51-500q' +
    '0-10 2.5-19.5T61-538q64-118 174.5-190T480-800q134 0 244.5 72T899-538q5 9 7.5 18.5T909-500q0 10-' +
    '2.5 19.5T899-462q-64 118-174.5 190T480-200q-134 0-244.5-72Z',
  visibility_off: 'M764-84 624-222q-35 11-71 16.5t-73 5.5q-134 0-245-72T61-462q-5-9-7.5-18.5T51-500q0-10 2.5-19.5T' +
    '61-538q22-39 47-76t58-66l-83-84q-11-11-11-27.5T84-820q11-11 28-11t28 11l680 680q11 11 11.5 27.5' +
    'T820-84q-11 11-28 11t-28-11ZM480-320q11 0 21-1t20-4L305-541q-3 10-4 20t-1 21q0 75 52.5 127.5T48' +
    '0-320Zm0-480q134 0 245.5 72.5T900-537q5 8 7.5 17.5T910-500q0 10-2 19.5t-7 17.5q-19 37-42.5 70T8' +
    '06-331q-14 14-33 13t-33-15l-80-80q-7-7-9-16.5t1-19.5q4-13 6-25t2-26q0-75-52.5-127.5T480-680q-14' +
    ' 0-26 2t-25 6q-10 3-20 1t-17-9l-33-33q-19-19-12.5-44t31.5-32q25-5 50.5-8t51.5-3Zm79 226q11 13 1' +
    '8.5 28.5T587-513q1 8-6 11t-13-3l-82-82q-6-6-2.5-13t11.5-7q19 2 35 10.5t29 22.5Z',
  play_arrow: 'M320-273v-414q0-17 12-28.5t28-11.5q5 0 10.5 1.5T381-721l326 207q9 6 13.5 15t4.5 19q0 10-4.5 19T707-4' +
    '46L381-239q-5 3-10.5 4.5T360-233q-16 0-28-11.5T320-273Zm80-207Zm0 134 210-134-210-134v268Z',
  mic: 'M395-435q-35-35-35-85v-240q0-50 35-85t85-35q50 0 85 35t35 85v240q0 50-35 85t-85 35q-50 0-85-35Zm85-205Zm-40 ' +
    '520v-123q-104-14-172-93t-68-184h80q0 83 58.5 141.5T480-320q83 0 141.5-58.5T680-520h80q0 105-68 184t-172 93v123h-80' +
    'Zm68.5-371.5Q520-503 520-520v-240q0-17-11.5-28.5T480-800q-17 0-28.5 11.5T440-760v240q0 17 11.5 28.5T480-480q17 0 ' +
    '28.5-11.5Z',
  headphones: 'M280-120h-80q-33 0-56.5-23.5T120-200v-280q0-75 28.5-140.5t77-114q48.5-48.5 114-77T480-840q75 0 140.5' +
    ' 28.5t114 77q48.5 48.5 77 114T840-480v280q0 33-23.5 56.5T760-120h-80q-33 0-56.5-23.5T600-200v-160q0-' +
    '33 23.5-56.5T680-440h80v-40q0-117-81.5-198.5T480-760q-117 0-198.5 81.5T200-480v40h80q33 0 56.5 23.5T' +
    '360-360v160q0 33-23.5 56.5T280-120Zm0-240h-80v160h80v-160Zm400 0v160h80v-160h-80Zm-400 0h-80 80Zm400' +
    ' 0h80-80Z',
  close: 'M480-438 270-228q-9 9-21 9t-21-9q-9-9-9-21t9-21l210-210-210-210q-9-9-9-21t9-21q9-9 21-9t21 9l21' +
    '0 210 210-210q9-9 21-9t21 9q9 9 9 21t-9 21L522-480l210 210q9 9 9 21t-9 21q-9 9-21 9t-21-9L480-4' +
    '38Z',
};

/**
 * "Usar com fone" (15/12/2026, dev_local/uso_com_fone.md): o primeiro item do card da Ajuda, em todas as telas.
 * A frase dos botões do fone voltou depois dos testes no Moto E7 e no Galaxy A03 (decisão 4).
 */
const TEXTO_FONE = 'Use o app com um fone com microfone, como o que vem com o celular. ' +
  'Coloque o fone em uma orelha só. Assim você continua ouvindo a rua e as pessoas. ' +
  'Com o fone, ninguém em volta ouve o app. Ele pode falar nomes e assuntos das famílias: com o fone, isso fica só ' +
  'com você, como pede a Lei Geral de Proteção de Dados. ' +
  'E o celular pode ficar no bolso. ' +
  'Isso evita roubo do celular na rua e que quebrem o vidro do carro para levá-lo. ' +
  'Os botões do fone também comandam o app. Na Ajuda e na leitura antes da visita, um toque pausa ou continua, dois ' +
  'toques passam para o próximo e três toques voltam. Na volta da visita, no Modo Bolso, um toque grava ou pausa o relato.';

/**
 * "Usar o botão Falar" (22/12/2026): o segundo item do card da Ajuda, em todas as telas. Com o plano pago do Conselho
 * Central (perfil.ditado), o Falar vai pelo servidor; sem ele, pelo ditado do Chrome, e o texto não promete privacidade.
 */
const TEXTO_FALAR_PAGO = 'Toque no campo onde quer escrever e depois em Falar, embaixo. ' +
  'Depois do bip, fale normalmente. ' +
  'Quando você para de falar, o app termina sozinho; se preferir, toque em Falar de novo. ' +
  'Aparece Enviando, Transcrevendo e Recebendo, e o texto entra no campo. ' +
  'Vantagens: é mais rápido que digitar, não precisa de óculos e não erra letras. ' +
  'Nomes saem com maiúsculas e números em algarismos. ' +
  'O que você fala vai pelo plano pago do Conselho Central, e o Google não usa isso para treinar a inteligência ' +
  'artificial dele. Isso ajuda a proteger a privacidade dos dados.';
const TEXTO_FALAR_CHROME = 'Toque no campo onde quer escrever e depois em Falar, embaixo. ' +
  'Depois do bip, fale normalmente. ' +
  'Quando você para de falar, o texto entra no campo. ' +
  'Vantagens: é mais rápido que digitar, não precisa de óculos e não erra letras. ' +
  'Nomes saem com maiúsculas e números em algarismos. ' +
  'O Falar precisa de internet: o que você fala vai para o Google, que o transforma em texto.';

/** "Primeiro acesso" (15/12/2026), no card da Ajuda da tela de entrar: o caminho do código (barra_conexao.js). */
const TEXTO_PRIMEIRO_ACESSO = 'Escolha a sua conferência e escreva o seu e-mail. ' +
  'Depois, toque em Primeiro acesso ou esqueci a senha. ' +
  'Você recebe por e-mail um código de 6 números. Pode levar alguns minutos. Olhe também no spam. ' +
  'Escreva o código e crie uma senha com 8 ou mais letras ou números. ' +
  'Escreva a senha duas vezes e toque em Criar senha e entrar. ' +
  'Esqueceu a senha? O caminho é o mesmo.';

/** @param {string} nome @return {string} */
const icone = (nome) => `<svg viewBox="0 -960 960 960" aria-hidden="true"><path d="${ICONES[nome]}"/></svg>`;

const CHAVE_VISTOS = 'tutoriais_vistos';
/** Config: a voz da ajuda (ligada se não houver; 11/12/2026). */
const CHAVE_VOZ = 'tutorial_voz';
/** Config: o texto do passo à vista (sim, se não houver; 14/12/2026). */
const CHAVE_TEXTO = 'tutorial_texto';
const MARGEM = 16; // gutter da tela
const ESPACO = 12; // entre o card e o elemento (a seta fica aqui)

const estado = {
  vistos: {},
  chave: '',
  passos: [],
  resto: [], // os passos de "Ver o resto da tela", enquanto não foram pedidos
  n: 0,
  alvo: null,
  raiz: null,
  quadro: 0,
  leitorAntes: null,
  maiorPasso: 0,
  escolhendo: false, // card "Conhecer esta tela" ou "Praticar"
  fone: null, // "Usar com fone" aberto: {frase, vez, tocando} (15/12/2026)
  treino: null, // {id, titulo, passos, n, erros, ocupado, concluiu, timer}
  guia: false, // a faixa com voz (passos e treino); false: o card ("Como quer aprender?")
  vozLigada: true,
  textoVisivel: true, // o olho da faixa
  lugar: null, // onde a pessoa pôs a faixa (px do alto da moldura); null: o lugar de sempre
  moveuNoPasso: false, // neste passo, a faixa fica onde a pessoa pôs, mesmo sobre o elemento
  aviso: false, // um erro do treino mostra o texto, mesmo oculto, até o passo seguinte
  foneAntes: null, // quem estava com o fone ao abrir a faixa
  rolou: false, // a pessoa rolou a tela neste passo
  conferencia: 0, // relógio de conferirRolagem
  fala: '', // o que a voz disse por último (1 toque no fone repete)
  tempoOtimo: 0, // relógio que tira o "Ótimo!" do card do passo seguinte
};

/** @return {string} O tutorial da tela à vista (o painel de entrar cobre a tela). */
export function chaveAtual() {
  return document.body.classList.contains('painel-aberto') ? 'login' : chaveDoTutorial(location.hash);
}

/** @param {string} chave @return {boolean} A Ajuda desta tela ainda não foi tocada: o ícone pulsa. */
export function ajudaPulsa(chave) {
  return Boolean(chave) && !estado.vistos[chave];
}

/** @return {boolean} */
export function tutorialAberto() {
  return Boolean(estado.raiz);
}

/** @param {string} chave */
async function marcarVisto(chave) {
  if (estado.vistos[chave]) {
    return;
  }
  estado.vistos[chave] = new Date().toISOString();
  document.querySelectorAll('.barra-tela-ajuda.pulsando').forEach((b) => b.classList.remove('pulsando'));
  try {
    await db.salvarConfig(CHAVE_VISTOS, estado.vistos);
  } catch (erro) {
    // fica só nesta abertura do app
  }
}

/** O ícone da Ajuda volta a pulsar em todas as telas (Ajuda, na gaveta do alto). */
export async function mostrarAvisosDeNovo() {
  estado.vistos = {};
  try {
    await db.salvarConfig(CHAVE_VISTOS, {});
  } catch (erro) {
    // só nesta abertura
  }
}

// ---------------------------------------------------------------------------
// Abrir, passar e fechar
// ---------------------------------------------------------------------------

/** @param {!Element} e @return {boolean} Tem tamanho (está desenhado). */
const visivel = (e) => {
  const r = e.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};

/** @param {!Element} e @param {!Object} passo @return {boolean} Tem o texto (comTexto) e é de treino, se o passo pede. */
const temOTexto = (e, passo) => (!passo.comTexto ||
  e.textContent.toLowerCase().includes(String(passo.comTexto).toLowerCase())) &&
  (!passo.deTreino || pessoaTreino.ehDeTreino(e));

/**
 * O elemento do passo: pelo seletor (alvo; com perto, o grupo em volta dele) ou pelo cartão cujo título começa com o
 * texto (secao).
 * @param {!Object} passo
 * @return {?HTMLElement}
 */
function achar(passo) {
  if (passo.secao) {
    // O cartão (section) ou o grupo do formulário (fieldset) do título; em: só um dos dois (a visualização e a
    // edição têm cartões com o mesmo título).
    const area = document.getElementById('areaConteudo') || document;
    const titulo = [...area.querySelectorAll('.detalhe-titulo')].find((t) => {
      const caixa = t.closest('section, fieldset');
      return t.textContent.trim().startsWith(passo.secao) && caixa && (!passo.em || caixa.matches(passo.em)) &&
        visivel(caixa);
    });
    return titulo ? titulo.closest('section, fieldset') : null;
  }
  let el = null;
  try {
    el = [...document.querySelectorAll(passo.alvo)].find((e) => visivel(e) && temOTexto(e, passo)) || null;
  } catch (erro) {
    return null; // seletor que o navegador não conhece: pula o passo
  }
  // perto: destaca o grupo em volta (as opções de "Vou de", e não só a primeira).
  return el && passo.perto ? el.closest(passo.perto) || el : el;
}

/**
 * Elemento alto demais para caber com o card na tela: destaca só o título dele.
 * @param {!HTMLElement} el
 * @param {number} hCard Altura do card.
 * @return {!HTMLElement}
 */
function parteVisivel(el, hCard) {
  const {topo, base} = limites(el);
  if (el.getBoundingClientRect().height + hCard + ESPACO + 16 <= base - topo) {
    return el;
  }
  const titulo = el.querySelector('.detalhe-titulo, legend');
  return titulo && visivel(titulo) ? titulo : el;
}

/**
 * A área em que o card é desenhado. No computador, o app fica numa moldura de celular (desktop.css) e o "fixed" conta a
 * partir dela, e não da janela (23/11/2026).
 * @return {{left: number, top: number, bottom: number, width: number}}
 */
function moldura() {
  const janela = document.documentElement.clientWidth;
  if (!estado.raiz) {
    return {left: 0, top: 0, bottom: window.innerHeight, width: janela};
  }
  const r = estado.raiz.getBoundingClientRect();
  return {left: r.left, top: r.top, bottom: r.bottom, width: Math.min(janela, r.width)};
}

/** @return {number} Largura do card: a tela toda, com a margem (até 560px). */
const larguraDoCard = () => Math.min(moldura().width - MARGEM * 2, 560);

/**
 * Rola a tela quando o elemento não está todo à vista ou não sobra lugar para o card: o elemento vai para o alto da
 * área, com o card logo abaixo (no fim da página, o card vai para cima). Os elementos das barras fixas não rolam.
 * @param {!HTMLElement} alvo
 * @param {number} hCard
 * @param {boolean} soOTitulo O elemento era alto demais e só o título está destacado: ele vai para o alto da área,
 *     para o resto aparecer logo abaixo.
 */
function rolarAte(alvo, hCard, soOTitulo) {
  const area = alvo.closest('#areaConteudo, #painelConexao'); // a tela ou o painel de entrar
  if (!area) {
    return;
  }
  const r = alvo.getBoundingClientRect();
  const {topo, base} = limites(alvo);
  const todoVisivel = r.top >= topo && r.bottom <= base;
  const cabe = base - r.bottom >= hCard + ESPACO || r.top - topo >= hCard + ESPACO;
  if (todoVisivel && cabe && (!soOTitulo || r.top - topo < 24)) {
    return;
  }
  area.scrollBy({top: r.top - (topo + 8), behavior: prefs.reduzirAnimacoes ? 'auto' : 'smooth'});
}

/** @param {!Object} passo @return {boolean} O elemento fica na área da tela (não nas barras). */
const daTela = (passo) => {
  const el = achar(passo);
  return Boolean(el && el.closest('#areaConteudo'));
};

/** @param {string} chave */
export async function abrirTutorial(chave) {
  const tutorial = TUTORIAIS[chave];
  if (!tutorial) {
    return;
  }
  fechar(false);
  marcarVisto(chave);
  // A lista ou os dados podem estar chegando: espera um pouco por algum elemento da própria tela. A tela de entrar fica
  // no painel, fora de #areaConteudo: lá não espera (15/12/2026; esperava 2 s à toa).
  for (let i = 0; chave !== 'login' && i < 20 && !tutorial.passos.some(daTela); i++) {
    await new Promise((r) => setTimeout(r, 100));
  }
  estado.chave = chave;
  const naTela = (passos) => passos.filter((p) => achar(p));
  estado.passos = naTela(tutorial.passos);
  estado.resto = tutorial.resto || [];
  if (!estado.passos.length) { // nada do essencial neste modo da tela
    estado.passos = naTela(estado.resto);
    estado.resto = [];
  }
  if (!estado.passos.length) {
    return;
  }
  estado.n = 0;
  estado.maiorPasso = 0;
  estado.leitorAntes = leitorAtual();
  montar(true);
  contar('tutorial', {nome: 'aberto', tela: tutorial.titulo});
  mostrarPasso();
}

// ---------------------------------------------------------------------------
// A voz e o fone (11/12/2026, dev_local/ajuda_no_app.md: no lugar do card, uma faixa fina, o círculo no alvo e a voz)
// ---------------------------------------------------------------------------

/**
 * Lê a fala do passo. No uso real, da Chegada à Saída o celular fica em silêncio (a casa da família); nos outros
 * ambientes a visita é de treino, e a ajuda continua falando (14/12/2026: o treino emudecia na Dupla, depois da Chegada).
 */
function lerFala() {
  lerSequencia([{titulo: '', texto: estado.fala}], podePraticar());
}

/** Fala o passo (a voz do celular). @param {string} texto */
function falar(texto) {
  estado.fala = texto;
  if (estado.vozLigada && estado.raiz && !semAjuda) {
    lerFala();
  }
}

/** Ouvir de novo ou pausar: falando, pausa; parada, repete o passo do começo (com o som desligado, liga). */
function repetirOuPausar() {
  if (voz.falando) {
    pausarVoz();
  } else if (estado.vozLigada) {
    lerFala();
  } else {
    trocarVoz();
  }
}

/** Liga ou desliga a voz da ajuda (fica guardado neste aparelho). */
function trocarVoz() {
  estado.vozLigada = !estado.vozLigada;
  db.salvarConfig(CHAVE_VOZ, estado.vozLigada).catch(() => {});
  mostrarBotaoDeVoz();
  if (estado.vozLigada) {
    ligarSessaoDeMidia();
    lerFala();
  } else {
    pausarVoz();
    estado.textoVisivel = true; // sem a voz, o texto volta: sobraria só o anel
    mostrarTexto();
  }
}

/** @return {boolean} O título e o texto do passo estão à vista. */
const textoAVista = () => !estado.guia || estado.textoVisivel || estado.aviso;

/** Mostra ou oculta o título e o texto do passo (fica guardado neste aparelho). */
function trocarTexto() {
  estado.textoVisivel = !textoAVista();
  estado.aviso = false;
  db.salvarConfig(CHAVE_TEXTO, estado.textoVisivel).catch(() => {});
  mostrarTexto();
}

/** O olho aberto: o texto está à vista. Oculto, ele continua para o leitor de tela (só sai da vista). */
function mostrarTexto() {
  const b = estado.raiz && estado.raiz.querySelector('[data-tutorial="texto"]');
  if (b) {
    const visto = textoAVista();
    estado.raiz.classList.toggle('tutorial-sem-texto', !visto);
    b.innerHTML = icone(visto ? 'visibility' : 'visibility_off');
    b.setAttribute('aria-label', visto ? 'Ocultar o texto da ajuda' : 'Mostrar o texto da ajuda');
    posicionar();
  }
}

/** @param {boolean} aviso O texto é um erro do treino: aparece mesmo com o olho fechado. */
function avisarNoTexto(aviso) {
  if (estado.aviso !== aviso) {
    estado.aviso = aviso;
    mostrarTexto();
  }
}

function mostrarBotaoDeVoz() {
  const b = estado.raiz && estado.raiz.querySelector('[data-tutorial="voz"]');
  if (b) {
    b.innerHTML = icone(estado.vozLigada ? 'volume_up' : 'volume_off');
    b.setAttribute('aria-label', estado.vozLigada ? 'Desligar a voz da ajuda' : 'Ligar a voz da ajuda');
  }
}

/** O botão do meio: pausar enquanto a voz lê; ouvir de novo, quando ela está parada. */
function mostrarBotaoOuvir() {
  const b = estado.raiz && estado.raiz.querySelector('[data-tutorial="repetir"]');
  const qual = voz.falando ? 'pause' : 'replay';
  if (b && b.dataset.icone !== qual) {
    b.dataset.icone = qual;
    b.innerHTML = icone(qual);
    b.setAttribute('aria-label', voz.falando ? 'Pausar a voz' : 'Ouvir de novo');
  }
}

/**
 * Arrastar o dedo (ou a roda do mouse) em cima da faixa rola a tela (13/12/2026): a faixa cobre boa parte dela, e o
 * gesto sobre a faixa não fazia nada. Se o texto da faixa não cabe nela, rola o texto antes.
 * @param {!HTMLElement} card
 */
function rolarPelaFaixa(card) {
  const rolar = (dy) => {
    const antes = card.scrollTop;
    card.scrollTop += dy;
    const area = estado.alvo && estado.alvo.closest('#areaConteudo, #painelConexao');
    if (area && card.scrollTop === antes) {
      area.scrollTop += dy;
      estado.rolou = true;
    }
  };
  let y = null;
  card.addEventListener('touchstart', (e) => {
    y = e.touches.length === 1 && !e.target.closest('[data-tutorial="mover"]') ? e.touches[0].clientY : null;
  }, {passive: true});
  card.addEventListener('touchmove', (e) => {
    if (y !== null) {
      rolar(y - e.touches[0].clientY);
      y = e.touches[0].clientY;
    }
  }, {passive: true});
  card.addEventListener('wheel', (e) => {
    e.preventDefault();
    rolar(e.deltaY);
  }, {passive: false});
}

/** Menos que isto é um toque, não um arrasto. */
const TREMOR_DO_DEDO = 6;

/**
 * O nome da tarefa arrasta a faixa para cima ou para baixo (14/12/2026). Um toque, ou Enter, troca de ponta: é o jeito
 * de mover sem arrastar (WCAG 2.5.7).
 * @param {!HTMLElement} card
 */
function arrastarPeloTitulo(card) {
  const alca = card.querySelector('[data-tutorial="mover"]');
  let inicio = null; // {dedo, card}
  let arrastou = false;
  const topoDoCard = () => card.getBoundingClientRect().top - moldura().top;
  const por = (y) => {
    estado.lugar = y;
    estado.moveuNoPasso = true;
    posicionar();
  };
  alca.addEventListener('pointerdown', (e) => {
    if (e.isPrimary && e.button === 0) {
      inicio = {dedo: e.clientY, card: topoDoCard()};
      arrastou = false;
      alca.setPointerCapture(e.pointerId);
    }
  });
  alca.addEventListener('pointermove', (e) => {
    if (!inicio) {
      return;
    }
    const andou = e.clientY - inicio.dedo;
    if (arrastou || Math.abs(andou) > TREMOR_DO_DEDO) {
      arrastou = true;
      card.classList.add('arrastando');
      por(inicio.card + andou);
    }
  });
  ['pointerup', 'pointercancel'].forEach((fim) => alca.addEventListener(fim, () => {
    inicio = null;
    card.classList.remove('arrastando');
    if (arrastou && estado.raiz) {
      estado.lugar = topoDoCard(); // sem o que passou da borda da tela
    }
    setTimeout(() => {
      arrastou = false; // depois do clique que o mouse ainda manda no fim do arrasto
    }, 0);
  }));
  alca.addEventListener('click', () => {
    if (arrastou) {
      return; // o clique do fim do arrasto
    }
    const caixa = moldura();
    const meio = card.getBoundingClientRect().top + card.offsetHeight / 2;
    por(meio > (caixa.top + caixa.bottom) / 2 ? 0 : caixa.bottom - caixa.top);
  });
}

/**
 * Pouco depois de abrir o passo, confere se o elemento ficou mesmo à vista: a rolagem suave pode ser cortada (a tela
 * redesenhou, outro gesto). Se a pessoa já rolou por conta própria, não mexe.
 */
function conferirRolagem() {
  clearTimeout(estado.conferencia);
  estado.rolou = false;
  estado.conferencia = setTimeout(() => {
    const t = estado.treino;
    const el = estado.raiz && (t ? achar(t.passos[t.n] || {}) : estado.alvo);
    const area = el && el.closest('#areaConteudo, #painelConexao');
    if (!area || estado.rolou || (t && t.ocupado)) {
      return;
    }
    const r = el.getBoundingClientRect();
    const {topo, base} = limites(el);
    if (r.top < topo - 1 || (r.bottom > base + 1 && r.top > topo + 24)) {
      area.scrollTop += r.top - (topo + 8);
      posicionar();
    }
  }, 900);
}

/** Passo anterior e próximo: desligados quando não há para onde ir. */
function mostrarControles() {
  const {raiz, treino: t} = estado;
  if (!raiz || !estado.guia) {
    return;
  }
  raiz.querySelector('[data-tutorial="voltar"]').disabled = t ? t.ocupado || !passoParaVoltar(t) : estado.n === 0;
  raiz.querySelector('[data-tutorial="seguir"]').disabled = Boolean(t && t.ocupado);
}

/**
 * No treino os toques valem de verdade. Dá para voltar enquanto nada foi salvo (14/12/2026): na mesma tela, se o elemento
 * do passo ainda está à vista ou reaparece com o Cancelar (voltaCom); em outra tela, o app volta até ela. O que já foi
 * salvo não se desfaz, e os passos das barras e gavetas (Menu) não se repetem.
 * @param {!Object} t
 * @return {?Object} {n, tela}
 */
function passoParaVoltar(t) {
  const antes = t.feitos[t.feitos.length - 1];
  const atual = t.passos[t.n];
  if (!antes || (atual && atual.tipo === 'fim')) {
    return null;
  }
  const passo = t.passos[antes.n];
  if (passo.espera || /^#(btnFooter|bottomSheet)/.test(passo.alvo)) {
    return null;
  }
  if (antes.tela !== location.hash) {
    return antes;
  }
  const el = achar(passo);
  if (el) {
    return !passo.textoDoBotao || el.textContent.includes(passo.textoDoBotao) ? antes : null;
  }
  return passo.voltaCom && document.querySelector(passo.voltaCom) ? antes : null;
}

/** Passo anterior. @return {boolean} Voltou. */
function voltarPasso() {
  const t = estado.treino;
  if (!t) {
    const podia = estado.n > 0;
    irPara(estado.n - 1);
    return podia;
  }
  const antes = t.ocupado ? null : passoParaVoltar(t);
  if (!antes) {
    return false;
  }
  refazerPasso(t, antes);
  return true;
}

/**
 * @param {!Object} t
 * @param {{n: number, tela: string}} antes
 */
async function refazerPasso(t, antes) {
  const passo = t.passos[antes.n];
  t.feitos.pop();
  t.n = antes.n;
  t.erros = 0;
  t.ocupado = true;
  mostrarControles();
  if (antes.tela !== location.hash) {
    voltar(antes.tela);
    while (estado.treino === t && location.hash !== antes.tela) {
      await espera(50);
    }
  } else if (!achar(passo)) {
    t.doApp = true; // este toque é do app: aoClicarNoTreino deixa passar
    document.querySelector(passo.voltaCom).click();
    t.doApp = false;
  }
  const el = await esperarAlvo(t, passo);
  if (estado.treino !== t) {
    return;
  }
  t.ocupado = false;
  if (el) {
    desenharPassoDoTreino(passo, el);
  } else {
    treinoSemSaida(passo.semAlvo || 'Não consegui voltar a este passo. Feche e comece de novo pela Ajuda.');
  }
}

/** Próximo passo. No treino, o app faz o passo pela pessoa ou confere o que ela escreveu. */
function seguirPasso() {
  const t = estado.treino;
  if (!t) {
    if (estado.n >= estado.passos.length - 1) {
      fechar(true);
    } else {
      irPara(estado.n + 1);
    }
    return;
  }
  const passo = t.passos[t.n];
  if (!passo || t.ocupado) {
    return;
  }
  if (passo.tipo === 'tocar') {
    mostrarParaMim();
  } else {
    continuarTreino();
  }
}

/**
 * Os botões do fone, no padrão do Modo Bolso: 1 toque pausa ou repete; 2 toques, o próximo passo (no treino, faz o
 * passo, como o "Mostrar para mim", ou o Continuar); 3 toques, o passo anterior (no treino, repete).
 * @param {string} qual "alternar", "proxima" ou "anterior".
 */
function comandoDoFone(qual) {
  if (!estado.raiz || estado.escolhendo) {
    return;
  }
  if (qual === 'alternar') {
    repetirOuPausar();
    return;
  }
  if (estado.treino) {
    if (qual === 'proxima') {
      seguirPasso();
    } else if (!voltarPasso() && !estado.treino.ocupado) {
      repetirOuPausar();
    }
    return;
  }
  if (qual === 'proxima' && estado.n >= estado.passos.length - 1) {
    fechar(true);
    falarTexto('Fim da ajuda.');
  } else if (qual === 'anterior' && estado.n === 0) {
    falar('Início. ' + estado.fala);
  } else if (qual === 'proxima') {
    seguirPasso();
  } else {
    voltarPasso();
  }
}

/** A faixa assume os botões do fone (e o som mudo que os traz para o app); ao fechar, devolve. */
function pegarFone() {
  estado.foneAntes = estadoDoFone();
  definirFone(comandoDoFone);
  ligarSessaoDeMidia();
}

function devolverFone() {
  const antes = estado.foneAntes;
  estado.foneAntes = null;
  if (!antes) {
    return;
  }
  pausarVoz();
  definirFone(antes.fn);
  if (!antes.ligado) {
    desligarSessaoDeMidia();
  }
}

/** @param {boolean=} guia A faixa com voz (passos e treino); sem: o card de escolher. */
function montar(guia = false) {
  const raiz = document.createElement('div');
  raiz.className = 'tutorial' + (guia ? ' tutorial-guia' : '');
  estado.guia = guia;
  raiz.innerHTML = `
    <div class="tutorial-destaque" aria-hidden="true"></div>
    <div class="tutorial-toque" aria-hidden="true" hidden></div>
    <section class="tutorial-card" role="dialog" aria-modal="false" aria-labelledby="tutorialTitulo"
        aria-describedby="tutorialTexto">
      <span class="tutorial-seta" aria-hidden="true"></span>
      <div class="tutorial-topo">
        ${guia ? `<button type="button" class="tutorial-contagem" id="tutorialContagem" data-tutorial="mover"
          title="Arraste para mover a ajuda, ou toque para trocar de lado"></button>` :
    '<span class="tutorial-contagem" id="tutorialContagem"></span>'}
        <div class="tutorial-controles">
          ${guia ? `<button type="button" class="tutorial-fechar" data-tutorial="voltar"
            aria-label="Passo anterior">${icone('skip_previous')}</button>
          <button type="button" class="tutorial-fechar" data-tutorial="repetir"></button>
          <button type="button" class="tutorial-fechar" data-tutorial="seguir"
            aria-label="Próximo passo">${icone('skip_next')}</button>
          <button type="button" class="tutorial-fechar" data-tutorial="voz"></button>
          <button type="button" class="tutorial-fechar" data-tutorial="texto"></button>` : ''}
          <button type="button" class="tutorial-fechar" data-tutorial="fechar"
            aria-label="Fechar a ajuda">${icone('close')}</button>
        </div>
      </div>
      <h2 class="tutorial-titulo" id="tutorialTitulo" tabindex="-1"></h2>
      <p class="tutorial-retorno" id="tutorialRetorno" role="status" hidden></p>
      <p class="tutorial-texto" id="tutorialTexto" aria-live="polite"></p>
      <div class="tutorial-escolha" hidden></div>
      <div class="tutorial-acoes-treino" hidden>
        <button type="button" class="tutorial-opcao" data-tutorial="mostrar" hidden>Mostrar para mim</button>
        <button type="button" class="tutorial-opcao tutorial-seguir" data-tutorial="continuar" hidden>Continuar</button>
      </div>
      <div class="tutorial-acoes">
        <button type="button" class="tutorial-opcao" data-tutorial="resto" hidden>Ver o resto da tela</button>
        <button type="button" class="tutorial-opcao tutorial-seguir" data-tutorial="pronto">Pronto</button>
      </div>
    </section>`;
  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tutorial]');
    if (!b) {
      return;
    }
    vibrar();
    if (b.dataset.tutorial === 'fechar') {
      fechar(true);
    } else if (b.dataset.tutorial === 'mover') {
      return; // arrastarPeloTitulo
    } else if (b.dataset.tutorial === 'conhecer') {
      const chave = estado.chave;
      fechar(false);
      abrirTutorial(chave);
    } else if (b.dataset.tutorial === 'fone') {
      mostrarFone();
    } else if (b.dataset.tutorial === 'falar') {
      const pago = ((sessaoAtual() || {}).perfil || {}).ditado === true;
      mostrarFone('Usar o botão Falar', pago ? TEXTO_FALAR_PAGO : TEXTO_FALAR_CHROME);
    } else if (b.dataset.tutorial === 'primeiro-acesso') {
      mostrarFone('Primeiro acesso', TEXTO_PRIMEIRO_ACESSO);
    } else if (b.dataset.tutorial === 'fone-tocar') {
      tocarOuPausarFone();
    } else if (b.dataset.tutorial === 'fone-comeco') {
      if (estado.vozLigada) {
        lerFone(0);
      } else {
        estado.fone.frase = 0;
        trocarVozDoFone();
      }
    } else if (b.dataset.tutorial === 'fone-voz') {
      trocarVozDoFone();
    } else if (b.dataset.tutorial === 'fone-voltar') {
      pausarFone();
      estado.fone = null;
      abrirEscolha(estado.chave);
    } else if (b.dataset.tutorial === 'praticar') {
      iniciarTreino(b.dataset.treino);
    } else if (b.dataset.tutorial === 'como-fazer') {
      fechar(false);
      location.hash = '#como-fazer';
    } else if (b.dataset.tutorial === 'repetir') {
      repetirOuPausar();
    } else if (b.dataset.tutorial === 'voz') {
      trocarVoz();
    } else if (b.dataset.tutorial === 'texto') {
      trocarTexto();
    } else if (b.dataset.tutorial === 'mostrar') {
      mostrarParaMim();
    } else if (b.dataset.tutorial === 'continuar') {
      continuarTreino();
    } else if (b.dataset.tutorial === 'voltar') {
      voltarPasso();
    } else if (b.dataset.tutorial === 'resto') {
      verOResto();
    } else if (b.dataset.tutorial === 'seguir') {
      seguirPasso();
    } else {
      fechar(true); // Pronto
    }
  });
  document.body.appendChild(raiz);
  estado.raiz = raiz;
  if (guia) {
    estado.aviso = false;
    estado.textoVisivel = estado.textoVisivel || !estado.vozLigada;
    mostrarBotaoDeVoz();
    mostrarTexto();
    mostrarBotaoOuvir();
    estado.lugar = null;
    rolarPelaFaixa(raiz.querySelector('.tutorial-card'));
    arrastarPeloTitulo(raiz.querySelector('.tutorial-card'));
    pegarFone();
  }
}

/** Ver o resto da tela: os outros passos entram depois dos essenciais (14/12/2026). */
function verOResto() {
  const resto = estado.resto.filter((p) => achar(p));
  estado.resto = [];
  estado.passos = estado.passos.concat(resto);
  if (resto.length) {
    irPara(estado.n + 1);
  } else {
    mostrarPasso(); // a tela mudou: sem o botão
  }
}

/** @param {number} n */
function irPara(n) {
  if (n < 0 || n >= estado.passos.length) {
    return;
  }
  estado.n = n;
  estado.maiorPasso = Math.max(estado.maiorPasso, n);
  mostrarPasso();
}

function mostrarPasso() {
  const passo = estado.passos[estado.n];
  const achado = achar(passo);
  if (!achado) {
    // sumiu (a lista mudou): tira o passo e segue
    estado.passos.splice(estado.n, 1);
    if (!estado.passos.length) {
      fechar(true);
      return;
    }
    estado.n = Math.min(estado.n, estado.passos.length - 1);
    mostrarPasso();
    return;
  }
  const raiz = estado.raiz;
  estado.moveuNoPasso = false;
  const ultimo = estado.n === estado.passos.length - 1;
  raiz.querySelector('#tutorialContagem').textContent = TUTORIAIS[estado.chave].titulo + ' ' + (estado.n + 1) + '/' +
    estado.passos.length;
  raiz.querySelector('#tutorialTitulo').textContent = passo.titulo;
  raiz.querySelector('#tutorialTexto').textContent = passo.texto;
  raiz.querySelector('.tutorial-acoes').hidden = !ultimo;
  raiz.querySelector('[data-tutorial="resto"]').hidden = !estado.resto.some((p) => achar(p));
  mostrarControles();
  definirLeitor(() => passo.titulo + '. ' + passo.texto);
  falar(passo.titulo + '. ' + passo.texto);
  // Com o texto do passo, a altura do card; com ela, o que destacar e quanto rolar (o card acompanha a rolagem).
  // Na faixa, o alvo só precisa ficar fora dela (limites já desconta a faixa).
  const card = raiz.querySelector('.tutorial-card');
  card.style.width = larguraDoCard() + 'px';
  const hCard = estado.guia ? 0 : card.offsetHeight;
  // A voz, ao começar, pode redesenhar a tela (o card Ouvir da visita): o elemento achado antes já não vale.
  const elemento = achado.isConnected ? achado : achar(passo) || achado;
  const alvo = parteVisivel(elemento, hCard);
  estado.alvo = alvo;
  rolarAte(alvo, hCard, alvo !== elemento);
  conferirRolagem();
  posicionar();
  raiz.querySelector('#tutorialTitulo').focus({preventScroll: true});
}

/** @param {boolean} pelaPessoa Fechou (✕ ou Pronto); false: trocou de tela ou abriu outro. */
function fechar(pelaPessoa) {
  if (!estado.raiz) {
    return;
  }
  const t = estado.treino;
  if (t) {
    clearInterval(t.timer);
    pessoaTreino.terminou();
    avisarTreino('fim', {concluiu: t.concluiu, n: t.n});
    contar('tutorial', {nome: t.concluiu ? 'treino terminou' : 'treino parou no passo ' + (t.n + 1) + ' de ' +
      t.passos.length, tela: t.titulo});
    estado.treino = null;
  } else if (!estado.escolhendo) {
    const titulo = (TUTORIAIS[estado.chave] || {}).titulo || estado.chave;
    const terminou = estado.maiorPasso >= estado.passos.length - 1;
    contar('tutorial', {nome: terminou ? 'terminou' : 'parou no passo ' + (estado.maiorPasso + 1) + ' de ' +
      estado.passos.length, tela: titulo});
  }
  if (estado.escolhendo) {
    pausarFone(); // o texto do "Usar com fone"
    estado.fone = null;
  }
  estado.escolhendo = false;
  devolverFone();
  estado.raiz.remove();
  estado.raiz = null;
  estado.alvo = null;
  estado.guia = false;
  if (estado.leitorAntes) {
    definirLeitor(estado.leitorAntes);
    estado.leitorAntes = null;
  }
  if (pelaPessoa) {
    const ajuda = document.querySelector('[data-barra="ajuda"]');
    if (ajuda) {
      ajuda.focus({preventScroll: true});
    }
  }
}

// ---------------------------------------------------------------------------
// "Conhecer esta tela" ou "Praticar"
// ---------------------------------------------------------------------------

/** @param {string} chave */
function abrirEscolha(chave) {
  fechar(false);
  marcarVisto(chave);
  estado.chave = chave;
  estado.passos = [];
  estado.escolhendo = true;
  estado.leitorAntes = leitorAtual();
  montar();
  const raiz = estado.raiz;
  raiz.querySelector('.tutorial-acoes').hidden = true;
  const escolha = raiz.querySelector('.tutorial-escolha');
  escolha.hidden = false;
  // Antes de entrar (15/12/2026): sem Praticar nem Como fazer, que dependem da conferência.
  const antesDeEntrar = chave === 'login' || document.body.classList.contains('sem-sessao');
  // Na tela de entrar, para quem ainda não entrou (o painel aberto por quem já entrou fica com Conhecer esta tela)
  const naEntrada = chave === 'login' && document.body.classList.contains('sem-sessao') &&
    Boolean(document.getElementById('btnOQueE'));
  // As tarefas desta tela (Como fazer…), cada parte com o seu treino; nas telas sem tarefa, a de visita.
  const daTela = TAREFAS.filter((tf) => tf.telas.includes(chave));
  const praticar = podePraticar() && !antesDeEntrar ? (daTela.length ? daTela : TAREFAS.filter((tf) => tf.id === 'visita'))
      .flatMap((tf) => tf.partes.map((p) => ({treino: p.treino, texto: TREINOS[p.treino].titulo}))) : [];
  escolha.innerHTML = `<button type="button" class="tutorial-opcao tutorial-opcao-fone" data-tutorial="fone">${
    icone('headphones')}Usar com fone</button>` +
    `<button type="button" class="tutorial-opcao tutorial-opcao-fone" data-tutorial="falar">${
      icone('mic')}Usar o botão Falar</button>` + (TUTORIAIS[chave] ?
    `<button type="button" class="tutorial-opcao" data-tutorial="conhecer">${naEntrada ? 'Como entrar' : 'Conhecer esta tela'
    }</button>` : '') +
    praticar.map((p) => `<button type="button" class="tutorial-opcao tutorial-seguir" data-tutorial="praticar"
      data-treino="${p.treino}">Praticar: ${p.texto.charAt(0).toLowerCase() + p.texto.slice(1)}</button>`).join('') +
    (naEntrada ? '<button type="button" class="tutorial-opcao" data-tutorial="primeiro-acesso">Primeiro acesso: como ' +
      'criar a senha</button>' : '') +
    (antesDeEntrar ? '' :
      '<button type="button" class="tutorial-opcao" data-tutorial="como-fazer">Como fazer… (todas as tarefas)</button>');
  raiz.querySelector('#tutorialContagem').textContent = 'Ajuda';
  raiz.querySelector('#tutorialTitulo').textContent = 'Como quer aprender?';
  raiz.querySelector('#tutorialTexto').textContent = naEntrada ? 'Veja como entrar no app, passo a passo.' :
    antesDeEntrar ? 'Veja o que cada parte desta tela faz.' : praticar.length ? 'Veja o que cada parte desta tela faz, ou pratique ' +
    'passo a passo. O treino grava de verdade, nos dados de teste.' : 'Veja o que cada parte desta tela faz, ou leia ' +
    'como fazer cada tarefa.';
  definirLeitor(() => 'Como quer aprender? ' + ['Usar com fone', 'Usar o botão Falar', !TUTORIAIS[chave] ? '' : naEntrada ? 'Como entrar' :
    'Conhecer esta tela',
    ...praticar.map((p) => 'praticar: ' + p.texto), naEntrada ? 'Primeiro acesso' : '',
    antesDeEntrar ? '' : 'ou Como fazer, com todas as tarefas.'].filter(Boolean).join(', '));
  estado.alvo = document.querySelector('[data-barra="ajuda"]');
  raiz.querySelector('.tutorial-card').style.width = larguraDoCard() + 'px';
  posicionar();
  raiz.querySelector('#tutorialTitulo').focus({preventScroll: true});
}

/**
 * Um texto no card, lido pela voz, com play/pause, ouvir do começo e a voz no topo, e Voltar (para o "Como quer
 * aprender?"): "Usar com fone" e, na tela de entrar, "Primeiro acesso".
 * @param {string=} titulo
 * @param {string=} texto
 */
function mostrarFone(titulo = 'Usar com fone', texto = TEXTO_FONE) {
  const raiz = estado.raiz;
  contar('tutorial', {nome: titulo.toLowerCase(), tela: estado.chave});
  raiz.querySelector('#tutorialTitulo').textContent = titulo;
  raiz.querySelector('#tutorialTexto').textContent = texto;
  // No topo (15/12/2026): play/pause, ouvir do começo e ligar/desligar a voz, antes do fechar
  raiz.querySelector('[data-tutorial="fechar"]').insertAdjacentHTML('beforebegin',
    '<button type="button" class="tutorial-fechar" data-tutorial="fone-tocar"></button>' +
    `<button type="button" class="tutorial-fechar" data-tutorial="fone-comeco" aria-label="Ouvir do começo">${
      icone('replay')}</button>` +
    '<button type="button" class="tutorial-fechar" data-tutorial="fone-voz"></button>');
  raiz.querySelector('.tutorial-escolha').innerHTML =
    '<button type="button" class="tutorial-opcao tutorial-seguir" data-tutorial="fone-voltar">Voltar</button>';
  definirLeitor(() => titulo + '. ' + texto);
  // As frases: o play continua da frase em que a pausa parou.
  estado.fone = {frases: texto.match(/[^.:?]+[.:?]/g).map((f) => f.trim()), frase: 0, vez: 0, tocando: false};
  mostrarControlesDoFone();
  posicionar();
  raiz.querySelector('#tutorialTitulo').focus({preventScroll: true});
  if (estado.vozLigada) {
    lerFone(0);
  }
}

/**
 * Lê o texto do fone a partir da frase i (a voz da ajuda; no uso real, da Chegada à Saída, fica em silêncio, como
 * os passos).
 * @param {number} i
 */
async function lerFone(i) {
  const f = estado.fone;
  if (!f) {
    return;
  }
  const vez = ++f.vez;
  f.tocando = true;
  mostrarControlesDoFone();
  for (let j = i; j < f.frases.length; j++) {
    f.frase = j;
    await lerSequencia([{titulo: '', texto: f.frases[j]}], podePraticar());
    if (estado.fone !== f || vez !== f.vez) {
      return; // pausou, recomeçou ou fechou
    }
  }
  f.frase = 0;
  f.tocando = false;
  mostrarControlesDoFone();
}

/** Para a leitura do texto do fone (a frase em que parou fica guardada). */
function pausarFone() {
  const f = estado.fone;
  if (f) {
    f.vez++;
    f.tocando = false;
  }
  pausarVoz();
  mostrarControlesDoFone();
}

/** Play ou pause; com a voz desligada, o play liga a voz. */
function tocarOuPausarFone() {
  if (!estado.fone) {
    return;
  }
  if (estado.fone.tocando) {
    pausarFone();
    return;
  }
  if (!estado.vozLigada) {
    trocarVozDoFone();
    return;
  }
  lerFone(estado.fone.frase);
}

/** Liga ou desliga a voz da ajuda (a mesma escolha dos passos, guardada neste aparelho). */
function trocarVozDoFone() {
  estado.vozLigada = !estado.vozLigada;
  db.salvarConfig(CHAVE_VOZ, estado.vozLigada).catch(() => {});
  if (estado.vozLigada) {
    ligarSessaoDeMidia();
    lerFone(estado.fone ? estado.fone.frase : 0);
  } else {
    pausarFone();
  }
  mostrarControlesDoFone();
}

function mostrarControlesDoFone() {
  const raiz = estado.raiz;
  const f = estado.fone;
  if (!raiz || !f) {
    return;
  }
  const tocar = raiz.querySelector('[data-tutorial="fone-tocar"]');
  const vozB = raiz.querySelector('[data-tutorial="fone-voz"]');
  if (tocar) {
    tocar.innerHTML = icone(f.tocando ? 'pause' : 'play_arrow');
    tocar.setAttribute('aria-label', f.tocando ? 'Pausar a voz' : 'Ouvir');
  }
  if (vozB) {
    vozB.innerHTML = icone(estado.vozLigada ? 'volume_up' : 'volume_off');
    vozB.setAttribute('aria-label', estado.vozLigada ? 'Desligar a voz da ajuda' : 'Ligar a voz da ajuda');
  }
}

// ---------------------------------------------------------------------------
// Treino: a pessoa faz cada passo
// ---------------------------------------------------------------------------

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Os treinos gravam de verdade: só nas conferências de demonstração e de treino (decisão de 11/12/2026). Na fase real,
 * o "Fazer comigo" que guia o cadastro de verdade fica para depois (dev_local/ajuda_no_app.md).
 * @return {boolean}
 */
/**
 * O que acontece no treino, para a tela Testes (23/12/2026, medir_teste.js): passo (desenhado), acertou, errou,
 * sem-saida e fim (com concluiu). O detalhe leva o número e o passo.
 */
export const eventosTreino = new EventTarget();

/**
 * O robô dos Testes (23/12/2026): o treino guia o robô por baixo, sem card, sem anel, sem voz e quase sem a pausa
 * depois de cada acerto. O card fica na página (o robô toca no Continuar dele), mas invisível (css/telas.css).
 */
export const PAUSA_SEM_AJUDA_MS = 150;
let semAjuda = false;

/** @param {boolean} sim */
export function treinarSemAjuda(sim) {
  semAjuda = Boolean(sim);
  document.body.classList.toggle('treino-sem-ajuda', semAjuda);
  if (semAjuda && voz.falando) {
    pausarVoz();
  }
}

/** @param {string} tipo @param {!Object=} detalhe */
function avisarTreino(tipo, detalhe = {}) {
  eventosTreino.dispatchEvent(new CustomEvent(tipo, {detail: detalhe}));
}

/**
 * O passo do treino em andamento, para o robô da tela Testes.
 * @return {?{n: number, passo: !Object, el: ?HTMLElement, ocupado: boolean}}
 */
export function passoDoTreino() {
  const t = estado.treino;
  const passo = t && t.passos[t.n];
  return passo ? {n: t.n, passo, el: achar(passo), ocupado: t.ocupado} : null;
}

export function podePraticar() {
  return faseAtual() !== 'real';
}

/**
 * Começa um treino (pela Ajuda da tela ou pelo Como fazer…). Com inicio, o app vai antes até a tela dele.
 * @param {string} id
 */
export function iniciarTreino(id) {
  const modelo = TREINOS[id];
  if (!modelo || !podePraticar()) {
    return;
  }
  fechar(false);
  const cf = (sessaoAtual() || {}).id_conferencia || '';
  pessoaTreino.comecou(cf, id === 'pessoa_cadastrar' || id === 'familia_cadastrar');
  if (modelo.inicio && location.hash !== modelo.inicio) {
    location.hash = modelo.inicio; // também de um detalhe ou do cadastro: volta para a lista
  }
  // Os textos dizem até quando o cadastro de treino fica ({fica}, {sai}; decisão 19).
  const passos = modelo.passos.map((p) => ({...p, pede: pessoaTreino.comDatas(p.pede)}));
  passos.filter((p) => p.sugereComercio).forEach((p) => sugerirCepDeComercio(cf, p));
  estado.treino = {id, titulo: modelo.titulo, passos, n: -1, erros: 0, ocupado: true, concluiu: false,
    feitos: [], // os passos já feitos ({n, tela}), para o Passo anterior
    timer: setInterval(seguirAlvoDoTreino, 300)};
  estado.leitorAntes = leitorAtual();
  montar(true);
  const raiz = estado.raiz;
  raiz.querySelector('.tutorial-acoes').hidden = true;
  raiz.querySelector('.tutorial-acoes-treino').hidden = false;
  contar('tutorial', {nome: 'treino aberto', tela: modelo.titulo});
  proximoPassoDoTreino();
}

/**
 * O passo do CEP sugere o de um comércio de treino da conferência, se este celular já tem o endereço dele (aberto antes
 * em Famílias). Sem nenhum, o passo fica como está.
 * @param {string} cf
 * @param {!Object} passo A cópia do passo, só deste treino.
 */
async function sugerirCepDeComercio(cf, passo) {
  try {
    const {ehDeTreino, lerFamiliaGuardada} = await import('../telas/familia_dados.js');
    const comercios = (await db.listar(db.STORES.FAMILIAS, cf)).filter((f) => ehDeTreino(f) && !f.encerrada);
    for (const f of comercios) {
      const d = await lerFamiliaGuardada(cf, f.id);
      const cep = String((d && d.endereco && d.endereco.cep) || '').replace(/\D/g, '');
      if (cep.length === 8) {
        const formatado = cep.slice(0, 5) + '-' + cep.slice(5);
        passo.pede += ' Se não souber, use o CEP de ' + f.nome + ': ' + formatado + '.';
        passo.exemplo = formatado;
        return;
      }
    }
  } catch {
    // sem a lista ou com o cofre fechado: sem sugestão
  }
}

/** A tela redesenha a cada toque: o destaque acompanha o elemento novo. */
function seguirAlvoDoTreino() {
  const t = estado.treino;
  const passo = t && t.passos[t.n];
  const el = passo && achar(passo);
  if (el) {
    estado.alvo = el;
    posicionar();
  }
  mostrarControles();
}

/**
 * Espera o elemento do passo aparecer (a tela pode estar trocando ou buscando os dados).
 * @param {!Object} t
 * @param {!Object} passo
 * @return {!Promise<?HTMLElement>}
 */
async function esperarAlvo(t, passo) {
  const limite = Date.now() + (passo.opcional ? 1200 : 8000);
  while (estado.treino === t && Date.now() < limite) {
    const el = achar(passo);
    if (el) {
      return el;
    }
    await espera(100);
  }
  return null;
}

/**
 * O passo já foi feito (rascunho de uma visita em andamento) ou não se aplica.
 * @param {!Object} t
 * @param {!Object} passo
 * @return {!Promise<boolean>}
 */
async function passoJaFeito(t, passo) {
  if (passo.pularSeExiste && document.querySelector(passo.pularSeExiste)) {
    return true;
  }
  if (passo.pularSeMarcado) {
    const el = achar(passo);
    if (el && el.getAttribute('aria-pressed') === 'true') {
      return true;
    }
  }
  if (passo.textoDoBotao) {
    const limite = Date.now() + 1200; // o botão muda de nome logo depois do toque anterior
    while (estado.treino === t && Date.now() < limite) {
      const el = achar(passo);
      if (el && el.textContent.includes(passo.textoDoBotao)) {
        return false;
      }
      await espera(100);
    }
    return true;
  }
  return false;
}

async function proximoPassoDoTreino() {
  const t = estado.treino;
  if (!t) {
    return;
  }
  t.ocupado = true;
  t.erros = 0;
  for (;;) {
    t.n += 1;
    const passo = t.passos[t.n];
    if (!passo) {
      fechar(true);
      return;
    }
    if (passo.pularEm && passo.pularEm.includes(location.hash.split('/')[0])) {
      continue;
    }
    const el = await esperarAlvo(t, passo);
    if (estado.treino !== t) {
      return;
    }
    if (!el) {
      if (passo.opcional) {
        continue;
      }
      treinoSemSaida(passo.semAlvo || 'Não encontrei o próximo passo nesta tela. Feche e comece de novo pela Ajuda.');
      return;
    }
    if (await passoJaFeito(t, passo)) {
      if (estado.treino !== t) {
        return;
      }
      continue;
    }
    if (estado.treino !== t) {
      return;
    }
    if (passo.tipo === 'fim') {
      t.concluiu = true;
    }
    t.ocupado = false;
    desenharPassoDoTreino(passo, achar(passo) || el);
    return;
  }
}

/** @param {string} texto */
function treinoSemSaida(texto) {
  const raiz = estado.raiz;
  avisarNoTexto(true);
  raiz.querySelector('#tutorialTitulo').textContent = 'Não deu para continuar';
  raiz.querySelector('#tutorialTexto').textContent = texto;
  raiz.querySelector('#tutorialRetorno').hidden = true;
  raiz.querySelector('[data-tutorial="mostrar"]').hidden = true;
  raiz.querySelector('[data-tutorial="continuar"]').hidden = true;
  falar('Não deu para continuar. ' + texto);
  avisarTreino('sem-saida', {texto});
  estado.alvo = document.querySelector('[data-barra="ajuda"]');
  posicionar();
}

const TEMPO_OTIMO_MS = 4000; // quanto o "Ótimo!" fica no card do passo seguinte

/** @param {string} texto @param {string} classe ok ou erro */
function retornoDoTreino(texto, classe) {
  const r = estado.raiz.querySelector('#tutorialRetorno');
  r.textContent = texto;
  r.className = 'tutorial-retorno ' + classe;
  r.hidden = false;
}

/** @param {!Object} passo @param {!HTMLElement} el */
function desenharPassoDoTreino(passo, el) {
  const t = estado.treino;
  const raiz = estado.raiz;
  avisarNoTexto(false);
  estado.moveuNoPasso = false;
  raiz.querySelector('#tutorialContagem').textContent = t.titulo.replace(/ uma? /, ' ') + ' ' + (t.n + 1) + '/' +
    t.passos.length;
  raiz.querySelector('#tutorialTitulo').textContent = passo.titulo;
  raiz.querySelector('#tutorialTexto').textContent = passo.pede;
  // "Ótimo!" fica no card do passo seguinte por uns segundos (20/12/2026): no passo feito ele aparecia por menos de
  // 1 segundo, e não dava para ler. Na fala, ele já vem junto com o passo seguinte.
  clearTimeout(estado.tempoOtimo);
  if (t.acertou) {
    retornoDoTreino('✓ Ótimo!', 'ok');
    const retorno = raiz.querySelector('#tutorialRetorno');
    estado.tempoOtimo = setTimeout(() => {
      if (estado.treino === t && retorno.classList.contains('ok')) {
        retorno.hidden = true;
        posicionar();
      }
    }, TEMPO_OTIMO_MS);
  } else {
    raiz.querySelector('#tutorialRetorno').hidden = true;
  }
  raiz.querySelector('.tutorial-destaque').classList.remove('tutorial-pulsando');
  raiz.querySelector('[data-tutorial="mostrar"]').hidden = true;
  const continuar = raiz.querySelector('[data-tutorial="continuar"]');
  continuar.hidden = passo.tipo === 'tocar';
  continuar.textContent = passo.tipo === 'fim' ? 'Pronto' : 'Continuar';
  mostrarControles();
  definirLeitor(() => passo.titulo + '. ' + passo.pede);
  const fala = passo.titulo.replace(/[.!?]$/, '') + (passo.titulo.endsWith('!') ? '! ' : '. ') + passo.pede;
  // "Ótimo!" numa fala só (14/12/2026): sozinho, era cortado pelo próximo passo, ou pela tela (a Chegada cala a voz).
  falar((t.acertou ? 'Ótimo! ' : '') + fala);
  t.acertou = false;
  estado.fala = fala; // "ouvir de novo" repete só o passo
  const card = raiz.querySelector('.tutorial-card');
  card.style.width = larguraDoCard() + 'px';
  estado.alvo = el;
  // Passo de escrever: o botão Falar já escreve neste campo, sem tocar nele antes (20/12/2026)
  if (passo.tipo === 'escrever') {
    definirCampoDoFalar(el.matches('input, textarea') ? el : el.querySelector('input, textarea'));
  }
  rolarAte(el, 0, false);
  conferirRolagem();
  posicionar();
  raiz.querySelector('#tutorialTitulo').focus({preventScroll: true});
  avisarTreino('passo', {n: t.n, total: t.passos.length, titulo: passo.titulo, tipo: passo.tipo});
}

/** @param {string=} detalhe O que a tela disse (ex.: ao salvar). */
function errouNoTreino(detalhe) {
  const t = estado.treino;
  const passo = t.passos[t.n];
  t.erros += 1;
  avisarTreino('errou', {n: t.n, titulo: passo.titulo, detalhe: detalhe || ''});
  vibrar(60);
  contar('tutorial', {nome: 'treino errou: ' + passo.titulo, tela: t.titulo});
  retornoDoTreino('Tente de novo', 'erro');
  avisarNoTexto(true);
  const raiz = estado.raiz;
  raiz.querySelector('#tutorialTexto').textContent = detalhe || passo.erro;
  definirLeitor(() => 'Tente de novo. ' + (detalhe || passo.erro));
  t.acertou = false;
  falar('Tente de novo. ' + (detalhe || passo.erro));
  if (t.erros >= 2) {
    raiz.querySelector('.tutorial-destaque').classList.add('tutorial-pulsando');
    raiz.querySelector('[data-tutorial="mostrar"]').hidden = false;
  }
  const el = achar(passo);
  if (el) {
    estado.alvo = el;
    rolarAte(el, 0, false);
  }
  posicionar();
}

async function acertouNoTreino() {
  const t = estado.treino;
  const passo = t.passos[t.n];
  t.ocupado = true;
  t.feitos.push({n: t.n, tela: location.hash});
  avisarTreino('acertou', {n: t.n, titulo: passo.titulo});
  mostrarControles();
  clearTimeout(estado.tempoOtimo);
  retornoDoTreino('✓ Ótimo! Próximo passo', 'ok');
  if (voz.falando) {
    pausarVoz(); // a instrução do passo já feito
  }
  t.acertou = true; // o "Ótimo!" é falado junto com o próximo passo
  const raiz = estado.raiz;
  raiz.querySelector('[data-tutorial="mostrar"]').hidden = true;
  raiz.querySelector('[data-tutorial="continuar"]').hidden = true;
  raiz.querySelector('.tutorial-destaque').classList.remove('tutorial-pulsando');
  if (passo.espera) {
    // Salvou: a tela troca (espera.em). Se a tela mostrar um erro (espera.msg), o passo volta, com o que ela disse.
    const limite = Date.now() + 8000;
    while (estado.treino === t && Date.now() < limite && !passo.espera.em.test(location.hash)) {
      const aviso = document.querySelector(passo.espera.msg);
      if (aviso && aviso.textContent.trim()) {
        t.ocupado = false;
        t.feitos.pop();
        errouNoTreino(aviso.textContent.trim());
        return;
      }
      await espera(100);
    }
    if (estado.treino !== t) {
      return;
    }
  }
  await espera(semAjuda ? PAUSA_SEM_AJUDA_MS : 900);
  if (estado.treino === t) {
    proximoPassoDoTreino();
  }
}

/** Depois de dois erros: o app faz o passo pela pessoa. */
function mostrarParaMim() {
  const t = estado.treino;
  const passo = t && t.passos[t.n];
  const el = passo && achar(passo);
  if (!el || t.ocupado) {
    return;
  }
  if (passo.tipo === 'escrever') {
    const escrito = el.value.trim();
    el.value = (escrito && (!passo.confere || passo.confere(escrito)) ? escrito : passo.exemplo) || escrito;
    el.dispatchEvent(new Event('input', {bubbles: true}));
    acertouNoTreino();
  } else if (passo.tipo === 'escolher') {
    continuarTreino();
  } else {
    // Com "perto", o destaque é o grupo: o toque vai na primeira opção dele.
    (el.matches(passo.alvo) ? el : el.querySelector(passo.alvo)).click(); // passa por aoClicarNoTreino, como um toque certo
  }
}

function continuarTreino() {
  const t = estado.treino;
  const passo = t && t.passos[t.n];
  if (!passo || t.ocupado) {
    return;
  }
  if (passo.tipo === 'fim') {
    fechar(true);
    return;
  }
  if (passo.tipo === 'escolher') {
    if (document.querySelector(passo.campo).value.trim()) {
      acertouNoTreino();
    } else {
      errouNoTreino();
    }
    return;
  }
  const el = achar(passo);
  // Campo opcional (20/12/2026): em branco também segue
  if (el && passo.podeFicarEmBranco && !el.value.trim()) {
    acertouNoTreino();
    return;
  }
  if (el && el.value.trim().length >= (passo.minimo || 5) && (!passo.confere || passo.confere(el.value.trim()))) {
    acertouNoTreino();
  } else {
    errouNoTreino();
  }
}

/**
 * No treino, só o toque certo tem efeito: o errado é barrado antes de chegar ao botão. Rolar a tela continua livre.
 * @param {!MouseEvent} e
 */
function aoClicarNoTreino(e) {
  const t = estado.treino;
  if (!t || !(e.target instanceof Element) || e.target.closest('.tutorial-card, [data-barra="ajuda"]')) {
    return;
  }
  const barrar = () => {
    e.preventDefault();
    e.stopPropagation();
  };
  if (t.doApp) {
    return;
  }
  if (t.ocupado) {
    // Tocar num rótulo (o papel) gera outro clique, no campo dentro dele: faz parte do mesmo toque certo (13/12/2026).
    if (!(t.rotulo && t.rotulo.contains(e.target))) {
      barrar();
    }
    return;
  }
  const passo = t.passos[t.n];
  const tocado = e.target.closest(passo.alvo);
  const noAlvo = tocado && temOTexto(tocado, passo);
  if (passo.tipo === 'escrever' || passo.tipo === 'escolher') {
    if (!noAlvo && !e.target.closest('#btnAudioHub')) {
      barrar();
      errouNoTreino();
    }
  } else if (passo.tipo === 'fim') {
    barrar();
  } else if (noAlvo) {
    t.rotulo = tocado.closest('label');
    setTimeout(() => {
      t.rotulo = null;
    }, 0);
    acertouNoTreino();
  } else {
    barrar();
    errouNoTreino();
  }
}

// ---------------------------------------------------------------------------
// Posição do card, da seta e do destaque
// ---------------------------------------------------------------------------

/**
 * A faixa da tela onde o card pode ficar: entre a barra da tela e a barra de baixo, salvo quando o elemento
 * explicado está numa delas.
 * @param {!HTMLElement} alvo
 * @return {{topo: number, base: number}}
 */
function limites(alvo) {
  const caixa = moldura();
  const altura = Math.min(caixa.bottom, window.visualViewport ? window.visualViewport.height : window.innerHeight);
  const barra = document.getElementById('barraTela');
  const header = document.getElementById('appHeader');
  const rodape = document.getElementById('appFooter');
  if (alvo.closest('#bottomSheet, #scrimOpcoes')) {
    return {topo: caixa.top, base: altura}; // gaveta aberta, por cima das barras
  }
  const emCima = alvo.closest('#appHeader, #barraTela');
  const embaixo = alvo.closest('#appFooter');
  const fundoDe = (el) => (el && el.getBoundingClientRect().height ? el.getBoundingClientRect().bottom : 0);
  let topo = emCima ? caixa.top : Math.max(fundoDe(barra), fundoDe(header));
  const area = alvo.closest('#areaConteudo');
  if (area) {
    // A área começa abaixo de todas as barras do alto, também a faixa da visita (Início, Modo Bolso, Ouvir).
    topo = Math.max(topo, area.getBoundingClientRect().top);
  }
  let base = altura;
  if (!embaixo && rodape && rodape.getBoundingClientRect().height) {
    base = Math.min(base, rodape.getBoundingClientRect().top);
  }
  topo = Math.max(caixa.top, topo);
  // A faixa fica embaixo, por cima da barra de baixo: o alvo da tela precisa ficar acima dela.
  if (estado.guia && estado.raiz && !embaixo && !emCima) {
    base = Math.min(base, altura - estado.raiz.querySelector('.tutorial-card').offsetHeight - 2 * FOLGA_FAIXA);
  }
  return {topo, base};
}

/** Distância da faixa às bordas da tela. */
const FOLGA_FAIXA = 8;

/**
 * A faixa (11/12/2026): embaixo, salvo quando cobriria o alvo (a barra de baixo, o fim da tela): aí vai para o alto.
 * Sem seta e sem escurecer a tela: o anel marca o alvo, e o círculo pulsando mostra onde tocar no treino.
 */
function posicionarFaixa() {
  const {raiz, alvo} = estado;
  const card = raiz.querySelector('.tutorial-card');
  const destaque = raiz.querySelector('.tutorial-destaque');
  const toque = raiz.querySelector('.tutorial-toque');
  const r = alvo.getBoundingClientRect();
  const caixa = moldura();
  const folga = 4;
  Object.assign(destaque.style, {left: (r.left - caixa.left - folga) + 'px', top: (r.top - caixa.top - folga) + 'px',
    width: (r.width + folga * 2) + 'px', height: (r.height + folga * 2) + 'px'});
  const largura = Math.min(caixa.width - FOLGA_FAIXA * 2, 560);
  card.style.width = largura + 'px';
  card.style.left = (caixa.width - largura) / 2 + 'px';
  const h = card.offsetHeight;
  const altura = Math.min(caixa.bottom, window.visualViewport ? window.visualViewport.height : window.innerHeight);
  const embaixo = altura - h - FOLGA_FAIXA;
  const emCima = caixa.top + FOLGA_FAIXA;
  const cobre = (y) => r.bottom > y && r.top < y + h;
  let y = !cobre(embaixo) || cobre(emCima) ? embaixo : emCima;
  if (estado.lugar !== null) {
    const escolhido = Math.max(emCima, Math.min(caixa.top + estado.lugar, embaixo));
    y = estado.moveuNoPasso || !cobre(escolhido) ? escolhido : y;
  }
  card.style.top = (y - caixa.top) + 'px';
  card.classList.toggle('faixa-em-cima', y === emCima);
  // O círculo de toque: no treino, nos passos de tocar, no meio do alvo (com "perto", do botão, não do grupo).
  const t = estado.treino;
  const passo = t && !t.ocupado && t.passos[t.n];
  let ponto = null;
  if (passo && passo.tipo === 'tocar') {
    ponto = alvo.matches(passo.alvo) ? alvo : alvo.querySelector(passo.alvo) || alvo;
  }
  const visivelNaTela = r.bottom > caixa.top && r.top < altura;
  toque.hidden = !ponto || !visivelNaTela;
  if (!toque.hidden) {
    const p = ponto.getBoundingClientRect();
    toque.style.left = (p.left + p.width / 2 - caixa.left) + 'px';
    toque.style.top = (p.top + p.height / 2 - caixa.top) + 'px';
  }
}

function posicionar() {
  cancelAnimationFrame(estado.quadro);
  estado.quadro = 0;
  const {raiz, alvo} = estado;
  if (!raiz || !alvo) {
    return;
  }
  if (!alvo.isConnected) {
    if (estado.treino || estado.escolhendo) {
      return;
    }
    // A tela redesenhou: acha o elemento de novo, sem recomeçar a fala (14/12/2026: a fala redesenhava a tela, que
    // recomeçava a fala, sem fim).
    const novo = achar(estado.passos[estado.n]);
    if (!novo) {
      mostrarPasso(); // sumiu: tira o passo e segue
      return;
    }
    estado.alvo = parteVisivel(novo, estado.guia ? 0 : raiz.querySelector('.tutorial-card').offsetHeight);
    posicionar();
    return;
  }
  if (estado.guia) {
    posicionarFaixa();
    return;
  }
  const card = raiz.querySelector('.tutorial-card');
  const seta = raiz.querySelector('.tutorial-seta');
  const destaque = raiz.querySelector('.tutorial-destaque');
  const r = alvo.getBoundingClientRect();
  const caixa = moldura();
  const {topo, base} = limites(alvo);

  // Destaque: um pouco maior que o elemento. As medidas vêm da janela; o desenho conta a partir da moldura.
  const folga = 4;
  Object.assign(destaque.style, {left: (r.left - caixa.left - folga) + 'px', top: (r.top - caixa.top - folga) + 'px',
    width: (r.width + folga * 2) + 'px', height: (r.height + folga * 2) + 'px'});

  const larguraCard = larguraDoCard();
  const esquerda = (caixa.width - larguraCard) / 2;
  card.style.width = larguraCard + 'px';
  card.style.left = esquerda + 'px';
  const h = card.offsetHeight;
  const acima = r.top - topo;
  const abaixo = base - r.bottom;
  let emBaixo;
  if (abaixo >= h + ESPACO) {
    emBaixo = true;
  } else if (acima >= h + ESPACO) {
    emBaixo = false;
  } else {
    emBaixo = abaixo >= acima;
  }
  let y = emBaixo ? r.bottom + ESPACO : r.top - ESPACO - h;
  // Elemento fora da faixa visível (rolou): o card fica preso na borda.
  y = Math.max(topo + 4, Math.min(y, base - h - 4));
  card.style.top = (y - caixa.top) + 'px';
  card.classList.toggle('seta-em-cima', emBaixo);
  card.classList.toggle('seta-embaixo', !emBaixo);
  const meio = Math.max(r.left, Math.min(r.right, r.left + r.width / 2));
  seta.style.left = Math.max(18, Math.min(larguraCard - 18, meio - caixa.left - esquerda)) + 'px';
  // Sem o elemento à vista, a seta some (o card não aponta para o vazio).
  seta.hidden = r.bottom < topo || r.top > base;
}

function agendarPosicao() {
  if (estado.raiz && !estado.quadro) {
    estado.quadro = requestAnimationFrame(posicionar);
  }
}

// ---------------------------------------------------------------------------
// Início
// ---------------------------------------------------------------------------

/** Liga o botão Ajuda e a posição do card (uma vez, ao abrir o app). */
export async function iniciarTutoriais() {
  try {
    estado.vistos = (await db.lerConfig(CHAVE_VISTOS)) || {};
    estado.vozLigada = (await db.lerConfig(CHAVE_VOZ)) !== false;
    estado.textoVisivel = (await db.lerConfig(CHAVE_TEXTO)) !== false;
  } catch (erro) {
    estado.vistos = {};
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-barra="ajuda"]')) {
      vibrar();
      const chave = chaveAtual();
      if (estado.raiz) {
        fechar(true);
      } else {
        abrirEscolha(chave); // também antes de entrar (15/12/2026): Usar com fone e Conhecer esta tela
      }
    }
  });
  document.addEventListener('click', aoClicarNoTreino, true);
  // Falar no treino (20/12/2026): a voz da Ajuda para, senão o microfone escuta ela no lugar da pessoa.
  document.addEventListener('pointerdown', (e) => {
    if (estado.treino && voz.falando && e.target instanceof Element && e.target.closest('#btnAudioHub')) {
      pausarVoz();
    }
  }, true);
  // Entrou (ou tocou em Continuar): o painel de entrar fecha, e a ajuda dele some junto, já na tela da tranca (15/12/2026).
  new MutationObserver(() => {
    const corpo = document.body.classList;
    if (estado.raiz && !estado.treino && estado.chave === 'login' &&
        (!corpo.contains('painel-aberto') || corpo.contains('com-trava'))) {
      fechar(false);
    }
  }).observe(document.body, {attributes: true, attributeFilter: ['class']});
  eventosDaVoz.addEventListener('mudou', mostrarBotaoOuvir);
  window.addEventListener('hashchange', () => {
    if (!estado.treino) {
      fechar(false);
      return;
    }
    // O treino atravessa as telas: guarda o leitor da tela nova, para devolver ao terminar.
    setTimeout(() => {
      const t = estado.treino;
      if (t) {
        estado.leitorAntes = leitorAtual();
        const passo = t.passos[t.n];
        if (passo && !t.ocupado) {
          definirLeitor(() => passo.titulo + '. ' + passo.pede);
        }
      }
    }, 0);
  });
  ['touchmove', 'wheel'].forEach((gesto) => document.addEventListener(gesto, () => {
    estado.rolou = true; // a pessoa está rolando a tela: conferirRolagem não mexe
  }, {passive: true}));
  document.addEventListener('scroll', agendarPosicao, true);
  window.addEventListener('resize', agendarPosicao);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', agendarPosicao);
    window.visualViewport.addEventListener('scroll', agendarPosicao);
  }
  document.addEventListener('keydown', (e) => {
    if (!estado.raiz) {
      return;
    }
    if (e.key === 'Escape') {
      fechar(true);
    } else if (estado.treino || estado.escolhendo) {
      return;
    } else if (e.key === 'ArrowRight' && !e.target.matches('input, textarea, select')) {
      irPara(estado.n + 1);
    } else if (e.key === 'ArrowLeft' && !e.target.matches('input, textarea, select')) {
      irPara(estado.n - 1);
    }
  });
}
