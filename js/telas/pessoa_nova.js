/**
 * @fileoverview Nova pessoa (#pessoas/novo) e Nova família (#familias/nova: só socorrido e assistido, 04/12/2026).
 * Decisões: mvp/telas/02_pessoas.md
 *
 * Os papéis que aparecem vêm das permissões do login (a tela não decide pelo cargo; o servidor confere de novo):
 *   SOCORRIDOS_CADASTRAR → socorrido; ASSISTIDOS_CADASTRAR → assistido;
 *   VICENTINOS_CADASTRAR → vicentino, aspirante e visitante, e o e-mail; BENFEITORES_CADASTRAR → benfeitor.
 * No padrão, presidente e vice escolhem qualquer papel; vicentinos e aspirantes cadastram socorridos e benfeitores
 * (o benfeitor sem e-mail, 15/12/2026). Todas as pessoas podem ter e-mail (16/12/2026): o de quem entra no app, só
 * quem tem VICENTINOS_CADASTRAR preenche; o de socorridos e assistidos (sem acesso ao app), quem os cadastra.
 *
 * O cadastro vai pela fila de sincronização (js/core/sync.js), com ou sem internet, num item só:
 * - Socorrido: cadastrar_socorrido (pessoa SOC + família SOC com ela como titular + endereço da família).
 * - Assistido: cadastrar_pessoa (AST), a família (status AST, ela como titular) e o endereço da família.
 * - Membros: cadastrar_pessoa com o papel, o e-mail (é com ele que a pessoa entra no app) e o endereço pessoal.
 * O e-mail vai nos três; para socorridos e assistidos ele não dá acesso ao app (só os papéis de PAPEIS_COM_LOGIN).
 * A pessoa nova tem id provisório ("tmp-…") até o servidor confirmar.
 */

import {esc, voltar} from './comum.js';
import {definirBarra} from '../componentes/barra_tela.js';
import {campoConfirmarEmail, ligarConfirmarEmail} from '../componentes/confirmar_email.js';
import {avisar} from '../casca.js';
import * as sync from '../core/sync.js';
import * as pessoaTreino from '../core/pessoa_treino.js';
import {testeEmAndamento} from '../core/medir_teste.js';
import {ligarEndereco} from '../componentes/endereco_busca.js';
import {ligarCampoData} from '../componentes/campo_data.js';
import {arrumarCaixa, ligarEscolhaDeExibicao} from '../componentes/escolher_exibicao.js';
import {CAMPOS_ENDERECO, formatarCelular, avisoDaFila} from './pessoa_detalhe.js';

/** Papéis na ordem da escolha, com a permissão que cada um exige. */
const PAPEIS_NOVOS = [
  {sigla: 'SOC', nome: 'Socorrido', explica: 'atendido pela conferência; depois pode passar para assistido',
    permissao: 'SOCORRIDOS_CADASTRAR'},
  {sigla: 'AST', nome: 'Assistido', explica: 'atendido, com família acompanhada', permissao: 'ASSISTIDOS_CADASTRAR'},
  {sigla: 'VIC', nome: 'Vicentino', explica: 'membro da conferência; entra no app', permissao: 'VICENTINOS_CADASTRAR'},
  {sigla: 'ASP', nome: 'Aspirante', explica: 'em preparação para ser vicentino; entra no app', permissao: 'VICENTINOS_CADASTRAR'},
  {sigla: 'VIS', nome: 'Visitante', explica: 'acompanha visitas; entra no app', permissao: 'VICENTINOS_CADASTRAR'},
  // Vicentinos e aspirantes cadastram benfeitores (15/12/2026), sem o e-mail: o acesso ao app é do presidente e do vice.
  {sigla: 'BEN', nome: 'Benfeitor', explica: 'ajuda a conferência; entra no app se tiver e-mail',
    permissao: 'BENFEITORES_CADASTRAR'},
];
const ATENDIDOS = ['AST', 'SOC'];
/** Endereço da família socorrida ou assistida (20/12/2026): sem estes, só com "Sem endereço fixo". */
const OBRIGATORIOS_DA_FAMILIA = ['logradouro', 'numero', 'bairro'];
/** Com "Sem endereço fixo", ficam só estes (o ponto de referência vira "Onde encontrar a pessoa"). */
const SEM_FIXO_MOSTRA = ['ponto_referencia', 'cidade', 'estado_uf'];
/** Papéis que entram no app com o e-mail (PAPEIS_COM_LOGIN, Permissoes.gs do script). */
const PAPEIS_COM_LOGIN = ['VIC', 'ASP', 'VIS', 'BEN'];

