/**
 * @fileoverview Service worker do app (padrão: dev/padroes/04_pwa_e_performance.md).
 * - Casca (lista ARQUIVOS): cache primeiro. Abre na hora, com ou sem internet.
 *   Para publicar uma versão nova, aumente a VERSAO: o app avisa e a nova vale ao abrir de novo.
 * - Demais arquivos deste site: rede primeiro; sem internet, o que estiver guardado.
 * - No computador do desenvolvedor (localhost, 127.0.0.1, 192.168.*): tudo rede primeiro,
 *   para cada alteração aparecer sem precisar mudar a VERSAO.
 * - Só GET deste site: os pedidos ao script do CC (POST, outro endereço) nunca passam pelo cache.
 */

const VERSAO = 'ssvp-casca-v0.41.0';
// Quando esta versão foi publicada (dia/mês/ano hora:minuto, horário de Brasília; 04/12/2026): aparece no "O que mudou".
// Ao publicar, atualize junto com a VERSAO; na versão seguinte, ela vai para ANTERIORES com a chave "data".
const DATA_VERSAO = "08/12/2026 12:42";

/**
 * Card "Versão Nova" (24/11/2026): o que muda nesta versão, em linguagem simples, e o tipo de atualização.
 * A cada versão, o Claude propõe o texto e o Luiz aprova antes de publicar. Aspas duplas: o app também lê este trecho
 * como JSON, quando o service worker novo demora a responder.
 * NECESSARIA = true quando a versão anterior deixa de funcionar com o servidor: o card fica sem o "Agora não".
 */
const NOVIDADES = [
  "A faixa no alto mostra o ambiente: vermelha na demonstração, amarela no treino e verde no primeiro mês de uso real. Toque no \"?\" para saber o que cada ambiente significa.",
  "Nos comércios de treino, \"Combinados\" passa a se chamar \"Em promoção\", na visita, no histórico, no Ouvir e no Modo Bolso.",
  "As partes que não valem para os comércios mostram \"Não se aplica ao treino\": Perguntas, Minuto antes, Auxílios, Como a família está, situação e moradores.",
  "O suporte do Conselho Particular pode tirar a demonstração em Configurações. Saem as pessoas, famílias e visitas fictícias; ficam os vicentinos reais e os comércios de treino.",
  "Importar pessoas: o SSVP aparece no \"Compartilhar\" do app Contatos do Android. O campo Empresa do contato diz a conferência e o Cargo vira o cargo. O suporte pode também dar o cargo de presidente."
];
const NECESSARIA = false;

/**
 * Versões anteriores, a mais nova primeiro (28/11/2026): quem pulou versões vê o que mudou em cada uma, e a
 * atualização é necessária se alguma delas era. Ao publicar, a versão de agora (VERSAO, NOVIDADES e NECESSARIA) entra
 * no topo desta lista. No máximo 10 versões: passou disso, sai a mais antiga que não seja necessária. Versões
 * sem nada que o vicentino perceba ficam de fora. JSON: o app também lê este trecho, e o "];" do fim fica sozinho na
 * linha.
 */
