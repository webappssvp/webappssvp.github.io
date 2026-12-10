/**
 * @fileoverview Nome de exibição tocando nas partes do nome (10/12/2026; mvp/telas/04_importar_pessoas.md e
 * 02_pessoas.md). Usado na importação da agenda, em Nova pessoa e em Editar.
 *
 * - As partes do nome completo viram botões; as marcadas formam o nome de exibição ("[José✓] [Maria✓] de [Oliveira]
 *   [Costa]" → "José Maria"). Partes vizinhas levam a ligação entre elas ("Maria das Graças"); separadas, não ("José
 *   Costa"). As ligações (de, da, do, das, dos, e…) não são botões. Pelo menos uma parte fica marcada.
 * - O campo de texto de cada tela continua sendo onde o nome de exibição fica guardado: o componente escreve nele. Ele
 *   fica escondido e aparece em "Escrever outro nome", para um apelido que não está no nome ("Zé", "Tina").
 * - Nome todo em maiúsculas ou minúsculas aparece com só a primeira letra maiúscula ("JOSE" → "Jose").
 * - Sem nome completo (ainda não digitado, ou sem permissão de ver), só o campo de texto.
 */

/** Ligações entre as partes de um nome: não são botões. */
const LIGACOES = ['de', 'da', 'do', 'das', 'dos', 'e', 'di', 'del', "d'"];

const igualar = (t) => String(t).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/**
 * "MARIA DA SILVA" ou "maria da silva" → "Maria da Silva". Com maiúsculas e minúsculas, fica como veio.
 * @param {string} nome
 * @return {string}
 */