/** Busca do endereço nos Correios no formulário aberto (js/componentes/endereco_busca.js). */
let buscaEndereco = null;
/** "Confirme o novo e-mail" (confirmar_email.js). */
let confirmacaoEmail = null;

/**
 * O e-mail dá acesso ao app (15/12/2026): só quem cadastra vicentinos (presidente e vice) preenche.
 * @param {!Object} sessao
 * @return {boolean}
 */
const podeDarAcesso = (sessao) => ((sessao.perfil && sessao.perfil.permissoes) || []).includes('VICENTINOS_CADASTRAR');

/**
 * Socorridos e assistidos também podem ter e-mail (16/12/2026). Não dá acesso ao app: quem os cadastra preenche.
 * @param {!Object} sessao
 * @param {string} papel
 * @return {boolean}
 */
const podePorEmail = (sessao, papel) => podeDarAcesso(sessao) || ATENDIDOS.includes(papel);

/**
 * @param {!Array<string>} permissoes
 * @return {!Array<!Object>} Os papéis que esta pessoa pode cadastrar.
 */
export function papeisQuePodeCadastrar(permissoes) {
  return PAPEIS_NOVOS.filter((p) => permissoes.includes(p.permissao));
}

/**
 * "Maria das Dores Silva" → "Maria Silva" (como o script faz na importação).
 * @param {string} nome
 * @return {string}
 */
function nomeDeExibicao(nome) {
  const partes = nome.split(' ').filter(Boolean);
  return partes.length <= 2 ? partes.join(' ') : partes[0] + ' ' + partes[partes.length - 1];
}

/** Para comparar nomes sem diferença de maiúsculas e acentos. */
const comparavel = (texto) => String(texto).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/**
 * Sugestão de nome de exibição (decisão de 13/11/2026): só o primeiro nome, se ninguém na conferência
 * começa com ele ("Ana Lúcia" → "Ana"); senão, primeiro + último nome ("Ana Lúcia Souza" → "Ana Souza").
 * Sem a lista da conferência (ainda não carregada), primeiro + último, para não arriscar nomes repetidos.
 * @param {string} nome Nome completo.
 * @param {?Array<string>} existentes Nomes de exibição de quem já está na conferência.
 * @return {string}
 */
export function sugerirNomeDeExibicao(nome, existentes) {
  const partes = nome.split(' ').filter(Boolean);
  if (partes.length < 2 || !existentes) {
    return nomeDeExibicao(nome);
  }
  const primeiro = comparavel(partes[0]);
  const repetido = existentes.some((n) => comparavel(n).split(' ')[0] === primeiro);
  return repetido ? nomeDeExibicao(nome) : partes[0];
}

/**
 * @param {!HTMLElement} area
 * @param {!Object} sessao
 * @param {{nomesNaConferencia: (?Array<string>|undefined), familia: (boolean|undefined)}} opcoes familia: veio do
 *     "+ Nova família" (#familias/nova, 04/12/2026): só socorrido e assistido, e volta para Famílias.
 * @return {string} Texto para o modo Ouvir.
 */
