/**
 * @fileoverview Textos dos tutoriais de cada tela (pedido de 20/11/2026; o mecanismo está em tutorial.js).
 *
 * Cada tela tem uma lista de passos: {alvo, titulo, texto} ou {secao, titulo, texto}.
 * - alvo: seletor CSS (o primeiro visível); perto: destaca o grupo em volta dele (ex.: 'fieldset').
 * - secao: o cartão cujo título (.detalhe-titulo) começa com este texto ("Moradores", "Endereço"); em: 'section' ou
 *   'fieldset', quando a visualização e a edição têm cartões com o mesmo título.
 * O passo cujo elemento não está na tela (sem permissão, lista vazia, outro modo da tela) é pulado: por isso uma
 * tela pode ter passos da visualização e da edição juntos.
 * - resto (14/12/2026): os passos que só aparecem com "Ver o resto da tela". Em passos, ficam de 4 a 6, o essencial.
 * Escrever como se fala com quem usa pouco o celular: frases curtas, o que o botão faz e quando usar.
 */

/** Passos da barra de baixo e do alto do app (entram no tutorial da tela Pessoas, a primeira). */
const CASCA = [
  {alvo: '#statusHeaderBtn', titulo: 'Sua conferência',
    texto: 'Aqui aparece a conferência em que você entrou e o seu nome. Toque para trocar de conferência ou para ' +
      'entrar de novo.'},
  {alvo: '#btnFooterMenu', titulo: 'Menu',
    texto: 'Abre as outras telas do app: Famílias, Visitas, Sugestões e as demais.'},
  {alvo: '#btnFooterNuvem', titulo: 'Nuvem',
    texto: 'Mostra se o que você gravou já chegou à planilha da conferência. Nuvem verde: tudo enviado. Com número: ' +
      'mudanças guardadas no celular, esperando para enviar. Vermelha: algo precisa de você. Toque para conferir.'},
  {alvo: '#btnAudioHub', titulo: 'Falar e Ouvir',
    texto: 'No Falar, toque num campo de texto e depois aqui para ditar, sem digitar. No Ouvir, toque para o app ler ' +
      'a tela em voz alta. Segure o botão para trocar entre Falar e Ouvir.'},
  {alvo: '#btnFooterSair', titulo: 'Sair',
    texto: 'Sai da conferência neste celular, para proteger os dados das famílias. Para voltar, entre de novo com o ' +
      'e-mail e a senha.'},
];

const VOLTAR = {alvo: '.barra-tela-voltar', titulo: 'Voltar',
  texto: 'Volta para a tela anterior. O botão Voltar do celular faz o mesmo.'};

const AJUDA = {alvo: '[data-barra="ajuda"]', titulo: 'Ajuda em toda tela',
  texto: 'Em cada tela, toque em Ajuda para ver de novo o que cada parte faz.'};

const ICONES_DO_CARTAO = (oQue) => ({alvo: '.botao-item', titulo: 'Os ícones do cartão',
  texto: 'O primeiro mostra se os dados ' + oQue + ' estão guardados no celular para usar sem internet. A nuvem ' +
    'mostra se a última mudança já chegou à planilha: com ✓, chegou; com seta, está esperando a internet. Toque ' +
    'nos ícones para guardar ou enviar só este.'});

const SEM_INTERNET = (onde) => ({alvo: onde, titulo: 'Sem internet',
  texto: 'Os dados guardados no celular ficam trancados. Digite a sua senha do app para abri-los.'});

