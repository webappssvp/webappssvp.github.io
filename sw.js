/**
 * @fileoverview Service worker do app (padrão: dev/padroes/04_pwa_e_performance.md).
 * - Casca (lista ARQUIVOS): cache primeiro. Abre na hora, com ou sem internet.
 *   Para publicar uma versão nova, aumente a VERSAO: o app avisa e a nova vale ao abrir de novo.
 * - Demais arquivos deste site: rede primeiro; sem internet, o que estiver guardado.
 * - No computador do desenvolvedor (localhost, 127.0.0.1, 192.168.*): tudo rede primeiro,
 *   para cada alteração aparecer sem precisar mudar a VERSAO.
 * - Só GET deste site: os pedidos ao script do CC (POST, outro endereço) nunca passam pelo cache.
 */

const VERSAO = 'ssvp-casca-v0.46.0';
// Quando esta versão foi publicada (dia/mês/ano hora:minuto, horário de Brasília; 04/12/2026): aparece no "O que mudou".
// Ao publicar, atualize junto com a VERSAO; na versão seguinte, ela vai para ANTERIORES com a chave "data".
const DATA_VERSAO = "21/12/2026 09:04";

/**
 * Card "Versão Nova" (24/11/2026): o que muda nesta versão, em linguagem simples, e o tipo de atualização.
 * A cada versão, o Claude propõe o texto e o Luiz aprova antes de publicar. Aspas duplas: o app também lê este trecho
 * como JSON, quando o service worker novo demora a responder.
 * NECESSARIA = true quando a versão anterior deixa de funcionar com o servidor: o card fica sem o "Agora não".
 */
