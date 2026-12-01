/**
 * @fileoverview Várias listas num pedido só (rota "listar_varias", script do CC 0.16.0; 30/11/2026).
 *
 * Ao entrar, o app fazia 17 pedidos, e cada um abria a planilha e conferia a sessão. Com a rota, são dois: as listas
 * (pessoas e famílias) e os dados completos. O servidor confere a permissão de cada lista, como no "listar".
 * Com um script antigo (sem a rota), ou se a resposta junta não servir, pede uma a uma, como antes.
 */

/** Juntas, as listas demoram mais que uma só (se passar de 8 s, o api_cc.js manda outro pedido igual). */
const ESPERA_VARIAS_MS = 40000;

/** O script deste CC não tem a rota (até fechar o app). */
let semRota = false;

/**
 * @param {function(string, !Object): !Promise<!Object>} chamar (acao, dados)
 * @param {!Array<!Object>} pedidos {aba, filtros?, desde?, decifrar?}
 * @return {!Promise<!Array<!Object>>} Para cada pedido, a resposta do "listar", ou {erro} se ele foi recusado.
 */
async function buscar(chamar, pedidos) {
  if (!semRota) {
    try {
      const r = await chamar('listar_varias', {pedidos, _esperaMs: ESPERA_VARIAS_MS});
      if (Array.isArray(r.respostas) && r.respostas.length === pedidos.length) {
        return r.respostas.map((x) => {
          if (x && x.status === 'success') {
            return x;
          }
          const erro = new Error((x && x.mensagem) || 'Não deu para buscar a lista.');
          erro.codigo = (x && x.codigo) || '';
          return {erro};
        });
      }
    } catch (erro) {
      if (erro.codigo === 'ACAO_INVALIDA') {
        semRota = true;
      } else if (erro.codigo !== 'RESPOSTA_INVALIDA') {
        throw erro;
      }
    }
  }
  return Promise.all(pedidos.map((p) => chamar('listar', p).catch((erro) => ({erro}))));
}

/** @param {!Array<!Object>} respostas @return {!Array<!Object>} Como o Promise.all: um erro vale por todos. */
function semErros(respostas) {
  const ruim = respostas.find((r) => r.erro);
  if (ruim) {
    throw ruim.erro;
  }
  return respostas;
}

/**
 * @param {function(string, !Object): !Promise<!Object>} chamar
 * @param {!Array<!Object>} pedidos
 * @return {!Promise<!Array<!Object>>} As respostas, na ordem. Rejeita se alguma foi recusada.
 */
export async function listarVarias(chamar, pedidos) {
  return semErros(await buscar(chamar, pedidos));
}

/** Quanto o primeiro a pedir espera pelos outros. */
const ESPERA_GRUPO_MS = 300;

/**
 * Junta num pedido só as listas de quem pede ao mesmo tempo (Pessoas e Famílias ao abrir a tela Pessoas). Quem falha
 * não derruba o outro. Se o outro não pedir, vai sozinho depois de uma espera curta.
 * @param {function(string, !Object): !Promise<!Object>} chamar
 * @param {number} quantos Quantos vão pedir.
 * @return {function(!Array<!Object>): !Promise<!Array<!Object>>}
 */
export function pedirJunto(chamar, quantos) {
  let esperando = [];
  let relogio = 0;
  const enviar = async () => {
    clearTimeout(relogio);
    const grupo = esperando;
    esperando = [];
    try {
      const respostas = await buscar(chamar, grupo.flatMap((g) => g.pedidos));
      let i = 0;
      grupo.forEach((g) => {
        const minhas = respostas.slice(i, i += g.pedidos.length);
        try {
          g.ok(semErros(minhas));
        } catch (erro) {
          g.falhar(erro);
        }
      });
    } catch (erro) {
      grupo.forEach((g) => g.falhar(erro));
    }
  };
  return (pedidos) => new Promise((ok, falhar) => {
    esperando.push({pedidos, ok, falhar});
    if (esperando.length >= quantos) {
      enviar();
    } else {
      clearTimeout(relogio);
      relogio = setTimeout(enviar, ESPERA_GRUPO_MS);
    }
  });
}