export function renderizarNova(area, sessao, opcoes) {
  const familia = Boolean(opcoes.familia);
  const volta = familia ? '#familias' : '#pessoas';
  const papeis = papeisQuePodeCadastrar((sessao.perfil && sessao.perfil.permissoes) || [])
      .filter((p) => !familia || ATENDIDOS.includes(p.sigla));
  if (!papeis.length) {
    definirBarra({titulo: familia ? 'Nova família' : 'Nova pessoa', voltar: volta});
    area.innerHTML = `
      <div class="tela-pessoas tela-detalhe">
        <p class="tela-texto">Você não pode cadastrar ${familia ? 'famílias' : 'pessoas'} nesta conferência. Fale com o
          presidente.</p>
      </div>`;
    return 'Você não pode cadastrar ' + (familia ? 'famílias' : 'pessoas') + ' nesta conferência.';
  }
  const soUm = papeis.length === 1 ? papeis[0] : null;
  const titulo = familia ? 'Nova família' : soUm ? 'Novo ' + soUm.nome.toLowerCase() : 'Nova pessoa';
  const campo = (id, rotulo, extra = '', ajuda = '') => `
    <div class="form-grupo" data-campo="${id}"><label class="form-label" for="${id}">${esc(rotulo)}</label>
      <input id="${id}" class="form-input" ${extra}${/autocomplete=/.test(extra) ? '' : ' autocomplete="off"'}>${ajuda ? `<p class="detalhe-nota">${esc(ajuda)}</p>` : ''}</div>`;
  const escolha = soUm ? '' : `
        <fieldset class="md-card detalhe-secao form-conjunto">
          <legend class="detalhe-titulo">Papel</legend>
          <div class="opcoes-papel" role="radiogroup" aria-label="Papel da pessoa nova">
          ${papeis.map((p) => `
            <label class="opcao-papel">
              <input type="radio" name="novoPapel" value="${p.sigla}">
              <span>${esc(p.nome)} <span class="detalhe-nota">· ${esc(p.explica)}</span></span>
            </label>`).join('')}
          </div>
        </fieldset>`;
  definirBarra({titulo, voltar: volta});
  area.innerHTML = `
    <div class="tela-pessoas tela-detalhe">
      <p class="tela-texto">${familia ? 'Cadastre o(a) responsável pela família. Os outros moradores entram depois, ' +
    'na família, em "+ Adicionar morador".' + (soUm && soUm.sigla === 'SOC' ? ' A família começa como socorrida; o ' +
    'presidente ou o vice podem passá-la para assistida.' : '') : soUm && soUm.sigla === 'SOC' ?
    'Para quem a conferência atende. Depois, o presidente ou o vice podem passá-lo(a) para assistido.' :
    'Escolha o papel e preencha os dados.'}</p>
      <form id="formNovaPessoa" class="detalhe-form" novalidate autocomplete="off">
        ${escolha}
        <fieldset class="md-card detalhe-secao form-conjunto">
          <legend class="detalhe-titulo">Dados pessoais</legend>
          ${campo('novo_nome', 'Nome completo', 'required maxlength="200" autocomplete="off" autocapitalize="words"')}
          ${campo('novo_nome_exibicao', 'Outro nome (um apelido, por exemplo)', 'required maxlength="60" autocapitalize="words"')}
          <p class="detalhe-nota" id="avisoNomeRepetido" hidden></p>
          ${campo('novo_nascimento', 'Data de nascimento (opcional; dia/mês/ano)', 'inputmode="numeric" maxlength="10" placeholder="dd/mm/aaaa"')}
          ${campo('novo_celular', 'Celular com DDD (opcional)', 'type="tel" inputmode="tel" autocomplete="off"')}
          ${campo('novo_email', 'E-mail (opcional)', 'type="email" inputmode="email" autocomplete="off" autocapitalize="none" maxlength="200"',
      'É com este e-mail que a pessoa entra no app e recebe o código de acesso.')}
          ${campoConfirmarEmail('novo_email_confirma')}
        </fieldset>
        <fieldset class="md-card detalhe-secao form-conjunto">
          <legend class="detalhe-titulo" id="legendaEndereco">Endereço</legend>
          <label class="opcao-papel" data-campo="novo_sem_fixo"><input type="checkbox" id="novo_sem_fixo">
            <span>Sem endereço fixo <span class="detalhe-nota">· por exemplo, quem vive na rua. Escreva onde
            encontrar a pessoa.</span></span></label>
          ${CAMPOS_ENDERECO.map(([c, rotulo]) => campo('novo_' + c, rotulo, c === 'estado_uf' ?
      'maxlength="2" autocapitalize="characters" value="SP"' : c === 'cep' ? 'inputmode="numeric"' : '')).join('')}
        </fieldset>
        <p class="feedback-msg" id="msgNovo" role="status"></p>
        <div class="detalhe-acoes">
          <button type="submit" class="btn-submit" id="btnCadastrarPessoa">Cadastrar</button>
          <a class="btn-secundario btn-link" href="#pessoas">Cancelar</a>
        </div>
      </form>
    </div>`;
  const form = area.querySelector('#formNovaPessoa');
  const papelEscolhido = () => (soUm ? soUm.sigla : (form.querySelector('input[name="novoPapel"]:checked') || {}).value || '');
  // O e-mail, de todos (16/12/2026), mas só quem dá acesso preenche; o ponto de referência, do endereço da família.
  const ajustarCampos = () => {
    const papel = papelEscolhido();
    const atendido = !papel || ATENDIDOS.includes(papel);
    area.querySelector('[data-campo="novo_email"]').hidden = !podePorEmail(sessao, papel);
    area.querySelector('[data-campo="novo_email"] .detalhe-nota').textContent = !papel ?
      'Vicentinos, aspirantes, visitantes e benfeitores entram no app com este e-mail.' :
      PAPEIS_COM_LOGIN.includes(papel) ? 'É com este e-mail que a pessoa entra no app e recebe o código de acesso.' :
      'Para a conferência mandar mensagens. Este e-mail não dá acesso ao app.';
    // Obrigatórios e opcionais (20/12/2026): a família socorrida ou assistida vai ser visitada, e o endereço dela
    // precisa de rua, número e bairro, ou "Sem endereço fixo" (aí, onde encontrar a pessoa, a cidade e a UF).
    const comEndereco = Boolean(papel) && atendido;
    const semFixo = comEndereco && area.querySelector('#novo_sem_fixo').checked;
    area.querySelector('[data-campo="novo_sem_fixo"]').hidden = !comEndereco;
    CAMPOS_ENDERECO.forEach(([c, rotulo]) => {
      const grupo = area.querySelector('[data-campo="novo_' + c + '"]');
      grupo.hidden = (c === 'ponto_referencia' && !atendido) || (semFixo && !SEM_FIXO_MOSTRA.includes(c));
      const obrigatorio = comEndereco && (semFixo ? c === 'ponto_referencia' : OBRIGATORIOS_DA_FAMILIA.includes(c));
      grupo.querySelector('label').textContent = (semFixo && c === 'ponto_referencia' ? 'Onde encontrar a pessoa' :
        rotulo) + (obrigatorio || c === 'estado_uf' ? '' : ' (opcional)');
    });
    area.querySelector('#legendaEndereco').textContent = familia || (papel && atendido) ? 'Endereço da família' : 'Endereço';
  };
  form.addEventListener('change', ajustarCampos);
  ajustarCampos();
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    cadastrar(area, sessao, papelEscolhido(), volta);
  });
  ligarNomeDeExibicao(area, opcoes.nomesNaConferencia || null);
  confirmacaoEmail = ligarConfirmarEmail(form, 'novo_email', 'novo_email_confirma');
  // Rua e CEP conferidos na base dos Correios enquanto preenche (15/11/2026).
  buscaEndereco = ligarEndereco(form, 'novo_');
  // Data de nascimento: as barras entram sozinhas, e o cursor fica onde se digita (js/componentes/campo_data.js).
  ligarCampoData(area.querySelector('#novo_nascimento'));
  area.querySelector('#novo_celular').addEventListener('blur', (e) => {
    e.target.value = formatarCelular(e.target.value.replace(/\D/g, '')) || e.target.value;
  });
  area.scrollTop = 0; // sem focar o nome: o teclado só abre quando a pessoa tocar no campo
  if (familia) {
    return 'Nova família. ' + (soUm ? '' : 'Escolha se é socorrida ou assistida. ') + 'Escreva o nome completo do ' +
      'responsável, confira o nome de exibição, o celular e o endereço da família, e toque em Cadastrar.';
  }
  return soUm ? titulo + '. Escreva o nome completo, confira o nome de exibição, o celular e o endereço, e toque em ' +
    'Cadastrar.' : 'Nova pessoa. Escolha o papel, escreva o nome completo, confira o nome de exibição, o celular e o ' +
    'endereço, e toque em Cadastrar.';
}

