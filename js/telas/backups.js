/**
 * @fileoverview Tela "Backups" (#backups; 09/12/2026, seção 4.1 de dev_local/backup_dos_dados.md).
 *
 * - Quem vê: o presidente da conferência (PCF) e o suporte (perfil.dev). No menu, logo depois de Visitas.
 * - Mostra que os dados estão guardados: quando foi o último backup, quantos estão guardados e por que cada um fica
 *   (os mais recentes, o da semana, o do mês), e se algo mudou depois do último.
 * - Só leitura, com internet (rota backups_da_conferencia, Backup.gs). Nenhum link do Drive chega ao app.
 * - Depois (4.2 a 4.4): versões anteriores de uma ficha, marcos com nome e o pedido de volta da conferência.
 */

import {esc, pedirConexao} from './comum.js';
import {definirBarra} from '../componentes/barra_tela.js';
import {chamarComSessao} from '../componentes/barra_conexao.js';
import {siglaDoCargo} from '../core/cargos.js';
import {CARD_BAIXANDO} from '../componentes/carregando.js';

/** Cargos que veem a tela (o mesmo de Backup.gs). */
const CARGOS_QUE_VEEM = ['PCF'];

/** @param {?Object} sessao @return {boolean} */
export function podeVer(sessao) {
  const perfil = (sessao && sessao.perfil) || {};
  return Boolean(perfil.dev) || (perfil.cargos || []).some((c) => CARGOS_QUE_VEEM.includes(siglaDoCargo(c)));
}

/** @param {number} n @param {string} um @param {string} varios @return {string} */
const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);

