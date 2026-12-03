/**
 * @fileoverview Perguntas para conversar na visita (proposta C da TCC, 02/12/2026; dev_local/TCC/10_tcc_no_webapp.md).
 * Inspiradas no questionamento socrático, mas viradas em perguntas abertas de escuta e de esperança: nenhuma desafia
 * crenças nem procura diagnóstico. O vicentino é amigo, não terapeuta. Os textos são nossos e ainda não foram revisados
 * por profissionais de saúde mental: o aviso AVISO_PERGUNTAS aparece junto, até essa revisão.
 */

/** Aviso fixo (decisão de 02/12/2026): sai quando um profissional revisar os textos. */
export const AVISO_PERGUNTAS = 'Estas perguntas foram escritas por vicentinos e ainda não foram revisadas por ' +
  'profissionais de saúde mental. São só sugestões para conversar.';

/** Perguntas para qualquer visita, na ordem da conversa. */
export const PERGUNTAS_GERAIS = [
  {momento: 'Chegada', texto: 'Como foi a semana de vocês?'},
  {momento: 'Entender', texto: 'O que está mais pesado agora?'},
  {momento: 'Recursos', texto: 'Teve alguma vez em que isso foi um pouco melhor? O que ajudou?'},
  {momento: 'Recursos', texto: 'Quem mais pode dar uma mão?'},
  {momento: 'Próximo passo', texto: 'Qual seria um passo pequeno que dá para fazer até a próxima visita?'},
  {momento: 'Confiança', texto: 'De 1 a 5, quanto vocês acham que conseguem? O que faria virar um número maior?'},
  {momento: 'Fechamento', texto: 'O que ficou de bom desta conversa?'},
];

/** Perguntas por domínio da OMS (as mesmas chaves de DOMINIOS_OMS), para quando o rostinho ficou baixo. */
export const PERGUNTAS_POR_DOMINIO = {
  fisico: ['Como anda a saúde de vocês? Tem conseguido ir ao posto quando precisa?',
    'Tem alguma coisa do dia a dia que ficou mais difícil por causa da saúde?'],
  psicologico: ['Teve algum momento bom nos últimos dias?',
    'Tem alguém com quem vocês conversam quando fica difícil?'],
  independencia: ['O que vocês conseguem fazer sozinhos, e onde uma mão ajudaria?',
    'Tem algum documento ou serviço travando a vida de vocês?'],
  relacoes: ['Quem está por perto quando vocês precisam?',
    'Tem algum parente, vizinho ou grupo da comunidade que poderia ajudar?'],
  ambiente: ['Como está a casa? Tem alguma coisa preocupando, como água, luz ou segurança?',
    'No bairro, o que ajuda e o que atrapalha?'],
  espiritual: ['O que tem dado força para vocês seguirem?',
    'Se quiserem, podemos rezar juntos por alguma intenção.'],
};

/**
 * O domínio a olhar primeiro: o de rostinho mais baixo na avaliação dada (3, "mais ou menos", ou menos). Empate: a
 * ordem dos domínios.
 * @param {!Object<string, number>} oms {dominio: 1 a 5} da última visita avaliada.
 * @param {!Array<string>} dominios A ordem (DOMINIOS_OMS).
 * @return {string} o domínio, ou '' se nenhum ficou baixo.
 */
export function dominioMaisBaixo(oms, dominios) {
  let melhor = '';
  dominios.forEach((c) => {
    const n = Number((oms || {})[c]);
    if (n >= 1 && n <= 3 && (!melhor || n < oms[melhor])) {
      melhor = c;
    }
  });
  return melhor;
}

/**
 * As perguntas sugeridas para esta visita: as do domínio mais baixo e, depois, "Qual seria um passo pequeno…". Sem
 * domínio baixo (ou sem avaliação), a chegada, o mais pesado e o passo pequeno.
 * @param {string} dominio de dominioMaisBaixo
 * @return {!Array<string>} até 3 perguntas
 */
export function perguntasSugeridas(dominio) {
  const passo = PERGUNTAS_GERAIS.find((p) => p.momento === 'Próximo passo').texto;
  if (dominio && PERGUNTAS_POR_DOMINIO[dominio]) {
    return PERGUNTAS_POR_DOMINIO[dominio].concat([passo]);
  }
  return [PERGUNTAS_GERAIS[0].texto, PERGUNTAS_GERAIS[1].texto, passo];
}
