/**
 * @fileoverview Aviso sobre os dados no primeiro acesso (21/12/2026, dev_local/aviso_primeiro_acesso.md).
 *
 * No treino e no uso real, quem entra pela primeira vez lê quais dados dele a conferência guarda, para quê e quem vê, e
 * concorda antes de entrar. O servidor guarda a versão aceita e a data (Sessao.gs, aceitarAviso_). Sem concordar, o app
 * não guarda nada neste celular. Mudou o sentido do texto? Aumente VERSAO_AVISO: todos leem de novo.
 */

/** Versão do texto abaixo. */
export const VERSAO_AVISO = 1;

/** @type {!Array<{titulo: string, texto: string, textoPago: (string|undefined)}>} */
const PARTES = [
  {titulo: 'O que fica guardado', texto: 'Seu nome, celular, e-mail e endereço. A data de nascimento, se foi ' +
    'informada. As visitas e os cadastros que você faz, com o seu nome. E, quando você entra no app, o e-mail, a data ' +
    'e o tipo de aparelho.'},
  {titulo: 'Para quê', texto: 'Para você entrar no app, para os membros da conferência falarem com você e para ' +
    'organizar as visitas.'},
  {titulo: 'Quem vê', texto: 'Todos que entram no app da conferência veem o seu nome e o dia do seu aniversário, sem o ' +
    'ano. Os vicentinos e os aspirantes veem também os seus contatos. O Conselho Central e o suporte do app cuidam da ' +
    'planilha e podem ver os dados.'},
  {titulo: 'Onde ficam', texto: 'Numa planilha do Google, na conta do Conselho Central. Nela, o celular, a rua e o ' +
    'número da casa ficam embaralhados (criptografia).'},
  {titulo: 'Quando você fala com o app', texto: 'Se você fala em vez de digitar, o som pode ir para o Google, que o ' +
    'transforma em texto. Por isso, no treino, não diga nomes nem assuntos pessoais de ninguém.',
  // Com o plano pago do Conselho Central (perfil.ditado; 22/12/2026), o Falar vai pelo servidor (voz.js).
  textoPago: 'Ao falar, o som vai para o Google, que o transforma em texto. O Conselho Central usa o plano pago, em ' +
    'que o Google não usa o que você diz para treinar a inteligência artificial dele.'},
  {titulo: 'Os seus direitos', texto: 'Você pode ver e corrigir os seus dados no app. Para apagar, ou se mudar de ideia, ' +
    'fale com o presidente da conferência. É o que garante a Lei Geral de Proteção de Dados.'},
];

/**
 * @param {?Object} perfil O perfil que veio do servidor.
 * @return {boolean} Falta concordar. Sem o campo (demonstração, suporte ou script antigo), não.
 */
export function faltaConcordar(perfil) {
  return Boolean(perfil) && typeof perfil.aviso_aceito === 'number' && perfil.aviso_aceito < VERSAO_AVISO;
}

/**
 * Mostra o aviso por cima de tudo e espera a resposta.
 * @param {{aoConcordar: (function(): !Promise<void>|undefined), ditadoPago: (boolean|undefined)}=} opcoes aoConcordar
 *     registra o aceite no servidor; se falhar, o erro aparece e dá para tentar de novo. Sem ela, o aviso é só para
 *     reler (botão Fechar). ditadoPago: o Conselho Central tem o plano pago (o texto do Falar muda).
 * @return {!Promise<boolean>} true se concordou.
 */
