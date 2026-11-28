/**
 * @fileoverview Campo de data dd/mm/aaaa (data de nascimento, 28/11/2026): as barras entram sozinhas e o cursor fica
 * onde a pessoa está digitando.
 * - Digitar no meio de uma data completa troca o algarismo seguinte (como sobrescrever): mudar o dia de 28 para 29
 *   não empurra o ano para fora.
 * - Apagar apaga o algarismo antes do cursor, também no meio (28/11/2026: só voltar o cursor parecia que o campo não
 *   deixava editar). Logo depois de uma barra, apaga o algarismo antes dela (senão a barra voltava e nada mudava).
 *   Pelo "beforeinput": no teclado do Android, a tecla Apagar nem sempre chega como tecla.
 * Apagar o dia e digitar outro dá certo: "28/11/1953", apaga 28, digita 15 → "15/11/1953".
 */

/** @param {string} digitos Até 8 algarismos. @return {string} "dd/mm/aaaa" (parcial enquanto digita). */
function formatar(digitos) {
  if (digitos.length > 4) {
    return digitos.slice(0, 2) + '/' + digitos.slice(2, 4) + '/' + digitos.slice(4);
  }
  return digitos.length > 2 ? digitos.slice(0, 2) + '/' + digitos.slice(2) : digitos;
}

/**
 * Onde fica o cursor depois de N algarismos no texto formatado.
 * @param {string} texto
 * @param {number} algarismos
 * @return {number}
 */
function posicaoDepoisDe(texto, algarismos) {
  if (algarismos <= 0) {
    return 0;
  }
  let vistos = 0;
  for (let i = 0; i < texto.length; i++) {
    if (/\d/.test(texto[i]) && ++vistos === algarismos) {
      // Logo antes de uma barra, o cursor pula para depois dela (o próximo algarismo já é do mês ou do ano).
      return texto[i + 1] === '/' ? i + 2 : i + 1;
    }
  }
  return texto.length;
}

/**
 * Onde fica o cursor depois de N algarismos, sem pular a barra seguinte (depois de apagar, o cursor fica onde estava).
 * @param {string} texto
 * @param {number} algarismos
 * @return {number}
 */
function posicaoAntes(texto, algarismos) {
  let vistos = 0;
  for (let i = 0; i < texto.length && vistos < algarismos; i++) {
    if (/\d/.test(texto[i]) && ++vistos === algarismos) {
      return i + 1;
    }
  }
  return algarismos <= 0 ? 0 : texto.length;
}

/**
 * Liga a máscara num campo de texto.
 * @param {?HTMLInputElement} campo
 */
export function ligarCampoData(campo) {
  if (!campo) {
    return;
  }
  campo.addEventListener('beforeinput', (e) => {
    const pos = campo.selectionStart;
    if (e.inputType !== 'deleteContentBackward' || pos !== campo.selectionEnd || pos < 2 ||
        campo.value[pos - 1] !== '/') {
      return; // o navegador apaga como sempre; o "input" abaixo arruma as barras e o cursor
    }
    // Logo depois de uma barra: apaga o algarismo antes dela.
    e.preventDefault();
    const digitos = campo.value.replace(/\D/g, '');
    const antes = campo.value.slice(0, pos - 1).replace(/\D/g, '').length; // algarismos antes da barra
    const sem = digitos.slice(0, antes - 1) + digitos.slice(antes);
    campo.value = formatar(sem);
    const cursor = posicaoAntes(campo.value, antes - 1);
    campo.setSelectionRange(cursor, cursor);
  });
  campo.addEventListener('input', (e) => {
    const apagando = Boolean(e && /^delete/.test(e.inputType || ''));
    const pos = campo.selectionStart === null ? campo.value.length : campo.selectionStart;
    const antesDoCursor = campo.value.slice(0, pos).replace(/\D/g, '').length;
    let digitos = campo.value.replace(/\D/g, '');
    if (digitos.length > 8) {
      // Data completa e um algarismo a mais no meio: sai o que estava logo depois do cursor.
      digitos = digitos.slice(0, antesDoCursor) + digitos.slice(antesDoCursor + 1);
    }
    digitos = digitos.slice(0, 8);
    const novo = formatar(digitos);
    if (novo !== campo.value) {
      campo.value = novo;
    }
    // Digitando, o cursor pula a barra seguinte; apagando, fica onde estava.
    const n = Math.min(antesDoCursor, digitos.length);
    const cursor = Math.min(apagando ? posicaoAntes(novo, n) : posicaoDepoisDe(novo, n), novo.length);
    if (document.activeElement === campo) {
      campo.setSelectionRange(cursor, cursor);
    }
  });
}