const ANTERIORES = [
  {"versao": "0.40.0", "data": "07/12/2026 10:14", "necessaria": false, "novidades": [
    "Nas conferências de teste, uma faixa vermelha \"Ambiente de treino\" aparece no alto de todas as telas.",
    "Nos comércios de treino, o Gerente e os Atendentes são os mesmos para todos os vicentinos e não podem ser editados.",
    "Nos comércios de treino, Editar, Adicionar morador, Família promovida, Mudar a situação e Encerrar abrem a tela normalmente, com o aviso \"Não funciona em treino\" no alto e o botão \"Fechar\". As visitas ao comércio funcionam normalmente."
  ]},
  {"versao": "0.39.0", "data": "07/12/2026 09:22", "necessaria": false, "novidades": [
    "Nova tela \"Comércios de treino\", só para o suporte do Conselho Particular: mercados, padarias e farmácias perto da reunião, do OpenStreetMap. Cada comércio confirmado vira uma família de treino, com Gerente e 2 Atendentes.",
    "Em \"Dados da conferência\", o suporte busca a posição da reunião pelo endereço, e o endereço pela posição, sem precisar copiar do Google Maps."
  ]},
  {"versao": "0.38.1", "data": "06/12/2026 16:45", "necessaria": false, "novidades": [
    "O presidente da conferência abre \"Dados da conferência\" no menu de Telas e muda o dia, o horário e o local das reuniões. O nome da conferência continua com o suporte do Conselho Particular.",
    "O suporte do Conselho Particular também marca a posição da reunião no mapa, colando os números do Google Maps, e confere o ponto em \"Abrir a posição no mapa\"."
  ]},
  {"versao": "0.38.0", "data": "06/12/2026 16:12", "necessaria": false, "novidades": [
    "O app ficou mais leve nos celulares simples. As listas de Pessoas, Famílias e Visitas não travam mais ao rolar, porque não se redesenham sem necessidade e esperam a rolagem parar.",
    "As gavetas abrem sem o desfoque no fundo, e os botões que pulsam (Ajuda e nuvem) gastam menos o celular.",
    "A letra do app vem junto com ele e aparece igual mesmo sem internet. As próximas atualizações baixam menos dados.",
    "O menu de Telas cabe na tela. Sobra uma faixa escura no alto: tocar nela fecha o menu.",
    "Quem é do suporte de um conselho particular vê a tela \"Dados da conferência\" no menu, para corrigir o nome, o dia, o horário e o local da reunião."
  ]},
  {"versao": "0.37.2", "data": "04/12/2026 18:48", "necessaria": false, "novidades": [
    "O botão \"Atualizar agora\" não fica mais parado em \"Atualizando…\" quando sai uma versão nova com o aviso aberto: ele troca para a mais nova e recarrega."
  ]},
  {"versao": "0.37.1", "data": "04/12/2026 17:45", "necessaria": false, "novidades": [
    "No \"O que mudou\", cada versão mostra a data e a hora em que foi publicada."
  ]},
  {"versao": "0.37.0", "data": "04/12/2026 17:37", "necessaria": false, "novidades": [
    "Em Opções, dá para marcar mais de um filtro, por exemplo Assistidas e Socorridas juntas. A gaveta fica aberta enquanto você marca, e \"Ver a lista\" mostra o resultado.",
    "Os filtros ficam guardados no celular e continuam aplicados na próxima vez que você abrir o app. A busca por nome não fica guardada.",
    "Com filtro, o botão da barra diz \"Lista filtrada\". Para ver a lista inteira, abra Opções e toque em \"Todos\" ou em \"Limpar busca e filtros\"."
  ]},
  {"versao": "0.36.1", "data": "04/12/2026 15:16", "necessaria": false, "novidades": [
    "Em Famílias, o botão \"+ Nova família\" fica no alto da lista. Ele cadastra o responsável e o endereço da família. Os outros moradores entram depois, em \"+ Adicionar morador\".",
    "Em Pessoas, o botão \"+ Nova pessoa\" saiu da gaveta de Opções e também fica no alto da lista."
  ]},
  {"versao": "0.36.0", "data": "03/12/2026 11:05", "necessaria": false, "novidades": [
    "Na visita, o card \"Ouvir\", no alto, tem botões para ouvir a oração, a família, os relatos das últimas visitas (com a data e quem foi), os acordos e as perguntas para conversar. Embaixo de cada botão, um interruptor escolhe o que o app lê no Início e no Modo Bolso. O Modo Bolso agora lê só o que estiver ligado.",
    "Em \"Antes de bater na porta\", antes do Início, a página mostra os textos de tudo o que dá para ouvir.",
    "Perguntas para conversar: sugestões escolhidas pela avaliação da última visita. Foram escritas por vicentinos e ainda não foram revisadas por profissionais.",
    "Nas Configurações, \"Um minuto antes da visita\": respirar devagar e chegar presente.",
    "O resumo do Gemini não usa palavras de diagnóstico. Se o relato falar de risco à vida, a tela mostra um aviso com os números de ajuda, e o aviso não vai para o resumo.",
    "Na lista de famílias, as assistidas aparecem primeiro, depois as socorridas.",
    "A tela que tranca o app explica por que ele tranca, como trocar o desenho ou o PIN e o que fazer se esquecer."
  ]},
  {"versao": "0.28.0", "data": "25/11/2026 17:25", "necessaria": true, "novidades": [
    "Os cargos da conferência passam a ter siglas próprias (PCF, VCF, SCF e TCF), no mesmo padrão que os conselhos vão usar. Nada muda nas telas."
  ]}
];

const EM_DESENVOLVIMENTO =/^(localhost|127\.0\.0\.1|192\.168\.)/.test(self.location.hostname);