export function mostrarAvisoDados(opcoes = {}) {
  const soLer = !opcoes.aoConcordar;
  const antes = document.activeElement;
  return new Promise((concluir) => {
    const fundo = document.createElement('div');
    fundo.className = 'tela-trava tela-aviso-dados';
    fundo.setAttribute('role', 'dialog');
    fundo.setAttribute('aria-modal', 'true');
    fundo.setAttribute('aria-labelledby', 'avisoDadosTitulo');
    const fechar = (concordou) => {
      document.removeEventListener('keydown', prenderFoco, true);
      fundo.remove();
      if (antes && antes.isConnected) {
        antes.focus();
      }
      concluir(concordou);
    };
    /** Tab não sai do aviso; Esc fecha só quando é para reler. @param {!KeyboardEvent} e */
    const prenderFoco = (e) => {
      if ([...document.querySelectorAll('.tela-trava')].pop() !== fundo) {
        return; // a tranca abriu por cima
      }
      if (e.key === 'Escape' && soLer) {
        fechar(false);
        return;
      }
      if (e.key !== 'Tab') {
        return;
      }
      const botoes = [...fundo.querySelectorAll('button:not(:disabled)')];
      const i = botoes.indexOf(document.activeElement);
      const proximo = e.shiftKey ? (i <= 0 ? botoes.length - 1 : i - 1) : (i + 1) % botoes.length;
      e.preventDefault();
      if (botoes.length) {
        botoes[proximo].focus();
      }
    };
    const aviso = () => {
      fundo.innerHTML = `
        <div class="aviso-dados-caixa">
          <h2 class="trava-titulo" id="avisoDadosTitulo" tabindex="-1">Os seus dados no app</h2>
          ${soLer ? '' : '<p>Antes de entrar, leia como a conferência usa os seus dados.</p>'}
          ${PARTES.map((p) => `<h3>${p.titulo}</h3><p>${opcoes.ditadoPago && p.textoPago ? p.textoPago : p.texto}</p>`)
      .join('')}
          <p class="trava-aviso erro" role="alert" data-aviso-erro></p>
          <div class="aviso-dados-botoes">
            ${soLer ? '<button type="button" class="btn-submit" data-aviso="fechar">Fechar</button>' :
    '<button type="button" class="btn-submit" data-aviso="sim">Li e concordo</button>' +
    '<button type="button" class="btn-secundario" data-aviso="nao">Não concordo</button>'}
          </div>
        </div>`;
      comecarDoAlto();
    };
    const recusa = () => {
      fundo.innerHTML = `
        <div class="aviso-dados-caixa">
          <h2 class="trava-titulo" id="avisoDadosTitulo" tabindex="-1">Sair sem concordar?</h2>
          <p>Sem concordar, não dá para usar o app. Você continua na conferência do mesmo jeito.</p>
          <p>O seu cadastro na conferência não muda. Se quiser apagar os seus dados ou tirar dúvidas, fale com o
            presidente.</p>
          <div class="aviso-dados-botoes">
            <button type="button" class="btn-submit" data-aviso="voltar">Voltar ao aviso</button>
            <button type="button" class="btn-secundario" data-aviso="sair">Sair do app</button>
          </div>
        </div>`;
      comecarDoAlto();
    };
    const comecarDoAlto = () => {
      fundo.scrollTop = 0;
      fundo.querySelector('#avisoDadosTitulo').focus({preventScroll: true});
    };
    const concordar = async (botao) => {
      const erroNaTela = fundo.querySelector('[data-aviso-erro]');
      const botoes = fundo.querySelectorAll('button');
      erroNaTela.textContent = '';
      botoes.forEach((b) => {
        b.disabled = true;
      });
      botao.textContent = 'Aguarde…';
      try {
        await opcoes.aoConcordar();
        fechar(true);
      } catch (erro) {
        erroNaTela.textContent = erro.message;
        botoes.forEach((b) => {
          b.disabled = false;
        });
        botao.textContent = 'Tentar de novo';
        botao.focus();
      }
    };
    fundo.addEventListener('click', (e) => {
      const botao = e.target.closest('[data-aviso]');
      if (!botao) {
        return;
      }
      const acoes = {sim: () => concordar(botao), nao: recusa, voltar: aviso, sair: () => fechar(false),
        fechar: () => fechar(false)};
      acoes[botao.dataset.aviso]();
    });
    document.addEventListener('keydown', prenderFoco, true);
    document.body.appendChild(fundo);
    aviso();
  });
}