/**
 * O nome de exibição se escolhe tocando nas partes do nome (10/12/2026, js/componentes/escolher_exibicao.js) e
 * acompanha o nome completo até a pessoa tocar numa parte ou escrever outro nome; se ela apagar o que escreveu, volta a
 * acompanhar. Avisa (sem impedir) quando já há alguém com o mesmo nome de exibição.
 * @param {!HTMLElement} area
 * @param {?Array<string>} existentes
 */
function ligarNomeDeExibicao(area, existentes) {
  const nome = area.querySelector('#novo_nome');
  const exibicao = area.querySelector('#novo_nome_exibicao');
  const aviso = area.querySelector('#avisoNomeRepetido');
  let mexeu = false;
  const conferirRepetido = () => {
    const v = comparavel(exibicao.value.replace(/\s+/g, ' '));
    const igual = Boolean(v && existentes && existentes.some((n) => comparavel(n) === v));
    aviso.hidden = !igual;
    aviso.textContent = igual ? 'Já há alguém com este nome de exibição na conferência. Toque em mais uma parte do nome ' +
      'para diferenciar.' : '';
  };
  const escolha = ligarEscolhaDeExibicao(exibicao, {nome: '', aoMudar: (valor, como) => {
    mexeu = como === 'toque' || valor.trim() !== '';
    conferirRepetido();
  }});
  nome.addEventListener('input', () => {
    const completo = nome.value.trim().replace(/\s+/g, ' ');
    escolha.definirNome(completo, mexeu ? null : sugerirNomeDeExibicao(arrumarCaixa(completo), existentes));
    conferirRepetido();
  });
}