/** @type {!Object<string, {titulo: string, passos: !Array<!Object>, resto: (!Array<!Object>|undefined)}>} */
export const TUTORIAIS = {
  pessoas: {
    titulo: 'Pessoas',
    passos: [
      {alvo: '.barra-tela-titulo', titulo: 'A tela Pessoas',
        texto: 'Aqui estão os membros da conferência e o responsável de cada família atendida. Os outros moradores ' +
          'ficam na tela Famílias. Use as setas para ver cada parte da tela.'},
      {alvo: '[data-barra="opcoes"]', titulo: 'Opções',
        texto: 'Toque para buscar alguém pelo nome, mostrar só um grupo (por exemplo, só os vicentinos), cadastrar ' +
          'uma pessoa nova ou atualizar a lista. O presidente e o vice também veem as pessoas desativadas.'},
      {alvo: '#listaPessoas .cartao-pessoa', titulo: 'Cada pessoa',
        texto: 'O cartão mostra o nome, o papel e o cargo. Toque no cartão para ver os dados da pessoa e mudar o que ' +
          'for preciso.'},
      {alvo: '#listaPessoas .selo-voce', titulo: 'Você',
        texto: 'O selo "Você" marca o seu próprio cadastro. Toque nele para conferir os seus dados.'},
      {alvo: '#listaPessoas .sinal-acesso', titulo: 'Quem usa o app',
        texto: 'Só a diretoria vê. Verde: usou o app nos últimos 15 minutos. Amarelo: já entrou, com o dia do último ' +
          'acesso. Vermelho: ainda não entrou; talvez precise de ajuda no primeiro acesso. Em Opções dá para mostrar ' +
          'só um dos grupos.'},
      {alvo: '.btn-reativar', titulo: 'Reativar',
        texto: 'Só o presidente e o vice veem. A pessoa volta para a lista, com o mesmo papel. O cargo não volta.'},
      {...ICONES_DO_CARTAO('da pessoa'), alvo: '#listaPessoas .botao-item'},
      ...CASCA,
      AJUDA,
    ],
  },

  pessoa_detalhe: {
    titulo: 'Pessoas (detalhes)',
    passos: [
      VOLTAR,
      {alvo: '.barra-tela-compartilhar', titulo: 'Compartilhar',
        texto: 'Manda o link desta pessoa por WhatsApp ou e-mail para outro vicentino da conferência. A mensagem não ' +
          'leva nenhum dado: quem abre o link precisa ter entrado no app.'},
      {alvo: '.detalhe-papeis', titulo: 'Papel e cargo',
        texto: 'O papel da pessoa na conferência (vicentino, assistido…) e o cargo, se tiver.'},
      {alvo: '.btn-ver-familia', titulo: 'Ver família',
        texto: 'De quem é assistido ou socorrido: abre a família, com as visitas e o Registrar visita.'},
      SEM_INTERNET('#formDesbloquear'),
      {secao: 'Dados pessoais', em: 'section', titulo: 'Dados pessoais',
        texto: 'Nome completo, celular e e-mail. Toque no celular para ligar e no e-mail para escrever.'},
      {alvo: '.email-situacao', titulo: 'Confirmação do e-mail',
        texto: 'Mostra se a pessoa já confirmou que o e-mail é dela. Confirmado, aparece E-mail confirmado. Senão, ' +
          'aparece não confirmado ou aguardando.'},
      {alvo: '[data-enviar-confirmacao]', titulo: 'Enviar e-mail de confirmação',
        texto: 'Manda para a pessoa um e-mail com um link. Ela toca no link e depois em Confirmar. O link vale por 7 ' +
          'dias; depois, toque em Enviar de novo. Precisa de internet.'},
      {secao: 'Endereço', em: 'section', titulo: 'Endereço',
        texto: 'Onde a pessoa mora. O botão do mapa abre o caminho até lá.'},
      {alvo: '.cartao-lgpd', titulo: 'Dados protegidos',
        texto: 'O cadeado aparece quando o seu papel não abre estes dados. Eles ficam guardados com segurança, como ' +
          'pede a Lei Geral de Proteção de Dados.'},
      {alvo: '[data-acao-detalhe="editar"]', titulo: 'Editar',
        texto: 'Para mudar o nome, o celular, o e-mail ou o endereço.'},
      {alvo: '[data-acao-detalhe="promover"]', titulo: 'Passar para assistido',
        texto: 'Quem recebeu ajuda pontual (socorrido) passa a ser acompanhado pela conferência, com uma família.'},
      {alvo: '[data-acao-detalhe="papel"]', titulo: 'Mudar papel',
        texto: 'Por exemplo, um aspirante que se tornou vicentino.'},
      {alvo: '[data-acao-detalhe="desativar"]', titulo: 'Desativar',
        texto: 'Tira a pessoa da lista, quando ela deixa a conferência. Nada é apagado: o histórico fica na planilha.'},
      // Editando
      {alvo: '#ed_nome', titulo: 'Nome completo', texto: 'O nome como está no documento.'},
      {alvo: '.escolha-exibicao, #ed_nome_exibicao', titulo: 'Nome nas listas e na ata',
        texto: 'Toque nas partes do nome para escolher como a pessoa aparece, por exemplo José Maria. Para um apelido, ' +
          'toque em Escrever outro nome.'},
      {alvo: '#ed_celular', titulo: 'Celular', texto: 'Com o DDD. Pode digitar só os números: o app arruma.'},
      {alvo: '#ed_email', titulo: 'E-mail',
        texto: 'É com ele que a pessoa entra no app. Se mudar, escreva de novo no campo que aparece embaixo, para ' +
          'conferir.'},
      {alvo: '#end_cep', titulo: 'CEP',
        texto: 'Digite o CEP e o app preenche a rua, o bairro e a cidade. Depois, só o número e o complemento.'},
      {alvo: '#btnSalvarPessoa', titulo: 'Salvar',
        texto: 'Grava no celular na hora e envia para a planilha assim que houver internet. A Nuvem, embaixo, mostra ' +
          'quando chegou.'},
      // Mudando o papel ou desativando
      {alvo: '#formPapelPessoa', titulo: 'Novo papel', texto: 'Escolha o papel novo e toque em Mudar papel.'},
      {alvo: '#iptMotivo', titulo: 'Motivo',
        texto: 'Conte por que a pessoa está saindo (mudou de cidade, por exemplo). Fica registrado na planilha.'},
      AJUDA,
    ],
  },

  pessoa_nova: {
    titulo: 'Pessoas (cadastro)',
    passos: [
      VOLTAR,
      {secao: 'Papel', titulo: 'Papel',
        texto: 'O que a pessoa é na conferência. Vicentino, aspirante, visitante e benfeitor entram no app; ' +
          'assistido e socorrido são atendidos pela conferência.'},
      {alvo: '#novo_nome', titulo: 'Nome completo', texto: 'O nome como está no documento.'},
      {alvo: '.escolha-exibicao', titulo: 'Nome nas listas e na ata',
        texto: 'O app sugere a partir do nome completo. Toque nas partes do nome para trocar, por exemplo José Maria. ' +
          'Para um apelido, toque em Escrever outro nome.'},
      {alvo: '#novo_celular', titulo: 'Celular', texto: 'Com o DDD. Pode digitar só os números.'},
      {alvo: '#novo_email', titulo: 'E-mail',
        texto: 'Para quem entra no app: a pessoa recebe neste e-mail o código do primeiro acesso.'},
      {alvo: '#novo_email_confirma', titulo: 'Confirme o e-mail',
        texto: 'Escreva o mesmo e-mail de novo. Assim um erro de digitação não impede a pessoa de entrar.'},
      {alvo: '#novo_cep', titulo: 'CEP',
        texto: 'Digite o CEP e o app preenche a rua, o bairro e a cidade.'},
      {alvo: '#novo_numero', titulo: 'Número', texto: 'O número da casa. Sem número? Escreva "s/n".'},
      {alvo: '#novo_ponto_referencia', titulo: 'Ponto de referência',
        texto: 'Algo perto da casa (uma padaria, uma igreja). Ajuda a dupla a achar o endereço.'},
      {alvo: '#btnCadastrarPessoa', titulo: 'Cadastrar',
        texto: 'Grava no celular na hora e envia para a planilha assim que houver internet.'},
      AJUDA,
    ],
  },

  familias: {
    titulo: 'Famílias',
    passos: [
      {alvo: '.barra-tela-titulo', titulo: 'A tela Famílias',
        texto: 'Todas as famílias que a conferência acompanha.'},
      {alvo: '[data-barra="opcoes"]', titulo: 'Opções',
        texto: 'Buscar uma família pelo nome, mostrar só as assistidas, as em sindicância, as promovidas ou as ' +
          'encerradas, escolher um bairro ou atualizar a lista.'},
      {alvo: '#listaFamilias .cartao-familia', titulo: 'Cada família',
        texto: 'O cartão mostra o nome, a situação, o bairro e quantos moram na casa. Toque para ver os detalhes.'},
      {alvo: '#listaFamilias .familia-moradores', titulo: 'Quem mora na casa',
        texto: 'O responsável vem primeiro. Depois, os outros moradores e o vínculo de cada um. A busca também acha ' +
          'a família pelo nome de um morador.'},
      {alvo: '#listaFamilias .familia-visita', titulo: 'Última visita',
        texto: 'Quando foi a última visita. Verde: até 7 dias. Amarelo: mais de 7 dias. Vermelho: mais de 14 dias.'},
      {...ICONES_DO_CARTAO('da família'), alvo: '#listaFamilias .botao-item'},
      AJUDA,
    ],
  },

  familia_detalhe: {
    titulo: 'Famílias (detalhes)',
    passos: [
      VOLTAR,
      {alvo: '.barra-tela-compartilhar', titulo: 'Compartilhar',
        texto: 'Manda o link desta família para outro vicentino da conferência, por exemplo para combinar a visita. ' +
          'A mensagem não leva nenhum dado.'},
      {alvo: '.detalhe-papeis', titulo: 'Situação',
        texto: 'Em sindicância (a conferência está conhecendo a família), assistida, promovida ou encerrada, e desde ' +
          'quando.'},
      SEM_INTERNET('#formDesbloquearFamilia'),
      {secao: 'Endereço', em: 'section', titulo: 'Endereço',
        texto: 'Onde a família mora. O botão do mapa abre o caminho até lá.'},
      {secao: 'Moradores', titulo: 'Moradores',
        texto: 'Quem mora na casa e o vínculo de cada um (titular, filho…). Toque no nome para ver a pessoa.'},
      {alvo: '.btn-adicionar-morador', titulo: 'Adicionar morador',
        texto: 'Alguém novo passou a morar na casa: cadastre aqui.'},
      {alvo: '.btn-retirar', titulo: 'Retirar', texto: 'Quando alguém deixa de morar na casa.'},
      {alvo: '.btn-registrar-visita', titulo: 'Registrar visita',
        texto: 'Abre o registro da visita a esta família. Dá para começar antes de sair de casa.'},
      {alvo: '[data-acao-familia="ouvir-visita"]', titulo: 'Ouvir a última visita',
        texto: 'O app lê em voz alta o que foi combinado e o relato da última visita. Bom de ouvir antes de bater na ' +
          'porta.'},
      {alvo: '.visita-acrescentar', titulo: 'Acrescentar ao relato',
        texto: 'Lembrou de algo depois? Acrescente ao relato de uma visita que você fez.'},
      {alvo: '[data-acao-familia="editar"]', titulo: 'Editar', texto: 'Para mudar o nome ou o endereço da família.'},
      {alvo: '.btn-promover', titulo: 'Família promovida',
        texto: 'A família conquistou a autonomia e não precisa mais da ajuda da conferência.'},
      {alvo: '[data-acao-familia="situacao"]', titulo: 'Mudar a situação',
        texto: 'Por exemplo, de em sindicância para assistida.'},
      {alvo: '[data-acao-familia="encerrar"]', titulo: 'Encerrar',
        texto: 'Termina o acompanhamento (a família mudou de cidade, por exemplo). Nada é apagado.'},
      AJUDA,
    ],
  },

  visitas: {
    titulo: 'Visitas',
    passos: [
      {alvo: '.barra-tela-titulo', titulo: 'A tela Visitas',
        texto: 'As famílias organizadas pela visita: as que estão em andamento, as visitadas nos últimos 7 ' +
          'dias e as que precisam de visita.'},
      {alvo: '[data-barra="opcoes"]', titulo: 'Opções',
        texto: 'Toque para buscar uma família pelo nome, mostrar só um grupo ou um bairro, ou atualizar a lista.'},
      {secao: 'Visitas em andamento', titulo: 'Em andamento',
        texto: 'Visitas que você começou a registrar e ainda não salvou. Toque em Continuar a visita.'},
      {secao: 'Visitadas nos últimos 7 dias', titulo: 'Já visitadas', texto: 'As famílias visitadas nesta semana.'},
      {secao: 'Precisam de visita', titulo: 'Precisam de visita',
        texto: 'Famílias sem visita há mais de 7 dias (amarelo) ou mais de 14 dias (vermelho), ou ainda sem nenhuma.'},
      {alvo: '.visitas-registrar', titulo: 'Registrar visita', texto: 'Abre o registro da visita a esta família.'},
      {alvo: '.botao-regra-curto', titulo: 'Regra', texto: 'Mostra o que a Regra da SSVP diz sobre as visitas.'},
      AJUDA,
    ],
  },

  visita: {
    titulo: 'Registrar visita',
    passos: [
      {alvo: '.btn-toque', titulo: 'Os 4 toques',
        texto: 'Toque ao sair de casa, ao chegar na família, ao sair dela e ao voltar. O app anota as horas.'},
      {alvo: '.faixa-ouvir-card', titulo: 'Ouvir',
        texto: 'O app lê a oração e o que aconteceu na última visita. Ouça antes de bater na porta.'},
      {secao: 'Dupla', titulo: 'Dupla', texto: 'Marque quem foi com você.'},
      {alvo: '#vis_relato', titulo: 'Relato',
        texto: 'Conte como foi a visita. Para falar em vez de digitar, toque no campo e depois em Falar.'},
      {alvo: '#vis_combinados', titulo: 'O que combinamos',
        texto: 'Escreva o que ficou combinado. A próxima visita começa por aqui.'},
      {alvo: '[data-visita="salvar"]', titulo: 'Salvar a visita',
        texto: 'Toque aqui no fim. Sem internet, a visita fica no celular e é enviada depois.'},
    ],
    resto: [
      {secao: 'Antes de bater na porta', titulo: 'Antes de bater na porta',
        texto: 'A oração antes da visita e, se houver, o que aconteceu na última visita.'},
      {alvo: '[data-meio]', perto: '.visita-chips', titulo: 'Vou de',
        texto: 'Como você vai até a família: a pé, de ônibus, de carro…'},
      {alvo: '[data-visita="passada"]', titulo: 'Visita que já aconteceu',
        texto: 'Esqueceu de registrar na hora? Toque aqui para escrever a data e o horário de uma visita já feita.'},
      {alvo: '#vis_data', titulo: 'Data da visita', texto: 'O dia em que a visita aconteceu.'},
      {alvo: '[data-visita="auxilio"]', titulo: 'Auxílios entregues',
        texto: 'Cesta básica, remédio, roupa… Escolha o tipo e a quantidade.'},
      {secao: 'Fé', titulo: 'Fé', texto: 'Se rezaram juntos e se falaram de fé.'},
      {secao: 'Como a família está', titulo: 'Como a família está',
        texto: 'Opcional. Escolha o rosto que mostra como a família está em cada parte da vida. Ajuda a ver, com o ' +
          'tempo, se a vida da família melhora.'},
      {alvo: '[data-visita="descartar"]', titulo: 'Descartar', texto: 'Apaga este registro, se começou por engano.'},
      VOLTAR,
      AJUDA,
    ],
  },

  sugestoes: {
    titulo: 'Sugestões e opiniões',
    passos: [
      {alvo: '.tela-sugestoes .tela-texto', titulo: 'Sugestões e opiniões',
        texto: 'O app está em teste. O que você contar aqui vai para o Conselho Central, que lê todas as mensagens.'},
      {alvo: 'input[name="tipoSugestao"]', perto: 'fieldset', titulo: 'É uma…',
        texto: 'Escolha se é uma sugestão, uma opinião ou algo que não funcionou.'},
      {alvo: '#textoSugestao', titulo: 'O que você quer contar',
        texto: 'Escreva ou dite com o Falar. Não escreva nomes nem dados das famílias.'},
      {alvo: '#btnEnviarSugestao', titulo: 'Enviar', texto: 'Precisa de internet. Sem ela, o texto fica na tela.'},
      AJUDA,
    ],
  },
};