const ARQUIVOS = [
  './',
  './index.html',
  './manifest.json',
  './favicon.svg',
  './css/base.css',
  './css/casca.css',
  './css/telas.css',
  './css/desktop.css',
  './js/app.js',
  './js/casca.js',
  './js/core/api_cc.js',
  './js/core/cep.js',
  './js/core/cofre.js',
  './js/core/conselhos.js',
  './js/core/db.js',
  './js/core/filtros_guardados.js',
  './js/telas/dados_conferencia.js',
  './js/telas/comercios_treino.js',
  './js/core/preferencias.js',
  './js/core/sync.js',
  './js/core/voz.js',
  './js/core/numeros_falados.js',
  './js/core/cargos.js',
  './js/core/aniversarios.js',
  './js/core/audios.js',
  './js/core/contatos_agenda.js',
  './js/core/nomes_ata.js',
  './js/core/perguntas_conversa.js',
  './js/core/listar_varias.js',
  './js/componentes/modo_bolso.js',
  './js/componentes/resumo_falado.js',
  './js/componentes/transcricao.js',
  './js/componentes/lembrete_visita.js',
  './sons/falas/gravando.wav',
  './sons/falas/pausado.wav',
  './sons/falas/parou.wav',
  './sons/falas/guardado.wav',
  './sons/falas/pausa.wav',
  './sons/falas/continua.wav',
  './sons/falas/proxima.wav',
  './sons/falas/anterior.wav',
  './sons/falas/inicio.wav',
  './sons/falas/fim.wav',
  './sons/falas/roteiro.wav',
  './sons/falas/oito_minutos.wav',
  './sons/falas/bateria.wav',
  './js/componentes/barra_conexao.js',
  './js/componentes/barra_tela.js',
  './js/componentes/carregando.js',
  './js/componentes/icone_sync.js',
  './js/componentes/folha_item.js',
  './js/componentes/mapa.js',
  './js/componentes/compartilhar.js',
  './js/componentes/confirmar_email.js',
  './js/componentes/tela_trava.js',
  './js/core/trava.js',
  './js/core/uso.js',
  './js/componentes/tutorial.js',
  './js/componentes/tutoriais.js',
  './js/componentes/bloco_mudanca.js',
  './js/telas/como_funciona.js',
  './js/telas/sugestoes.js',
  './js/telas/sobre.js',
  './js/telas/cuidados.js',
  './js/telas/consolidacao.js',
  './siglas/cuidados.json',
  './js/componentes/endereco_busca.js',
  './js/componentes/campo_data.js',
  './js/componentes/de_onde_vem.js',
  './js/componentes/painel_sync.js',
  './js/componentes/logins_dev.js',
  './js/telas/comum.js',
  './js/telas/pessoas.js',
  './js/telas/pessoa_dados.js',
  './js/telas/pessoa_detalhe.js',
  './js/telas/pessoa_nova.js',
  './js/telas/familias.js',
  './js/telas/familia_dados.js',
  './js/telas/familia_detalhe.js',
  './js/telas/familia_acoes.js',
  './js/telas/visita.js',
  './js/telas/visitas.js',
  './js/telas/visita_completar.js',
  './js/telas/importar_pessoas.js',
  './siglas/siglas_conselhos_centrais.json',
  './siglas/siglas_vinculos.json',
  './siglas/regra_trechos.json',
  './siglas/siglas_auxilios.json',
  './siglas/siglas_meios_transporte.json',
  './fontes/montserrat_latin.woff2',
  './img/marca_ssvp.svg',
  './img/mic.svg',
  './img/home_app_logo.svg',
  './img/icones/icone_192.png',
  './img/icones/apple_touch_icon_180.png',
];

/** Endereços completos da casca, para saber se um pedido é dela. */
const CASCA = new Set(ARQUIVOS.map((a) => new URL(a, self.location).href));

/**
 * Arquivos que quase nunca mudam (06/12/2026, dev_local/desempenho.md item 6): a versão nova copia do cache da
 * anterior, sem baixar de novo (os sons são 852 KB do ~2 MB do app). Para mudar um deles, mude o nome do arquivo.
 */
const REAPROVEITAR = /\/(sons|fontes)\//;

self.addEventListener('install', (evento) => {
  evento.waitUntil((async () => {
    const cache = await caches.open(VERSAO);
    const baixar = [];
    await Promise.all(ARQUIVOS.map(async (arquivo) => {
      const url = new URL(arquivo, self.location.href).href;
      const guardado = REAPROVEITAR.test(url) ? await caches.match(url) : null;
      if (guardado && guardado.ok) {
        await cache.put(url, guardado);
      } else {
        baixar.push(arquivo);
      }
    }));
    await cache.addAll(baixar);
  })());
});