/** @param {!Date} d @return {string} aaaa-mm-dd no fuso do celular. */
function diaLocal(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

/**
 * "2026-12-09 14:30" → "hoje, às 14:30", "ontem, às 03:00" ou "05/12/2026, às 03:00".
 * @param {string} quando
 * @return {string}
 */
export function textoDoQuando(quando) {
  const dia = quando.slice(0, 10);
  const hora = quando.slice(11, 16);
  const hoje = new Date();
  const ontem = new Date(hoje.getTime() - 86400000);
  const nome = dia === diaLocal(hoje) ? 'hoje' : dia === diaLocal(ontem) ? 'ontem' :
    dia.slice(8, 10) + '/' + dia.slice(5, 7) + '/' + dia.slice(0, 4);
  return nome + ', às ' + hora;
}

/**
 * @param {!Array<string>} motivos 'recente', 'semana', 'mes'
 * @param {{diarias: number}} tempos
 * @return {string}
 */
function textoDosMotivos(motivos, tempos) {
  if (!motivos.length) {
    return 'Sai no próximo backup.';
  }
  const partes = motivos.map((m) => ({
    recente: tempos.diarias === 1 ? 'o mais recente' : 'um dos ' + tempos.diarias + ' mais recentes',
    semana: 'o da semana',
    mes: 'o do mês',
  }[m])).filter(Boolean);
  const texto = partes.length > 1 ? partes.slice(0, -1).join(', ') + ' e ' + partes[partes.length - 1] : partes[0];
  return texto.charAt(0).toUpperCase() + texto.slice(1) + '.';
}

/**
 * @param {{diarias: number, semanais: number, mensais: number}} t
 * @return {string} Ex.: "Ficam guardados os 7 backups mais recentes, um de cada uma das últimas 4 semanas e um de cada
 *     um dos últimos 12 meses."
 */
export function textoDaGuarda(t) {
  const partes = [t.diarias === 1 ? 'o backup mais recente' : 'os ' + t.diarias + ' backups mais recentes'];
  if (t.semanais) {
    partes.push(t.semanais === 1 ? 'um da última semana' : 'um de cada uma das últimas ' + t.semanais + ' semanas');
  }
  if (t.mensais) {
    partes.push(t.mensais === 1 ? 'um do último mês' : 'um de cada um dos últimos ' + t.mensais + ' meses');
  }
  const lista = partes.length > 1 ? partes.slice(0, -1).join(', ') + ' e ' + partes[partes.length - 1] : partes[0];
  return (t.diarias === 1 && partes.length === 1 ? 'Fica guardado ' : 'Ficam guardados ') + lista + '.';
}

/**
 * @param {!HTMLElement} area
 * @param {?Object} sessao
 * @return {string|function(): string} Texto para o modo Ouvir.
 */
export function renderizar(area, sessao) {
  if (!sessao) {
    return pedirConexao(area, 'Backups');
  }
  definirBarra({titulo: 'Backups'});
  if (!podeVer(sessao)) {
    area.innerHTML = `<div class="tela-pessoas tela-detalhe"><p class="tela-texto">Só o presidente da conferência e o
      suporte veem os backups.</p></div>`;
    return 'Só o presidente da conferência e o suporte veem os backups.';
  }
  area.innerHTML = `<div class="tela-pessoas tela-detalhe"><p class="tela-texto" role="status">Buscando os backups${CARD_BAIXANDO}</p></div>`;
  let falado = 'Backups. Buscando os backups da conferência.';
  carregar(area).then((t) => {
    falado = t;
  });
  return () => falado;
}

/**
 * @param {!HTMLElement} area
 * @return {!Promise<string>} O texto para o modo Ouvir.
 */
async function carregar(area) {
  if (!navigator.onLine) {
    const texto = 'Sem internet agora. Os backups ficam no Conselho Central: abra esta tela quando a internet voltar.';
    area.innerHTML = `<div class="tela-pessoas tela-detalhe"><p class="tela-texto">${esc(texto)}</p></div>`;
    return texto;
  }
  try {
    const r = await chamarComSessao('backups_da_conferencia', {});
    return desenhar(area, r);
  } catch (erro) {
    area.innerHTML = `<div class="tela-pessoas tela-detalhe"><p class="feedback-msg erro" role="alert">${esc(erro.message)}</p></div>`;
    return erro.message;
  }
}

/**
 * @param {!HTMLElement} area
 * @param {{copias: !Array<{quando: string, motivos: !Array<string>}>, mudou_depois: boolean, ligada: boolean,
 *     hora: number, tempos: {diarias: number, semanais: number, mensais: number},
 *     ultima_rodada: ?{falhou_aqui: boolean}}} r
 * @return {string} O texto para o modo Ouvir.
 */
function desenhar(area, r) {
  const copias = r.copias || [];
  const t = r.tempos || {diarias: 7, semanais: 4, mensais: 12};
  const avisos = [];
  let resumo;
  if (copias.length) {
    const antiga = copias[copias.length - 1].quando;
    resumo = 'Último backup: ' + textoDoQuando(copias[0].quando) + '. ' +
      (copias.length === 1 ? 'É o único guardado até agora.' :
        plural(copias.length, 'backup guardado', 'backups guardados') + ', o mais antigo de ' +
        textoDoQuando(antiga).replace(/, às .*/, '') + '.');
    avisos.push(r.mudou_depois ?
      'Houve mudanças depois do último backup. Elas entram no próximo, por volta das ' + r.hora + ' h.' :
      'Nada mudou depois do último backup: ele tem os dados de agora.');
  } else {
    resumo = 'Esta conferência ainda não tem backup.';
    avisos.push('O primeiro sai por volta das ' + r.hora + ' h.');
  }
  if (!r.ligada) {
    avisos.push('O backup automático está desligado neste Conselho Central. Avise o suporte.');
  }
  if (r.ultima_rodada && r.ultima_rodada.falhou_aqui) {
    avisos.push('O último backup desta conferência deu erro. Avise o suporte.');
  }
  const problema = !r.ligada || (r.ultima_rodada && r.ultima_rodada.falhou_aqui);
  area.innerHTML = `
    <div class="tela-pessoas tela-detalhe tela-backups">
      <section class="md-card detalhe-secao">
        <h2 class="detalhe-titulo">${copias.length && !problema ? '✅ Os dados estão guardados' : 'Backups da conferência'}</h2>
        <p class="tela-texto">${esc(resumo)}</p>
        ${avisos.map((a) => `<p class="detalhe-nota">${esc(a)}</p>`).join('')}
      </section>
      ${copias.length ? `<section class="md-card detalhe-secao">
        <h2 class="detalhe-titulo">Backups guardados</h2>
        <dl class="dados-fixos">
          ${copias.map((c) => `<dt>${esc(textoDoQuando(c.quando))}</dt><dd>${esc(textoDosMotivos(c.motivos || [], t))}</dd>`).join('')}
        </dl>
      </section>` : ''}
      <section class="md-card detalhe-secao">
        <h2 class="detalhe-titulo">Como funciona</h2>
        <p class="detalhe-nota">Todo dia, por volta das ${esc(String(r.hora))} h, o Conselho Central faz uma cópia da
          planilha da conferência, se algo mudou desde a última.</p>
        <p class="detalhe-nota">${esc(textoDaGuarda(t))} Os mais antigos são apagados sozinhos.</p>
        <p class="detalhe-nota">Os backups ficam no Google Drive do Conselho Central, e só ele os abre. Se precisar trazer
          de volta algum dado, fale com o suporte.</p>
      </section>
    </div>`;
  return 'Backups. ' + resumo + ' ' + avisos.join(' ');
}