/** Telas da diretoria e do suporte (10/12/2026, passo (a) de dev_local/ajuda_no_app.md). */
Object.assign(TUTORIAIS, {
  consolidacao: {
    titulo: 'Consolidação',
    passos: [
      {alvo: '.consolidacao-raizes', titulo: 'De quem são os números',
        texto: 'Se você tem cargo em mais de um lugar, escolha aqui: a conferência, o Conselho Particular ou o Central.'},
      {alvo: '.consolidacao-caminho', titulo: 'Onde você está',
        texto: 'Mostra a unidade aberta. Toque num nome do caminho para voltar a ela.'},
      {alvo: '[data-dobra="alertas"], .consolidacao-alertas', titulo: 'Precisa de atenção',
        texto: 'O que merece um olhar agora, como famílias sem visita há muito tempo. Se nada precisa, aparece um ✅.'},
      {alvo: '[data-dobra="numeros"], .consolidacao-indicadores', titulo: 'Números do mês',
        texto: 'Famílias, vicentinos e visitas do mês. Cada número tem uma frase que explica o que ele quer dizer.'},
      {alvo: '.consolidacao-unidades', titulo: 'Unidades',
        texto: 'As conferências, ou os conselhos, em ordem alfabética. Toque numa para ver os números dela. Comparar ' +
          'serve para ajudar, não para competir.'},
      {alvo: '.consolidacao-nota', titulo: 'Quando foi calculado',
        texto: 'Os números são recalculados toda noite. Só números: nomes e relatos ficam na conferência.'},
      AJUDA,
    ],
  },
  backups: {
    titulo: 'Backups',
    passos: [
      {alvo: '.tela-backups .md-card', titulo: 'Os dados estão guardados?',
        texto: 'Quando foi o último backup da conferência e quantos estão guardados. Se algo precisar de você, o aviso ' +
          'aparece aqui.'},
      {secao: 'Backups guardados', titulo: 'Backups guardados',
        texto: 'Cada backup, com a data e a hora, e por que ele fica guardado: um dos mais recentes, o da semana ou o do ' +
          'mês.'},
      {secao: 'Como funciona', titulo: 'Como funciona',
        texto: 'De madrugada, o Conselho Central copia a planilha da conferência, se algo mudou. Para trazer de volta ' +
          'algum dado, fale com o suporte do seu Conselho Particular.'},
      AJUDA,
    ],
  },
  dados_conferencia: {
    titulo: 'Dados da conferência',
    passos: [
      {alvo: '#dc_nome_conferencia', titulo: 'Nome da conferência',
        texto: 'Quem muda o nome é o suporte do Conselho Particular. Para o presidente, ele aparece só para ler.'},
      {alvo: '#dc_dia_reuniao', titulo: 'Dia da reunião', texto: 'Toque e escolha o dia da semana das reuniões.'},
      {alvo: '#dc_horario_reuniao', titulo: 'Horário', texto: 'A hora em que a reunião começa.'},
      {alvo: '#dc_local_reuniao', titulo: 'Local', texto: 'Onde a conferência se reúne, como o salão paroquial.'},
      {alvo: '#dc_endereco_reuniao', titulo: 'Endereço', texto: 'Rua e número, e o bairro.'},
      {alvo: '#dcMapa', titulo: 'Abrir no Google Maps', texto: 'Confira no mapa se o endereço está certo.'},
      {alvo: '#dcBuscarPosicao', titulo: 'Buscar a posição',
        texto: 'Acha o ponto no mapa pelo endereço escrito. Confira e toque em Salvar.'},
      {alvo: '#dc_posicao', titulo: 'Posição no mapa',
        texto: 'Os dois números do ponto da reunião. É de perto dele que saem os comércios de treino.'},
      {secao: 'Decididos pelo conselho', titulo: 'Decididos pelo conselho',
        texto: 'A sigla, o Conselho Particular e a situação não mudam aqui: quem decide é o conselho.'},
      {alvo: '#btnSalvarDadosConferencia', titulo: 'Salvar',
        texto: 'Precisa de internet. Depois de salvar, o botão vira Voltar.'},
      AJUDA,
    ],
  },
  comercios_treino: {
    titulo: 'Comércios de treino',
    passos: [
      {alvo: '.tela-comercios-treino .tela-texto', titulo: 'Comércios perto da reunião',
        texto: 'Mercados, padarias e farmácias perto do local da reunião, os mais perto primeiro. Eles viram famílias ' +
          'de treino, para os vicentinos praticarem as visitas.'},
      {alvo: '#contadorTreino', titulo: 'Quantos já foram confirmados',
        texto: 'Cada conferência tem até 6 comércios de treino.'},
      {alvo: '.botao-mapa', titulo: 'Ver no Google Maps',
        texto: 'Abra antes de confirmar, para ver se o comércio existe mesmo.'},
      {alvo: '[data-confirmar]', titulo: 'Confirmar',
        texto: 'O comércio vira uma família assistida de treino, com Gerente e 2 Atendentes.'},
      AJUDA,
    ],
  },
});

