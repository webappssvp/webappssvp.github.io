/**
 * @fileoverview Lembrete da visita guardada para transcrever depois (01/12/2026, UX de visitas, etapa 3).
 *
 * "Guardar para amanhã" e "Transcrever amanhã" anotam a família e o dia (sem nome: o rascunho fica cifrado). No dia
 * seguinte, ao abrir o app na mesma conferência, uma faixa lembra e leva à visita. Some quando a visita é transcrita,
 * salva, descartada ou excluída.
 */

import * as db from '../core/db.js';
import {vibrar} from '../core/preferencias.js';

const CHAVE = 'visitas_para_depois';

/** @return {string} Hoje, "AAAA-MM-DD". */
function hoje() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

const ler = async () => (await db.lerConfig(CHAVE)) || [];

/** @param {string} cf @param {string} id Id da família. */
export async function lembrarDepois(cf, id) {
  const outras = (await ler()).filter((x) => !(x.cf === cf && x.id === id));
  await db.salvarConfig(CHAVE, outras.concat({cf, id, dia: hoje()}));
}

/** @param {string} cf @param {string} id */
export async function esquecerLembrete(cf, id) {
  const lista = await ler();
  const ficam = lista.filter((x) => !(x.cf === cf && x.id === id));
  if (ficam.length !== lista.length) {
    await db.salvarConfig(CHAVE, ficam);
  }
}

/**
 * Ao abrir o app: mostra a faixa, se há visita guardada num dia anterior.
 * @param {string} cf Conferência escolhida.
 * @param {function(string): !Promise<boolean>} existe A visita em andamento desta família ainda está no celular.
 */
export async function mostrarLembrete(cf, existe) {
  const antigas = (await ler()).filter((x) => x.cf === cf && x.dia < hoje());
  const vivas = [];
  for (const x of antigas) {
    if (await existe(x.id)) {
      vivas.push(x);
    } else {
      await esquecerLembrete(cf, x.id);
    }
  }
  if (!vivas.length || document.getElementById('lembreteVisita')) {
    return;
  }
  const n = vivas.length;
  const faixa = document.createElement('div');
  faixa.id = 'lembreteVisita';
  faixa.className = 'lembrete-visita';
  faixa.setAttribute('role', 'status');
  faixa.innerHTML = `<p>${n === 1 ? 'Há uma visita guardada' : 'Há ' + n + ' visitas guardadas'}, com áudio para transcrever.</p>
    <div><button type="button" class="btn-submit" data-lembrete="abrir">Abrir</button>
    <button type="button" class="btn-secundario" data-lembrete="depois">Depois</button></div>`;
  faixa.addEventListener('click', (e) => {
    const b = e.target.closest('[data-lembrete]');
    if (!b) {
      return;
    }
    vibrar();
    faixa.remove();
    if (b.dataset.lembrete === 'abrir') {
      location.hash = n === 1 ? '#visita/' + encodeURIComponent(vivas[0].id) : '#visitas';
    }
  });
  document.body.appendChild(faixa);
}
