/**
 * @fileoverview Nomes no resumo e nos combinados, que vão para a ata (01/12/2026, UX de visitas, etapa 4).
 *
 * A ata usa só os nomes de exibição, de vicentinos e assistidos. O Gemini escreve os nomes que ouviu; o celular troca
 * "Maria da Silva" pelo nome de exibição de quem mora na casa ou foi na dupla, e aponta os outros nomes próprios, para o
 * vicentino tirar ou trocar ("uma vizinha"). A lista de nomes nunca sai do celular. Apontar é um palpite, pelas letras
 * maiúsculas: pode sobrar ou faltar, e quem decide é quem revisa.
 */

const PALAVRA = /\p{L}[\p{L}'’-]*/gu;
const LIGACOES = ['de', 'da', 'do', 'das', 'dos', 'e', 'di', 'del'];

/** Maiúsculas que não são de pessoas: tratamentos, santos, órgãos, dias, meses e começos comuns de frase. */
const COMUNS = new Set(('dona dom seu sr sra senhor senhora dr dra doutor doutora padre frei irma irmao tio tia vo ' +
  'deus jesus cristo santissima santo santa sao espirito pai rosario terco biblia ' +
  'evangelho ozanam natal pascoa quaresma advento igreja paroquia capela conferencia conselho sociedade ssvp ' +
  'vicentino vicentina confrade consocia sus cras creas ubs caps inss bolsa familia cadunico cadastro unico loas bpc upa samu ' +
  'prefeitura escola creche hospital posto brasil domingo segunda terca quarta quinta sexta sabado feira janeiro fevereiro ' +
  'marco abril maio junho julho agosto setembro outubro novembro dezembro').split(' '));
const COMECOS = new Set(('a o as os um uma ela ele elas eles na no nas nos em ontem hoje amanha depois antes quando com sem para ' +
  'por mas e tambem ainda ja nao sim segundo entao agora apos durante la aqui eu nos').split(' '));

/** Orações, santos e lugares com nome de santo: não são pessoas da visita. */
const RELIGIOSAS = /\b(?:São Vicente de Paulo|Frederico Ozanam|Ave[- ]Maria|Glória ao Pai|Nossa Senhora(?: d[aeo]s?)?(?: \p{Lu}\p{L}+)*|(?:São|Santo|Santa) \p{Lu}\p{L}+(?: d[aeo]s? \p{Lu}\p{L}+)?)/gu;

/** @param {string} t @return {string} */
const igualar = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const maiuscula = (p) => /^\p{Lu}/u.test(p);
/** @param {string} t @return {!Array<{p: string, n: string, i: number, f: number}>} */
const palavras = (t) => [...String(t).matchAll(PALAVRA)].map((m) => ({p: m[0], n: igualar(m[0]), i: m.index,
  f: m.index + m[0].length}));

/**
 * Troca os nomes completos (ou parte deles, com sobrenome) pelos nomes de exibição.
 * @param {string} texto
 * @param {!Array<{exibicao: string, completo: string}>} pessoas
 * @return {{texto: string, trocas: !Array<{de: string, para: string}>}}
 */
export function trocarNomes(texto, pessoas) {
  const lista = palavras(texto);
  const trocas = [];
  let saida = '';
  let copiado = 0;
  for (let k = 0; k < lista.length; k++) {
    if (!maiuscula(lista[k].p)) {
      continue;
    }
    let tamanho = 0;
    let achadas = new Set();
    pessoas.forEach((pessoa) => {
      const nomes = palavras(pessoa.completo || '').map((x) => x.n).filter((n) => !LIGACOES.includes(n));
      // Começa pelo primeiro nome ou pelo nome de exibição, quando ele é do meio ("Maria Cristina Prado" → "Cristina":
      // "Cristina Prado" também vira "Cristina"; 10/12/2026).
      const doMeio = (palavras(pessoa.exibicao || '')[0] || {}).n;
      const inicio = lista[k].n === nomes[0] ? 0 : lista[k].n === doMeio ? nomes.indexOf(doMeio) : -1;
      if (nomes.length < 2 || !pessoa.exibicao || inicio < 0) {
        return;
      }
      // Segue enquanto forem sobrenomes desta pessoa, com ou sem "de", "da"… no meio, sem pontuação entre as palavras.
      let ate = k;
      for (let j = k + 1; j < lista.length && /^\s+$/.test(texto.slice(lista[j - 1].f, lista[j].i)); j++) {
        if (nomes.slice(inicio + 1).includes(lista[j].n) && maiuscula(lista[j].p)) {
          ate = j;
        } else if (!LIGACOES.includes(lista[j].n)) {
          break;
        }
      }
      // "Maria e Silva" não é um nome: o "e" só vale se estiver no nome completo.
      const entre = lista.slice(k + 1, ate).map((x) => x.n);
      if (ate > k && !(entre.includes('e') && !palavras(pessoa.completo).some((x) => x.n === 'e'))) {
        if (ate - k > tamanho) {
          tamanho = ate - k;
          achadas = new Set();
        }
        if (ate - k === tamanho) {
          achadas.add(pessoa.exibicao);
        }
      }
    });
    if (achadas.size !== 1) {
      continue; // ninguém, ou duas pessoas com o mesmo nome: fica para quem revisa
    }
    const para = [...achadas][0];
    const de = texto.slice(lista[k].i, lista[k + tamanho].f);
    if (igualar(de) !== igualar(para)) {
      saida += texto.slice(copiado, lista[k].i) + para;
      copiado = lista[k + tamanho].f;
      trocas.push({de, para});
    }
    k += tamanho;
  }
  return {texto: saida + String(texto).slice(copiado), trocas};
}

/**
 * Nomes próprios que não são os de exibição: para conferir antes de ir para a ata.
 * @param {string} texto
 * @param {!Array<{exibicao: string, completo: string}>} pessoas
 * @param {!Array<string>=} citados Nomes de pessoas que o Gemini disse ter usado (pega os de começo de frase).
 * @return {!Array<string>}
 */
export function nomesAConferir(texto, pessoas, citados = []) {
  // Mesmo tamanho, em minúsculas: as posições no texto não mudam.
  texto = String(texto).replace(RELIGIOSAS, (m) => m.toLowerCase());
  const conhecidos = new Set(pessoas.flatMap((x) => palavras(x.exibicao || '').map((y) => y.n)));
  const ditos = new Set(citados.flatMap((x) => palavras(x).map((y) => y.n)));
  const lista = palavras(texto);
  const suspeita = lista.map((x, k) => {
    if (!maiuscula(x.p) || x.n.length < 2 || conhecidos.has(x.n)) {
      return false;
    }
    const antes = texto.slice(k ? lista[k - 1].f : 0, x.i);
    const comeco = k === 0 || /[.!?…:\n]/.test(antes);
    if (ditos.has(x.n) && !LIGACOES.includes(x.n)) {
      return !COMECOS.has(x.n) || !comeco;
    }
    if (COMUNS.has(x.n) || (x.p.length > 1 && x.p === x.p.toUpperCase())) {
      return false; // palavra comum ou sigla
    }
    if (!comeco) {
      return true;
    }
    // No começo da frase toda palavra tem maiúscula: só se a seguinte também tem ("José Carlos foi…").
    const proxima = lista[k + 1];
    return Boolean(!COMECOS.has(x.n) && proxima && /^\s+$/.test(texto.slice(x.f, proxima.i)) && maiuscula(proxima.p) &&
      !COMUNS.has(proxima.n) && !conhecidos.has(proxima.n));
  });
  const achados = [];
  for (let k = 0; k < lista.length; k++) {
    if (!suspeita[k]) {
      continue;
    }
    let ate = k;
    while (ate + 1 < lista.length && suspeita[ate + 1] && /^\s+$/.test(texto.slice(lista[ate].f, lista[ate + 1].i))) {
      ate++;
    }
    achados.push(texto.slice(lista[k].i, lista[ate].f));
    k = ate;
  }
  return [...new Set(achados)];
}