/**
 * Confere a data de nascimento digitada.
 * @param {string} texto "dd/mm/aaaa"
 * @return {string} "aaaa-mm-dd", ou vazio se está em branco ou é inválida (dia que não existe, futuro, antes de 1900).
 */
function dataDigitada(texto) {
  const achado = String(texto || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!achado) {
    return '';
  }
  const [d, m, a] = [Number(achado[1]), Number(achado[2]), Number(achado[3])];
  const data = new Date(a, m - 1, d);
  if (data.getDate() !== d || data.getMonth() !== m - 1 || a < 1900 || data > new Date()) {
    return '';
  }
  return a + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
}

/**
 * @param {!HTMLElement} msg
 * @param {string} texto
 */
function erro(msg, texto) {
  msg.textContent = texto;
  msg.className = 'feedback-msg' + (texto ? ' erro' : '');
  if (texto) {
    msg.scrollIntoView({block: 'nearest'});
  }
}

/**
 * @param {!HTMLElement} area
 * @param {!Object} sessao
 * @param {string} papel Sigla escolhida.
 * @param {string} volta Para onde vai depois de guardar (#pessoas ou #familias).
 */
async function cadastrar(area, sessao, papel, volta) {
  const msg = area.querySelector('#msgNovo');
  const valor = (id) => area.querySelector('#' + id).value.trim();
  let nome = valor('novo_nome').replace(/\s+/g, ' ');
  let nomeExibicao = valor('novo_nome_exibicao').replace(/\s+/g, ' ');
  const celular = valor('novo_celular').replace(/\D/g, '');
  const atendido = ATENDIDOS.includes(papel);
  const email = !podePorEmail(sessao, papel) ? '' : valor('novo_email').toLowerCase();
  if (!papel) {
    erro(msg, 'Escolha o papel da pessoa.');
    area.querySelector('input[name="novoPapel"]').focus();
    return;
  }
  if (pessoaTreino.cadastrandoNoTreino() && papel !== 'SOC') {
    // A família de treino é a socorrida da Ajuda: só ela é apagada depois de 3 dias (Treino.gs). Vale também para
    // "Cadastrar uma pessoa", que passou de benfeitor para socorrido (20/12/2026).
    erro(msg, volta === '#familias' ? 'No treino, a família começa como socorrida: toque em Socorrido.' :
      'No treino, a pessoa começa como socorrida: toque em Socorrido.');
    return;
  }
  if (!nome) {
    erro(msg, 'Escreva o nome completo.');
    area.querySelector('#novo_nome').focus();
    return;
  }
  if (!nomeExibicao) {
    erro(msg, 'Escreva o nome de exibição: é ele que aparece na lista.');
    area.querySelector('#novo_nome_exibicao').focus();
    return;
  }
  const nascimentoDigitado = valor('novo_nascimento');
  const nascimento = dataDigitada(nascimentoDigitado);
  if (nascimentoDigitado && !nascimento) {
    erro(msg, 'Confira a data de nascimento: dia/mês/ano, como 28/05/1960.');
    area.querySelector('#novo_nascimento').focus();
    return;
  }
  if (celular && !/^\d{10,11}$/.test(celular)) {
    erro(msg, 'Celular com DDD: 10 ou 11 números, como (11) 98765-4321.');
    area.querySelector('#novo_celular').focus();
    return;
  }
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    erro(msg, 'Confira o e-mail: falta o @ ou o ponto.');
    area.querySelector('#novo_email').focus();
    return;
  }
  const semConfirmar = email && confirmacaoEmail ? confirmacaoEmail.conferir() : '';
  if (semConfirmar) {
    erro(msg, semConfirmar);
    return;
  }
  // Sem endereço fixo (20/12/2026): só onde encontrar a pessoa, a cidade e a UF.
  const semFixo = atendido && area.querySelector('#novo_sem_fixo').checked;
  const endereco = {};
  CAMPOS_ENDERECO.filter((c) => (atendido || !c[3]) && (!semFixo || SEM_FIXO_MOSTRA.includes(c[0]))).forEach(([c]) => {
    let v = valor('novo_' + c);
    v = c === 'estado_uf' ? v.toUpperCase() : c === 'cep' ? v.replace(/\D/g, '') : v;
    if (v) {
      endereco[c] = v;
    }
  });
  // Endereço da família socorrida ou assistida: rua, número e bairro, ou onde encontrar a pessoa sem endereço fixo.
  const faltando = !atendido ? [] : semFixo ? ['ponto_referencia'].filter((c) => !endereco[c]) :
    OBRIGATORIOS_DA_FAMILIA.filter((c) => !endereco[c]);
  if (faltando.length) {
    const nomes = {logradouro: 'a rua', numero: 'o número', bairro: 'o bairro', ponto_referencia: 'onde encontrar a pessoa'};
    erro(msg, semFixo ? 'Escreva onde encontrar a pessoa: uma praça, uma igreja, um comércio perto.' :
      'Endereço da família: falta ' + faltando.map((c) => nomes[c]).join(', ').replace(/, ([^,]*)$/, ' e $1') +
      '. Se a pessoa não tem endereço fixo, marque "Sem endereço fixo".');
    area.querySelector('#novo_' + faltando[0]).focus();
    return;
  }
  if (semFixo) {
    endereco.sem_endereco_fixo = 'SIM';
  }
  // Só a UF (que já vem preenchida) não conta como endereço.
  if (Object.keys(endereco).length === 1 && endereco.estado_uf) {
    delete endereco.estado_uf;
  }
  const temEndereco = Object.keys(endereco).length > 0;
  if (temEndereco && !semFixo) {
    endereco.endereco_conferido = buscaEndereco ? buscaEndereco.conferido() : 'NÃO';
  }
  const botao = area.querySelector('#btnCadastrarPessoa');
  botao.disabled = true; // dois toques não cadastram duas vezes
  erro(msg, '');
  const idNovo = sync.novoProvisorio();
  const noTreino = pessoaTreino.cadastrandoNoTreino();
  // No treino, o nome leva "(treino)" no fim, para todos saberem (15/12/2026, decisão 19).
  const comSufixo = (texto) => (noTreino && !/\(treino\)$/i.test(texto) ? texto + ' (treino)' : texto);
  nome = comSufixo(nome);
  nomeExibicao = comSufixo(nomeExibicao);
  const dados = {nome_exibicao: nomeExibicao, nome, celular};
  if (nascimento) {
    dados.data_nascimento = nascimento;
  }
  if (email) {
    dados.email = email;
  }
  let operacoes;
  if (papel === 'SOC') {
    const pedido = {acao: 'cadastrar_socorrido', temp_uuid: idNovo, dados, endereco};
    if (noTreino) {
      pedido.treino = true; // família socorrida da Ajuda: a planilha apaga depois de 3 dias, se ainda for socorrida
      if (testeEmAndamento()) {
        pedido.teste = true; // dos Testes: o botão "Apagar os cadastros dos testes" tira na hora (Treino.gs)
      }
    }
    operacoes = [pedido];
  } else {
    const pedido = {acao: 'cadastrar_pessoa', temp_uuid: idNovo, id_papel: papel, dados};
    if (noTreino) {
      pedido.treino = true; // a planilha marca e apaga de madrugada (Treino.gs)
      if (testeEmAndamento()) {
        pedido.teste = true;
      }
    }
    if (!atendido && temEndereco) {
      pedido.endereco = endereco; // membro: endereço pessoal (pessoas_enderecos)
    }
    operacoes = [pedido];
    if (papel === 'AST') {
      // O nome da família fica aberto na planilha: o de exibição, nunca o completo (22/11/2026).
      operacoes.push(...familiaDoAssistido(idNovo, nomeExibicao, temEndereco ? endereco : null));
    }
  }
  try {
    await sync.enfileirar({conferencia: sessao.id_conferencia, url_api: sessao.url_api, tipo: 'cadastrar',
      descricao: 'Cadastro de ' + nomeExibicao, id_pessoa: idNovo, operacoes,
      efeito: {id: idNovo, novo: {nome: nomeExibicao, papeis: [papel]}}});
  } catch (e) {
    botao.disabled = false;
    erro(msg, 'Não deu para guardar no celular: ' + e.message);
    return;
  }
  await pessoaTreino.cadastrou(sessao.id_conferencia, idNovo); // só no treino (Como fazer…)
  voltar(volta);
  avisar(avisoDaFila(nomeExibicao + ' cadastrado(a).'));
}

/**
 * Assistido: a família dele (status AST, ele como titular) e o endereço na família, no mesmo item da fila.
 * @param {string} idPessoa Id provisório da pessoa nova.
 * @param {string} nome
 * @param {?Object} endereco
 * @return {!Array<!Object>} Operações do lote.
 */
export function familiaDoAssistido(idPessoa, nome, endereco) {
  const hoje = new Date().toISOString().slice(0, 10);
  const idFamilia = sync.novoProvisorio();
  const operacoes = [
    {acao: 'inserir', aba: 'familias', temp_uuid: idFamilia, dados: {nome_referencia: nome, id_status_familia: 'AST',
      data_inicio: hoje}},
    {acao: 'inserir', aba: 'familias_pessoas', dados: {id_pessoa: idPessoa, id_familia: idFamilia, id_vinculo: 'TIT',
      data_inicio: hoje}},
  ];
  if (endereco) {
    operacoes.push({acao: 'inserir', aba: 'familias_enderecos', dados: {...endereco, id_familia: idFamilia, data_inicio: hoje}});
  }
  return operacoes;
}