export function arrumarCaixa(nome) {
  const limpo = String(nome || '').replace(/\s+/g, ' ').trim();
  if (limpo !== limpo.toUpperCase() && limpo !== limpo.toLowerCase()) {
    return limpo;
  }
  return limpo.toLowerCase().split(' ').map((p, i) => (i && LIGACOES.includes(p) ? p :
    p.replace(/(^|[-'’])(\p{L})/gu, (_, a, l) => a + l.toUpperCase()))).join(' ');
}

/**
 * @param {string} nome Nome completo.
 * @return {!Array<{texto: string, ligacao: boolean}>}
 */
export function partesDoNome(nome) {
  return arrumarCaixa(nome).split(' ').filter(Boolean).map((texto, i) => ({texto, ligacao: i > 0 && LIGACOES.includes(texto.toLowerCase())}));
}

/**
 * O nome de exibição das partes marcadas. Entre duas partes marcadas vizinhas (só ligações entre elas), as ligações vão
 * junto.
 * @param {!Array<{texto: string, ligacao: boolean}>} partes
 * @param {!Set<number>} marcadas Índices em partes (só de quem não é ligação).
 * @return {string}
 */
export function exibicaoDasPartes(partes, marcadas) {
  const saida = [];
  let anterior = -1;
  partes.forEach((p, i) => {
    if (p.ligacao || !marcadas.has(i)) {
      return;
    }
    if (anterior >= 0 && partes.slice(anterior + 1, i).every((x) => x.ligacao)) {
      partes.slice(anterior + 1, i).forEach((x) => saida.push(x.texto));
    }
    saida.push(p.texto);
    anterior = i;
  });
  return saida.join(' ');
}

/**
 * As partes que formam um nome de exibição já escrito, ou null se ele não sai das partes (um apelido).
 * @param {!Array<{texto: string, ligacao: boolean}>} partes
 * @param {string} exibicao
 * @return {?Set<number>}
 */
export function marcadasDaExibicao(partes, exibicao) {
  const alvo = igualar(exibicao);
  if (!alvo) {
    return null;
  }
  const palavras = String(exibicao).trim().split(/\s+/).map(igualar).filter((w) => !LIGACOES.includes(w));
  const marcadas = new Set();
  let de = 0;
  for (const w of palavras) {
    const i = partes.findIndex((p, k) => k >= de && !p.ligacao && igualar(p.texto) === w);
    if (i < 0) {
      return null;
    }
    marcadas.add(i);
    de = i + 1;
  }
  return igualar(exibicaoDasPartes(partes, marcadas)) === alvo ? marcadas : null;
}

let contador = 0;

/**
 * Liga os botões das partes do nome a um campo de nome de exibição que já está na tela.
 * @param {!HTMLInputElement} campo O campo do nome de exibição (fica escondido, menos em "Escrever outro nome").
 * @param {{nome: string, aoMudar: (function(string, string): void|undefined)}} opcoes aoMudar(exibicao, como): como
 *     é 'toque' (tocou numa parte) ou 'texto' (escreveu no campo).
 * @return {{definirNome: function(string, ?string=): void}} definirNome(nome, exibicao): o nome completo mudou; com
 *     exibicao, ela passa a ser o nome de exibição (a sugestão), senão fica a de agora.
 */
export function ligarEscolhaDeExibicao(campo, opcoes) {
  const id = 'escolhaExib' + (++contador);
  const grupo = campo.closest('.form-grupo') || campo.closest('label') || campo;
  const caixa = document.createElement('div');
  caixa.className = 'escolha-exibicao';
  caixa.innerHTML = `
    <p class="form-label" id="${id}">Nome nas listas e na ata</p>
    <div class="partes-nome" role="group" aria-labelledby="${id}"></div>
    <p class="detalhe-nota escolha-exibicao-resultado" aria-live="polite"></p>
    <p class="detalhe-nota escolha-exibicao-dica" hidden>Escreva o nome completo para escolher as partes.</p>
    <button type="button" class="btn-link-texto escolha-exibicao-outro"></button>`;
  grupo.before(caixa);
  const botoes = caixa.querySelector('.partes-nome');
  const resultado = caixa.querySelector('.escolha-exibicao-resultado');
  const dica = caixa.querySelector('.escolha-exibicao-dica');
  const outro = caixa.querySelector('.escolha-exibicao-outro');
  let partes = [];
  let livre = false;

  const desenhar = () => {
    const marcadas = marcadasDaExibicao(partes, campo.value) || new Set();
    const temPartes = partes.some((p) => !p.ligacao);
    botoes.textContent = '';
    partes.forEach((p, i) => {
      if (p.ligacao) {
        const s = document.createElement('span');
        s.className = 'parte-ligacao';
        s.textContent = p.texto;
        botoes.append(s);
        return;
      }
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip-filtro parte-nome';
      b.textContent = p.texto;
      b.setAttribute('aria-pressed', String(marcadas.has(i)));
      b.addEventListener('click', () => tocar(i));
      botoes.append(b);
    });
    botoes.hidden = !temPartes;
    dica.hidden = temPartes;
    const valor = campo.value.replace(/\s+/g, ' ').trim();
    resultado.hidden = !valor;
    resultado.textContent = '';
    if (valor) {
      resultado.append('Vai aparecer como: ');
      const forte = document.createElement('strong');
      forte.textContent = valor;
      resultado.append(forte);
    }
    // Sem partes para tocar, o campo de texto fica sempre à mostra.
    grupo.hidden = temPartes && !livre;
    outro.hidden = !temPartes;
    outro.textContent = livre ? 'Escolher pelas partes do nome' : 'Escrever outro nome';
  };

  const tocar = (i) => {
    const marcadas = marcadasDaExibicao(partes, campo.value) || new Set();
    if (marcadas.has(i)) {
      if (marcadas.size === 1) {
        return; // pelo menos uma parte
      }
      marcadas.delete(i);
    } else {
      marcadas.add(i);
    }
    campo.value = exibicaoDasPartes(partes, marcadas);
    desenhar();
    if (opcoes.aoMudar) {
      opcoes.aoMudar(campo.value, 'toque');
    }
    const foco = botoes.querySelectorAll('button')[partes.slice(0, i).filter((p) => !p.ligacao).length];
    if (foco) {
      foco.focus();
    }
  };

  outro.addEventListener('click', () => {
    livre = !livre;
    desenhar();
    if (livre) {
      campo.focus();
      campo.select();
    } else if (!marcadasDaExibicao(partes, campo.value) && partes.some((p) => !p.ligacao)) {
      // Voltou para as partes com um apelido escrito: começa pela primeira parte.
      campo.value = exibicaoDasPartes(partes, new Set([partes.findIndex((p) => !p.ligacao)]));
      desenhar();
      if (opcoes.aoMudar) {
        opcoes.aoMudar(campo.value, 'toque');
      }
    }
  });
  campo.addEventListener('input', () => {
    if (opcoes.aoMudar) {
      opcoes.aoMudar(campo.value.replace(/\s+/g, ' '), 'texto');
    }
    // Os botões acompanham o que se escreve, sem redesenhar o campo.
    const marcadas = marcadasDaExibicao(partes, campo.value) || new Set();
    let k = 0;
    partes.forEach((p, i) => {
      if (!p.ligacao) {
        const b = botoes.querySelectorAll('button')[k++];
        if (b) {
          b.setAttribute('aria-pressed', String(marcadas.has(i)));
        }
      }
    });
    const valor = campo.value.replace(/\s+/g, ' ').trim();
    resultado.hidden = !valor;
    resultado.textContent = valor ? 'Vai aparecer como: ' : '';
    if (valor) {
      const forte = document.createElement('strong');
      forte.textContent = valor;
      resultado.append(forte);
    }
  });

  const definirNome = (nome, exibicao) => {
    partes = partesDoNome(nome);
    if (typeof exibicao === 'string') {
      campo.value = exibicao;
    }
    // Um apelido escrito continua no campo, à mostra.
    livre = Boolean(campo.value.trim()) && !marcadasDaExibicao(partes, campo.value);
    desenhar();
  };
  definirNome(opcoes.nome || '');
  return {definirNome};
}