/** Tutoriais das telas restantes: o botão Ajuda fica em todas (22/11/2026). */
Object.assign(TUTORIAIS, {
  login: {
    titulo: 'Entrar',
    passos: [
      // 15/12/2026: os 4 campos da conferência num passo só; o essencial primeiro, o resto em "Ver o resto da tela"
      {alvo: '#selCm', titulo: 'Sua conferência',
        texto: 'Escolha de cima para baixo: o Metropolitano, o Central, o Particular e a sua conferência. Cada campo ' +
          'fica verde quando está escolhido.'},
      {alvo: '#iptEmail', titulo: 'Seu e-mail', texto: 'Escreva o e-mail cadastrado na conferência.'},
      {alvo: '#iptSenha', titulo: 'Sua senha',
        texto: 'Escreva a sua senha. Toque no olho para ver o que digitou. Se o celular oferecer para salvar a senha, ' +
          'toque em Não ou Nunca. Assim, se ele for perdido ou roubado, ninguém consegue entrar no app.'},
      {alvo: '#btnEntrar', titulo: 'Entrar', texto: 'Com tudo preenchido, toque aqui.'},
      {alvo: '#btnPrimeiroAcesso', titulo: 'Primeiro acesso ou esqueci a senha',
        texto: 'Escreva o e-mail e toque aqui. Você recebe um código por e-mail para criar a senha. Pode levar alguns ' +
          'minutos; olhe também o spam.'},
      {alvo: '#cardInstalar', titulo: 'Instalar',
        texto: 'Toque para pôr o ícone do app na tela do aparelho. Se o app já foi aberto pelo ícone, isto não aparece.'},
    ],
    resto: [
      {alvo: '#btnPerdiCelular', titulo: 'Perdi o celular', texto: 'Mostra como tirar a sua conta do aparelho perdido.'},
      {alvo: '#btnOQueE', titulo: 'O que é este app?', texto: 'Explica para que serve o app e onde ficam os dados.'},
      {alvo: '#btnSairTodos', titulo: 'Sair de todos os aparelhos',
        texto: 'Se perdeu um celular, tira a sua conta de todos os aparelhos.'},
      {alvo: '#btnFecharPainel', titulo: 'Continuar', texto: 'Volta para a tela em que você estava.'},
      {alvo: '#btnSair', titulo: 'Sair desta conferência', texto: 'Sai da conferência neste celular.'},
    ],
  },
  sobre: {
    titulo: 'O que é este app',
    passos: [
      {alvo: '.sobre-intro', titulo: 'Para que serve', texto: 'Um resumo do app, que ajuda nas visitas às famílias.'},
      {alvo: '.sobre-aviso', titulo: 'Importante',
        texto: 'Este é um ambiente de teste, com dados fictícios. Não cadastre pessoas nem famílias reais.'},
      {alvo: '.sobre-entrar', titulo: 'Entrar', texto: 'Toque aqui para ir à tela de entrada.'},
      {alvo: '.sobre-ouvir', titulo: 'Ouvir', texto: 'O app lê esta página em voz alta.'},
      {alvo: '.sobre-perguntas', titulo: 'Perguntas', texto: 'Toque numa pergunta para abrir a resposta.'},
      AJUDA,
    ],
  },
  cuidados: {
    titulo: 'Cuidados',
    passos: [
      {alvo: '.cuidados-aviso', titulo: 'Em revisão', texto: 'As fichas ainda estão sendo revisadas por profissionais.'},
      {alvo: '.cuidados-lista', titulo: 'Os cinco cuidados',
        texto: 'Toque num cuidado para ver as fichas. Em cada ficha, você pode ler ou tocar em Ouvir.'},
      {alvo: '.cuidados-encaminhar', titulo: 'Onde encaminhar',
        texto: 'Para quem ligar ou aonde levar a pessoa quando a situação não é com o vicentino.'},
      {alvo: '.cuidados-principios', titulo: 'Como conversar', texto: 'O jeito de falar com a família, sem cobrar nem culpar.'},
      AJUDA,
    ],
  },
  como_funciona: {
    titulo: 'Como o app guarda e envia',
    passos: [
      {alvo: '.cf-intro', titulo: 'Esta página', texto: 'Explica o caminho do que você grava e o que quer dizer cada ícone.'},
      {alvo: '.cf-ouvir', titulo: 'Ouvir', texto: 'O app lê esta página em voz alta.'},
      {alvo: '.cf-passo', titulo: 'Passo a passo', texto: 'Role a tela para ler os passos, um de cada vez.'},
      {alvo: 'input[name="cfEnvio"]', perto: 'fieldset', titulo: 'Como enviar',
        texto: 'Escolha se as mudanças vão na hora ou só quando você mandar. O relato de visita vai sempre na hora.'},
      {alvo: '.cf-entendi', titulo: 'Entendi', texto: 'Volta para a tela de pessoas.'},
      AJUDA,
    ],
  },
  importar: {
    titulo: 'Importar pessoas',
    passos: [
      {alvo: '#impEscolher', titulo: 'Escolher contatos',
        texto: 'Abre a agenda do celular. Marque só quem é da conferência: o app não vê os outros contatos.'},
      {alvo: '#impArquivo', titulo: 'Arquivo de contatos',
        texto: 'Para o iPhone, ou se a agenda não abrir: exporte os contatos em um arquivo .vcf e abra aqui.'},
      {alvo: '#impLista', titulo: 'Quem importar',
        texto: 'Marque quem entra e escolha o papel de cada um. Quem já está na conferência aparece desmarcado.'},
      {alvo: '.escolha-exibicao', titulo: 'Nome nas listas e na ata',
        texto: 'Toque nas partes do nome para escolher como a pessoa aparece, por exemplo José Maria. Para um apelido, ' +
          'toque em Escrever outro nome.'},
      {alvo: '#impImportar', titulo: 'Importar', texto: 'Cadastra os marcados. Vai para a planilha assim que houver internet.'},
      AJUDA,
    ],
  },
  visita_completar: {
    titulo: 'Completar a visita',
    passos: [
      VOLTAR,
      {alvo: '#vis_acrescimo', titulo: 'O que faltou contar',
        texto: 'Escreva ou dite o que ficou de fora. O relato anterior não é apagado.'},
      {alvo: '#vis_combinados', titulo: 'O que combinamos', texto: 'O que ficou combinado para a próxima visita.'},
      {alvo: '[data-completar="auxilio"]', titulo: 'Auxílio esquecido', texto: 'Inclua um auxílio entregue nessa visita.'},
      {alvo: '[data-completar="salvar"]', titulo: 'Salvar', texto: 'Grava no celular e envia quando houver internet.'},
      AJUDA,
    ],
  },
});