self.addEventListener('activate', (evento) => {
  // Apaga os caches de versões anteriores (inclusive o do protótipo antigo, ssvp-shell-*).
  evento.waitUntil(caches.keys().then((nomes) =>
    // "ssvp-compartilhado" fica: guarda os contatos do "Compartilhar" até a tela Importar pessoas ler.
    Promise.all(nomes.filter((n) => n !== VERSAO && n !== 'ssvp-compartilhado').map((n) => caches.delete(n))))
      .then(() => self.clients.claim()));
});

// A página pergunta a versão (etiqueta do alto) e pede para trocar já pela versão nova ("Atualizar agora", 18/11/2026).
self.addEventListener('message', (evento) => {
  if (evento.data === 'versao' && evento.source) {
    // anteriores: só o app a partir da v0.29.1 lê; os de antes usam novidades e necessaria, como sempre.
    evento.source.postMessage({versao: VERSAO.replace(/^ssvp-casca-v/, ''), novidades: NOVIDADES, necessaria: NECESSARIA,
      anteriores: ANTERIORES, data: DATA_VERSAO});
  } else if (evento.data === 'atualizar') {
    self.skipWaiting();
  }
});

/** Sinal fraco: depois deste tempo, desiste da rede e usa o que estiver guardado. */
const ESPERA_REDE_MS = 5000;

/**
 * Rede primeiro; guarda a resposta; sem rede (ou rede lenta demais), o que estiver guardado.
 * @param {!Request} pedido
 * @return {!Promise<!Response>}
 */
async function redePrimeiro(pedido) {
  let espera;
  const relogio = new Promise((_, falhar) => {
    espera = setTimeout(() => falhar(new Error('rede lenta')), ESPERA_REDE_MS);
  });
  try {
    const resposta = await Promise.race([fetch(pedido), relogio]);
    clearTimeout(espera);
    if (resposta.ok) {
      const cache = await caches.open(VERSAO);
      await cache.put(pedido, resposta.clone());
    }
    return resposta;
  } catch (erro) {
    clearTimeout(espera);
    const guardada = await caches.match(pedido, {ignoreSearch: true});
    if (guardada) {
      return guardada;
    }
    if (pedido.mode === 'navigate') {
      return (await caches.match('./index.html')) || Response.error();
    }
    return Response.error();
  }
}

/**
 * Cache primeiro (casca); se não estiver guardado, busca na rede.
 * @param {!Request} pedido
 * @return {!Promise<!Response>}
 */
async function cachePrimeiro(pedido) {
  const guardada = await caches.match(pedido, {ignoreSearch: true});
  return guardada || redePrimeiro(pedido);
}

/**
 * Contatos que chegam pelo "Compartilhar" do Android (share_target do manifest.json, 07/12/2026): o arquivo .vcf fica
 * guardado no cache "ssvp-compartilhado" e o app abre em Importar pessoas, que o lê e apaga (importar_pessoas.js).
 * @param {!Request} pedido
 * @return {!Promise<!Response>}
 */
async function receberContatosCompartilhados(pedido) {
  const destino = new URL('./index.html#importar', self.registration.scope).href;
  try {
    const dados = await pedido.formData();
    const arquivos = dados.getAll('contatos').filter((f) => f && typeof f.text === 'function');
    const textos = await Promise.all(arquivos.slice(0, 20).map((f) => f.text()));
    const texto = textos.join(String.fromCharCode(10)).slice(0, 5000000);
    if (texto.trim()) {
      const cache = await caches.open('ssvp-compartilhado');
      await cache.put('./contatos-compartilhados', new Response(texto, {headers: {'content-type': 'text/vcard'}}));
    }
  } catch (erro) {
    // Sem o arquivo, a tela abre vazia: dá para escolher os contatos de novo.
  }
  return Response.redirect(destino, 303);
}

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request;
  const url = new URL(pedido.url);
  if (pedido.method === 'POST' && url.origin === self.location.origin && url.pathname.endsWith('/compartilhar-contatos')) {
    evento.respondWith(receberContatosCompartilhados(pedido));
    return;
  }
  if (pedido.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }
  // Só os arquivos da lista: páginas de testes/ continuam rede primeiro, para não ficarem velhas.
  const daCasca = CASCA.has(url.origin + url.pathname);
  evento.respondWith(!EM_DESENVOLVIMENTO && daCasca ? cachePrimeiro(pedido) : redePrimeiro(pedido));
});