const NOVIDADES = [
  "Pessoas desativadas: o presidente e o vice agora podem ver quem foi desativado, com a data, o motivo e quem desativou. Na tela Pessoas, toque em Opções e, em Situação, escolha Desativadas.",
  "Novo botão \"Reativar\": a pessoa volta para a lista com o mesmo papel. Se ela entra no app, usa a mesma senha. O cargo que tinha não volta.",
  "Corrigido: em algumas conferências, o motivo da desativação não ficava guardado."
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
  {"versao": "0.45.0", "data": "21/12/2026 08:07", "necessaria": false, "novidades": [
    "Novo no menu Telas, depois de entrar: \"Perdi o celular\". No painel de conexão, o botão vermelho \"Sair de todos os aparelhos\" fecha o app em todos os celulares.",
    "Confirmação de e-mail: na tela da pessoa, embaixo do e-mail, aparece se ele já foi confirmado. O botão \"Enviar e-mail de confirmação\" manda à pessoa um e-mail com o botão \"Confirmar meu e-mail\".",
    "Todas as pessoas podem ter e-mail, inclusive assistidos e socorridos.",
    "Vicentinos e aspirantes podem cadastrar benfeitores, sem o e-mail.",
    "No cadastro de pessoas, os campos que podem ficar em branco mostram \"(opcional)\". Para socorridos e assistidos, rua, número e bairro são obrigatórios.",
    "Nova opção \"Sem endereço fixo\", para quem vive na rua, por exemplo. No lugar do endereço, escreva onde encontrar a pessoa.",
    "Falar: nomes, bairro e cidade saem com as iniciais maiúsculas, como \"Maria da Silva\".",
    "Falar: quando nada é escrito, um aviso diz o motivo e ensina a liberar o microfone do Chrome.",
    "Na Ajuda, novo treino \"Cadastrar uma família\". No treino \"Cadastrar uma pessoa\", o papel é Socorrido, e o botão Falar escreve no campo de cada passo: nome, celular, CEP, rua, número, ponto de referência e bairro.",
    "Nos treinos, \"✓ Ótimo!\" fica 4 segundos na tela. A voz diz \"exemplo\" onde está escrito \"Ex.\".",
    "Nas listas, os cartões têm letras e ícones maiores. Ao atualizar, o botão mostra o progresso até o fim.",
    "Corrigido: o socorrido cadastrado na Ajuda não mostrava os botões Editar, Passar para assistido, Mudar papel, Desativar e Excluir."
  ]},
  {"versao": "0.44.5", "data": "15/12/2026 10:19", "necessaria": false, "novidades": [
    "Na tela de entrar, a Ajuda agora mostra opções: Usar com fone, Como entrar e Primeiro acesso (como criar a senha).",
    "Em Como entrar, a Ajuda recomenda não deixar o celular salvar a senha: assim, se ele for perdido ou roubado, ninguém consegue entrar no app."
  ]},
  {"versao": "0.44.4", "data": "15/12/2026 09:18", "necessaria": false, "novidades": [
    "No card \"Usar com fone\", da Ajuda: botões no alto para pausar e continuar, ouvir do começo e ligar ou desligar o som."
  ]},
  {"versao": "0.44.3", "data": "15/12/2026 09:05", "necessaria": false, "novidades": [
    "Em \"Usar com fone\", na Ajuda: o texto agora explica que o fone também protege a privacidade das famílias."
  ]},
  {"versao": "0.44.2", "data": "15/12/2026 08:36", "necessaria": false, "novidades": [
    "Novo na Ajuda de todas as telas: \"Usar com fone\". Explica por que usar um fone com microfone e como ele ajuda na rua, em casa e na visita."
  ]},
  {"versao": "0.44.1", "data": "14/12/2026 11:28", "necessaria": false, "novidades": [
    "A ajuda de Registrar visita ficou mais curta: 6 passos, com o mais importante primeiro. Para ver os outros, toque em \"Ver o resto da tela\".",
    "Nos treinos, a voz diz \"Ótimo!\" depois de cada passo certo.",
    "Em \"Procurar atualização\", o aviso de que a versão está baixando fica na tela até o fim.",
    "Corrigido: a ajuda de Registrar visita podia travar quando a voz terminava de falar.",
    "Corrigido: o campo explicado pela ajuda ficava escondido atrás da barra do alto.",
    "Corrigido: no treino de Registrar visita, a voz da ajuda parava depois da Chegada.",
    "Corrigido: no treino de Registrar visita, o relato agora vem depois de sair da casa da família."
  ]},
  {"versao": "0.44.0", "data": "14/12/2026 09:52", "necessaria": false, "novidades": [
    "A Ajuda agora fala: a voz do celular lê cada passo, e um anel mostra na tela do que ela está falando.",
    "No card da Ajuda, os botões servem para voltar, pausar, avançar, desligar o som e fechar. O olho esconde o texto, para você ver mais da tela. Para mover o card, arraste pelo título, entre as linhas tracejadas.",
    "Nova tela \"Como fazer…\", no Menu, com o passo a passo para cadastrar, editar e desativar uma pessoa e para registrar uma visita.",
    "Nas conferências de demonstração e de treino, \"Fazer comigo\" acompanha você em cada toque. A pessoa cadastrada nesse treino é apagada de madrugada.",
    "Com fone de ouvido, na Ajuda: um toque no botão pausa ou repete, dois passam para o próximo passo e três voltam ao anterior.",
    "Na tela de entrar, o card \"Instalar no celular\" coloca o ícone do app na tela do aparelho. No iPhone, ele mostra o passo a passo.",
    "No menu ⋮, no alto da tela, \"Procurar atualização\" mostra na hora se há uma versão nova."
  ]},
  {"versao": "0.43.0", "data": "10/12/2026 12:49", "necessaria": false, "novidades": [
    "O nome que aparece nas listas e na ata agora se escolhe tocando nas partes do nome. Por exemplo, em \"José Maria de Oliveira Costa\", toque em José e Maria para aparecer \"José Maria\". Partes vizinhas levam o \"de\" ou \"das\" junto, como em \"Maria das Graças\".",
    "Funciona em Importar pessoas, Nova pessoa e Editar. O app já vem com uma sugestão marcada: quem concorda não precisa tocar em nada.",
    "Para um apelido que não está no nome, como \"Zé\", toque em \"Escrever outro nome\".",
    "Na ata, quando o nome escolhido é do meio do nome, como \"Cristina\" para \"Maria Cristina Prado\", o sobrenome não aparece mais. \"Cristina Prado\" vira \"Cristina\"."
  ]},
  {"versao": "0.42.0", "data": "09/12/2026 21:08", "necessaria": false, "novidades": [
    "Nova tela \"Backups\", no menu logo depois de Visitas, só para o presidente da conferência e o suporte. Ela mostra quando foi feito o último backup da conferência, quantos estão guardados e de quando é o mais antigo.",
    "A tela diz se houve mudanças depois do último backup (elas entram no próximo, de madrugada) e por que cada backup fica guardado: um dos mais recentes, o da semana ou o do mês.",
    "Se o backup automático estiver desligado ou der erro, a tela avisa para falar com o suporte."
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
  './js/telas/backups.js',
  './js/telas/comercios_treino.js',
  './js/core/preferencias.js',
  './js/core/sync.js',
  './js/core/pessoa_treino.js',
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
  './js/componentes/instalar.js',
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
  './js/core/progresso.js',
  './js/componentes/tutorial.js',
  './js/componentes/tutoriais.js',
  './js/componentes/bloco_mudanca.js',
  './js/telas/como_funciona.js',
  './js/telas/como_fazer.js',
  './js/telas/sugestoes.js',
  './js/telas/sobre.js',
  './js/telas/cuidados.js',
  './js/telas/consolidacao.js',
  './siglas/cuidados.json',
  './js/componentes/endereco_busca.js',
  './js/componentes/campo_data.js',
  './js/componentes/escolher_exibicao.js',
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