/** Quem foi cadastrado no treino, com qualquer nome (13/12/2026, js/core/pessoa_treino.js). */
const CARTAO_DE_TREINO = {alvo: '#listaPessoas .cartao-pessoa', deTreino: true, tipo: 'tocar',
  titulo: 'A pessoa de treino', pede: 'Toque no cartão destacado: é a pessoa que você cadastrou no treino.',
  erro: 'Toque no cartão destacado. No treino, só vale a pessoa que você cadastrou no treino.',
  semAlvo: 'Não achei a pessoa de treino na lista. Faça antes "Cadastrar", em Como fazer… no Menu.'};

/**
 * Treinos: a pessoa faz cada passo de verdade (22/11/2026). O treino grava: a conferência de teste volta ao estado inicial
 * pelo presidente. Treino: {titulo, inicio?, passos}; inicio: a tela em que o treino começa (o app vai até ela).
 * Passo: {alvo, tipo: 'tocar'|'escrever'|'escolher'|'fim', titulo, pede, erro, pularEm?, pularSeExiste?, pularSeMarcado?,
 * textoDoBotao?, comTexto?, confere?, opcional?, semAlvo?, exemplo?, espera?}.
 * - comTexto: só o elemento com este texto. deTreino: só o cartão de quem foi cadastrado no treino.
 * - escolher: os toques dentro do alvo são livres, e a pessoa segue em Continuar, se o campo não estiver vazio.
 * - confere: o que foi escrito precisa passar (função do valor); se não, "Tente de novo" com o erro.
 * - pularSeMarcado: o elemento já está marcado (aria-pressed): o passo já foi feito.
 * - voltaCom: o botão que desfaz o toque deste passo (Cancelar), para o Passo anterior voltar a ele.
 * - espera: depois do toque, espera a tela chegar em espera.em (hash); se a mensagem espera.msg aparecer, errou.
 * - minimo: no escrever, quantas letras bastam (sem ele, 5). Os textos podem ter {fica} e {sai} (pessoa_treino.js).
 * - podeFicarEmBranco: no escrever, o campo é opcional: em branco, Continuar segue (20/12/2026).
 * - sugereComercio: o passo do CEP sugere o de um comércio de treino da conferência (tutorial.js).
 */
/**
 * Nome e sobrenome: duas palavras ou mais, sem contar "da", "dos", "e"… (o vicentino escolhe o nome; 13/12/2026).
 * @param {string} nome
 * @return {boolean}
 */
export const temSobrenome = (nome) => String(nome).split(/\s+/)
    .filter((p) => !/^(d[aeo]s?|e)$/i.test(p) && (p.match(/\p{L}/gu) || []).length >= 2).length >= 2;

/**
 * Celular e endereço nos treinos de cadastro (20/12/2026): todos aceitam o botão Falar, que escreve no campo do passo.
 * O endereço é o de um comércio do bairro, nunca o de uma família de verdade (decisões 18 e 19).
 */
const PASSO_DO_CELULAR = {alvo: '#novo_celular', tipo: 'escrever', titulo: 'O celular',
  pede: 'O celular é opcional. Escreva um celular inventado, com DDD, ou toque em Falar, embaixo, e diga os ' +
    'números. Ex.: (11) 98765-4321. Se não tiver, deixe em branco. Depois, toque em Continuar.',
  podeFicarEmBranco: true,
  erro: 'Toque no campo Celular e escreva 10 ou 11 números, com o DDD. Ex.: 11987654321.',
  confere: (v) => /^\d{10,11}$/.test(v.replace(/\D/g, '')), exemplo: '(11) 98765-4321'};

const PASSOS_DO_ENDERECO = [
  {alvo: '#novo_cep', tipo: 'escrever', titulo: 'O CEP', sugereComercio: true,
    pede: 'Escreva o CEP de um comércio do bairro, como uma padaria ou um mercado, ou toque em Falar e diga os ' +
      'números. Nunca use o endereço de uma família de verdade. O app preenche a rua sozinho. Depois, toque em ' +
      'Continuar.',
    erro: 'O CEP tem 8 números, como 01310-100. Use o de um comércio do bairro.',
    confere: (v) => v.replace(/\D/g, '').length === 8},
  // Rua, número e bairro são obrigatórios no endereço da família (20/12/2026): o CEP preenche a rua e o bairro,
  // e estes passos conferem (sem internet, a pessoa escreve).
  {alvo: '#novo_logradouro', tipo: 'escrever', titulo: 'A rua',
    pede: 'Confira a rua: o app preencheu pelo CEP. Se estiver vazia, escreva ou toque em Falar e diga. Depois, ' +
      'toque em Continuar.',
    erro: 'Toque no campo da rua e escreva o nome dela. Ex.: Rua das Flores.', exemplo: 'Rua das Flores', minimo: 3},
  {alvo: '#novo_numero', tipo: 'escrever', titulo: 'O número',
    pede: 'Escreva o número do comércio, ou toque em Falar e diga o número. Depois, toque em Continuar.',
    erro: 'Toque no campo Número e escreva o número do comércio.', exemplo: '100', minimo: 1},
  {alvo: '#novo_ponto_referencia', tipo: 'escrever', titulo: 'Ponto de referência',
    pede: 'Escreva algo perto, como "em frente à igreja", ou toque em Falar e diga. Ajuda a dupla a achar o ' +
      'endereço. Se não tiver, deixe em branco. Depois, toque em Continuar.',
    podeFicarEmBranco: true,
    erro: 'Toque no campo Ponto de referência e escreva uma frase curta.', exemplo: 'Em frente à igreja'},
  {alvo: '#novo_bairro', tipo: 'escrever', titulo: 'O bairro',
    pede: 'Confira o bairro: o app preencheu pelo CEP. Se estiver vazio, escreva ou toque em Falar e diga. Depois, ' +
      'toque em Continuar.',
    erro: 'Toque no campo Bairro e escreva o nome do bairro.', exemplo: 'Centro', minimo: 2},
];

export const TREINOS = {
  pessoa_cadastrar: {
    titulo: 'Cadastrar uma pessoa',
    inicio: '#pessoas',
    passos: [
      {alvo: '.btn-nova-lista', tipo: 'tocar', titulo: 'Nova pessoa',
        pede: 'Esta pessoa é só para treinar. Ela vai para a planilha, e você pode editar e desativar. Ela fica até ' +
          '{fica} e é apagada na madrugada de {sai}. Para começar, toque em + Nova pessoa, no alto da lista.',
        erro: 'É o botão "+ Nova pessoa", logo abaixo do título da tela.',
        semAlvo: 'O seu papel não cadastra pessoas nesta conferência. Peça ao presidente.'},
      // Socorrido (20/12/2026, era Benfeitor): o app cria a família dela, e a limpeza de madrugada apaga as duas.
      {alvo: '.opcao-papel', comTexto: 'Socorrido', tipo: 'tocar', titulo: 'O papel',
        pede: 'Toque em Socorrido. Toda pessoa atendida começa como socorrida, e o app cria a família dela. Depois, ' +
          'só o presidente ou o vice podem mudar o papel para assistido.',
        erro: 'Em "Papel", toque na linha Socorrido.',
        semAlvo: 'O seu papel não cadastra socorridos nesta conferência. Peça ao presidente.'},
      {alvo: '#novo_nome', tipo: 'escrever', titulo: 'O nome completo',
        pede: 'Escreva o nome que quiser, com sobrenome, ou toque em Falar, embaixo, e diga o nome. Pode ser ' +
          'inventado, como Maria da Silva. O app acrescenta ' +
          '"(treino)" no fim, para todos saberem que é de treino. Depois, toque em Continuar.',
        erro: 'Só o primeiro nome não basta: escreva também o sobrenome. Ex.: Maria da Silva.',
        confere: temSobrenome, exemplo: 'Maria da Silva'},
      {alvo: '.escolha-exibicao, [data-campo="novo_nome_exibicao"]', tipo: 'escolher', campo: '#novo_nome_exibicao',
        titulo: 'O nome na lista',
        pede: 'Toque nas partes do nome que vão aparecer na lista. Se já está bom, toque em Continuar.',
        erro: 'Escolha pelo menos uma parte do nome. Depois, toque em Continuar.'},
      PASSO_DO_CELULAR,
      ...PASSOS_DO_ENDERECO,
      {alvo: '#btnCadastrarPessoa', tipo: 'tocar', espera: {em: /^#pessoas$/, msg: '#msgNovo.erro'}, titulo: 'Cadastrar',
        pede: 'Toque em Cadastrar, no fim da tela.',
        erro: 'Role até o fim da tela: é o botão azul "Cadastrar".'},
      {alvo: '#btnFooterNuvem', tipo: 'fim', titulo: 'Parabéns!',
        pede: 'Você cadastrou a pessoa de treino e a família dela. Pratique Editar e Desativar até {fica}, em Como ' +
          'fazer…'},
    ],
  },
  pessoa_editar: {
    titulo: 'Editar uma pessoa',
    inicio: '#pessoas',
    passos: [
      CARTAO_DE_TREINO,
      {alvo: '[data-acao-detalhe="editar"]', voltaCom: '[data-acao-detalhe="cancelar"]', tipo: 'tocar', titulo: 'Editar', pede: 'Toque em Editar.',
        erro: 'Role até o fim dos dados: é o botão azul "Editar".',
        semAlvo: 'O botão Editar não apareceu. Se a pessoa acabou de ser cadastrada, espere a Nuvem ficar verde e ' +
          'comece de novo.'},
      {alvo: '#ed_celular', tipo: 'escrever', titulo: 'O celular',
        pede: 'Escreva um celular com DDD, como (11) 98765-4321. Depois, toque em Continuar.',
        erro: 'Toque no campo Celular e escreva 10 ou 11 números, com o DDD. Ex.: 11987654321.',
        confere: (v) => /^\d{10,11}$/.test(v.replace(/\D/g, '')), exemplo: '(11) 98765-4321'},
      {alvo: '#btnSalvarPessoa', tipo: 'tocar', espera: {em: /^#pessoas$/, msg: '#msgEditar.erro'}, titulo: 'Salvar',
        pede: 'Toque em Salvar, no fim da tela.', erro: 'Role até o fim da tela: é o botão azul "Salvar".'},
      {alvo: '#btnFooterNuvem', tipo: 'fim', titulo: 'Parabéns!',
        pede: 'Você mudou o celular da pessoa de treino. Pratique também Desativar, em Como fazer…: a pessoa de treino ' +
          'fica 3 dias e depois é apagada.'},
    ],
  },
  pessoa_desativar: {
    titulo: 'Desativar uma pessoa',
    inicio: '#pessoas',
    passos: [
      CARTAO_DE_TREINO,
      {alvo: '[data-acao-detalhe="desativar"]', voltaCom: '[data-acao-detalhe="cancelar"]', tipo: 'tocar', titulo: 'Desativar', pede: 'Toque em Desativar.',
        erro: 'Role até o fim dos dados: é o botão vermelho "Desativar".',
        semAlvo: 'O botão Desativar não apareceu. Só a diretoria desativa; se a pessoa acabou de ser cadastrada, ' +
          'espere a Nuvem ficar verde e comece de novo.'},
      {alvo: '#iptMotivo', tipo: 'escrever', titulo: 'O motivo',
        pede: 'Escreva por que a pessoa está saindo, como "Era um treino do app". Depois, toque em Continuar.',
        erro: 'Toque no campo Motivo e escreva uma frase curta.', exemplo: 'Era um treino do app.'},
      {alvo: '#btnConfirmarDesativar', tipo: 'tocar', espera: {em: /^#pessoas$/, msg: '#msgDesativar.erro'},
        titulo: 'Confirmar', pede: 'Toque em Desativar, embaixo do motivo.',
        erro: 'É o botão vermelho "Desativar", logo abaixo do campo Motivo.'},
      {alvo: '#btnFooterNuvem', tipo: 'fim', titulo: 'Parabéns!',
        pede: 'A pessoa de treino saiu da lista e será apagada de madrugada, 3 dias depois do cadastro. Fora do ' +
          'treino, nada é apagado: o histórico fica na planilha.'},
    ],
  },
  // Família socorrida da Ajuda (15/12/2026, decisões 18 e 19): o endereço de um comércio do bairro; fica 3 dias.
  familia_cadastrar: {
    titulo: 'Cadastrar uma família',
    inicio: '#familias',
    passos: [
      {alvo: '.btn-nova-lista', tipo: 'tocar', titulo: 'Nova família',
        pede: 'Esta família é só para treinar. Ela fica até {fica} e é apagada na madrugada de {sai}. Use para ' +
          'praticar visitas. Para começar, toque em + Nova família.',
        erro: 'É o botão "+ Nova família", logo abaixo do título da tela.',
        semAlvo: 'O seu papel não cadastra famílias nesta conferência. Peça ao presidente.'},
      {alvo: '.opcao-papel', comTexto: 'Socorrido', tipo: 'tocar', opcional: true, titulo: 'Socorrido',
        pede: 'Toque em Socorrido. Toda família começa como socorrida.',
        erro: 'Em "Papel", toque na linha Socorrido.'},
      {alvo: '#novo_nome', tipo: 'escrever', titulo: 'O nome',
        pede: 'Escreva um nome inventado, com sobrenome, ou toque em Falar, embaixo, e diga o nome. Ex.: Maria da ' +
          'Silva. O app acrescenta "(treino)" no fim, ' +
          'para todos saberem que é de treino. Depois, toque em Continuar.',
        erro: 'Só o primeiro nome não basta: escreva também o sobrenome. Ex.: Maria da Silva.',
        confere: temSobrenome, exemplo: 'Maria da Silva'},
      {alvo: '.escolha-exibicao, [data-campo="novo_nome_exibicao"]', tipo: 'escolher', campo: '#novo_nome_exibicao',
        titulo: 'O nome na lista',
        pede: 'Toque nas partes do nome que vão aparecer na lista. Se já está bom, toque em Continuar.',
        erro: 'Escolha pelo menos uma parte do nome. Depois, toque em Continuar.'},
      ...PASSOS_DO_ENDERECO,
      {alvo: '#btnCadastrarPessoa', tipo: 'tocar', espera: {em: /^#familias$/, msg: '#msgNovo.erro'}, titulo: 'Cadastrar',
        pede: 'Toque em Cadastrar, no fim da tela.',
        erro: 'Role até o fim da tela: é o botão azul "Cadastrar".'},
      {alvo: '#btnFooterNuvem', tipo: 'fim', titulo: 'Parabéns!',
        pede: 'Você cadastrou a família de treino. Ela fica até {fica}. Para praticar uma visita, abra Como fazer…, em ' +
          'Visita: Registrar.'},
    ],
  },
  visita: {
    titulo: 'Registrar uma visita',
    passos: [
      {alvo: '#btnFooterMenu', tipo: 'tocar', pularEm: ['#visitas', '#visita'], titulo: 'Abra o Menu',
        pede: 'Toque em Menu, na barra de baixo.',
        erro: 'O Menu é o primeiro botão da barra de baixo, à esquerda, com três traços. Toque nele.'},
      {alvo: '#bottomSheet a[href="#visitas"]', tipo: 'tocar', pularEm: ['#visitas', '#visita'], titulo: 'Abra Visitas',
        pede: 'Toque em Visitas.', erro: 'Na lista de telas, procure "Visitas", com o desenho de uma pessoa andando.'},
      {alvo: '.visitas-registrar', tipo: 'tocar', pularEm: ['#visita'], titulo: 'Escolha uma família',
        pede: 'Toque em Registrar visita, embaixo da família.',
        erro: 'Cada família tem um botão "Registrar visita" logo abaixo do cartão. Toque no botão destacado.',
        semAlvo: 'Não encontrei uma família para visitar. Visitantes e benfeitores não registram visitas: entre com a ' +
          'conta de um vicentino.'},
      {alvo: '.btn-toque', tipo: 'tocar', textoDoBotao: 'Início', titulo: 'Saindo de casa',
        pede: 'Toque em Início, no alto da tela. O app anota a hora.',
        erro: 'É o botão azul grande, no alto da tela. Na visita de verdade, toque nele ao sair de casa.'},
      {alvo: '[data-meio]', perto: '.visita-chips', tipo: 'tocar', pularSeExiste: '[data-meio][aria-pressed="true"]', titulo: 'Como você vai',
        pede: 'Toque em como você vai até a família: a pé, de ônibus, de carro…',
        erro: 'Escolha uma das opções destacadas, abaixo de "Vou de".'},
      {alvo: '.btn-toque', tipo: 'tocar', textoDoBotao: 'Chegada', titulo: 'Chegando à família',
        pede: 'Toque em Chegada, ao chegar à casa da família.',
        erro: 'O mesmo botão azul grande, no alto da tela, mudou de nome. Toque nele ao chegar.'},
      {alvo: '.btn-toque', tipo: 'tocar', textoDoBotao: 'Saída', titulo: 'Saindo da família',
        pede: 'Toque em Saída, ao sair da casa da família.', erro: 'É o botão azul grande, no alto da tela.'},
      {alvo: '.btn-toque', tipo: 'tocar', textoDoBotao: 'Término', titulo: 'De volta',
        pede: 'Toque em Término, ao chegar de volta.', erro: 'É o mesmo botão azul grande, no alto da tela.'},
      // Na casa da família, o celular fica guardado: o registro é feito depois dos 4 toques (14/12/2026).
      {alvo: '[data-parceiro]', perto: '.visita-chips', tipo: 'tocar', opcional: true, pularSeExiste: '[data-parceiro][aria-pressed="true"]',
        titulo: 'Sua dupla', pede: 'Toque no nome de quem foi com você.',
        erro: 'Em "Dupla", toque no nome de um vicentino. A Regra pede a visita de preferência em dupla.'},
      {alvo: '#vis_relato', tipo: 'escrever', titulo: 'O relato',
        pede: 'Toque no campo e escreva como foi a visita, ou use o botão Falar. Depois, toque em Continuar.',
        erro: 'Toque dentro do campo destacado e escreva uma frase curta. Ex.: A família está bem.',
        exemplo: 'Visita de treino: a família está bem.'},
      {alvo: '[data-simnao="rezou"]', perto: '.visita-chips', tipo: 'tocar', pularSeExiste: '[data-simnao="rezou"][aria-pressed="true"]',
        titulo: 'Fé', pede: 'Vocês rezaram juntos? Toque em Sim ou Não.',
        erro: 'Em "Rezamos juntos?", toque em Sim ou em Não.'},
      {alvo: '[data-visita="salvar"]', tipo: 'tocar', espera: {em: /^#familias\//, msg: '#msgVisita.erro'}, titulo: 'Salvar',
        pede: 'Toque em Salvar a visita.', erro: 'Role até o fim da tela: é o botão azul "Salvar a visita".'},
      {alvo: '#btnFooterNuvem', tipo: 'fim', titulo: 'Parabéns!',
        pede: 'Você registrou uma visita. A Nuvem, na barra de baixo, mostra quando ela chegou à planilha.'},
    ],
  },
};

/**
 * Como fazer… (11/12/2026, dev_local/ajuda_no_app.md): as tarefas, cada uma com partes. Parte: {titulo, passos (o que
 * fazer, em frases curtas), treino (o "Fazer comigo")}. telas: as telas em que a Ajuda oferece a tarefa.
 * @type {!Array<{id: string, titulo: string, icone: string, telas: !Array<string>, partes: !Array<!Object>}>}
 */
export const TAREFAS = [
  {id: 'pessoa', titulo: 'Pessoa', icone: '👥', telas: ['pessoas', 'pessoa_detalhe', 'pessoa_nova'], partes: [
    {titulo: 'Cadastrar', treino: 'pessoa_cadastrar', passos: [
      'Em Pessoas, toque em + Nova pessoa.',
      'Escolha o papel: vicentino, benfeitor, assistido…',
      'Escreva o nome completo e toque nas partes do nome que vão aparecer nas listas.',
      'Preencha o celular e o endereço, se tiver.',
      'Toque em Cadastrar. A Nuvem mostra quando chegou à planilha.']},
    {titulo: 'Editar', treino: 'pessoa_editar', passos: [
      'Em Pessoas, toque no cartão da pessoa.',
      'Toque em Editar.',
      'Mude o que for preciso: o nome, o celular, o e-mail ou o endereço.',
      'Toque em Salvar.']},
    {titulo: 'Desativar', treino: 'pessoa_desativar', passos: [
      'Em Pessoas, toque no cartão da pessoa.',
      'Toque em Desativar. Só a diretoria vê este botão.',
      'Escreva o motivo, como "mudou de cidade".',
      'Toque em Desativar de novo, para confirmar. Nada é apagado: o histórico fica na planilha.']},
  ]},
  {id: 'familia', titulo: 'Família', icone: '🏠', telas: ['familias', 'familia_detalhe'], partes: [
    {titulo: 'Cadastrar', treino: 'familia_cadastrar', passos: [
      'Em Famílias, toque em + Nova família.',
      'Toda família começa como socorrida. O presidente ou o vice pode torná-la assistida depois.',
      'Escreva o nome completo do responsável e toque nas partes do nome que vão aparecer nas listas.',
      'Escreva o CEP: o app preenche a rua. Depois, o número e um ponto de referência.',
      'Toque em Cadastrar. A Nuvem mostra quando chegou à planilha.']},
  ]},
  {id: 'visita', titulo: 'Visita', icone: '🚶', telas: ['visitas', 'visita', 'familias', 'familia_detalhe'], partes: [
    {titulo: 'Registrar', treino: 'visita', passos: [
      'No Menu, toque em Visitas.',
      'Toque em Registrar visita, embaixo da família.',
      'Toque em Início ao sair de casa, em Chegada ao chegar, em Saída ao sair e em Término ao voltar.',
      'Escreva ou fale o relato: como a família está e o que combinaram.',
      'Toque em Salvar a visita.']},
  ]},
];

/**
 * Qual tutorial vale para o #hash.
 * @param {string} hash
 * @return {string} '' se a tela ainda não tem tutorial.
 */
export function chaveDoTutorial(hash) {
  const [base, id, extra] = String(hash || '').split('/');
  let chave = '';
  if (base === '' || base === '#pessoas' || base === '#vicentinos') {
    chave = !id ? 'pessoas' : id === 'novo' ? 'pessoa_nova' : 'pessoa_detalhe';
  } else if (base === '#familias') {
    chave = id ? 'familia_detalhe' : 'familias';
  } else if (base === '#visitas') {
    chave = 'visitas';
  } else if (base === '#visita' && id) {
    chave = extra ? 'visita_completar' : 'visita';
  } else if (base === '#sugestoes') {
    chave = 'sugestoes';
  } else if (base === '#sobre') {
    chave = 'sobre';
  } else if (base === '#cuidados') {
    chave = 'cuidados';
  } else if (base === '#como-funciona') {
    chave = 'como_funciona';
  } else if (base === '#importar') {
    chave = 'importar';
  } else if (base === '#consolidacao' || base === '#backups') {
    chave = base.slice(1);
  } else if (base === '#dados-conferencia' || base === '#comercios-treino') {
    chave = base.slice(1).replace('-', '_');
  }
  return TUTORIAIS[chave] ? chave : '';
}
