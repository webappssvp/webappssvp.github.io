/**
 * @fileoverview Tela Importar pessoas (#importar). Decisões: mvp/telas/04_importar_pessoas.md e
 * testes/importar_pessoas/privado/tipos_de_dados.md.
 *
 * Da agenda do celular (01/12/2026): a pessoa escolhe os contatos, marca quem entra e dá a cada um o papel, o cargo (só
 * vicentino, só pelo presidente) e, se quiser, o e-mail. O papel segue a permissão de quem importa, como no cadastro:
 * presidente e vice, qualquer um; vicentino e aspirante, só socorridos. O servidor confere de novo.
 * O endereço da agenda (02/12/2026) vai para a ficha (vicentino, aspirante, visitante, benfeitor) ou para a família
 * (assistido, socorrido), "a conferir nos Correios". Dá para não levar: a caixa "Levar o endereço".
 * Cada pessoa é um item da fila (o mesmo do cadastro): sem internet, espera; repetido, o servidor reconhece.
 * Os contatos ficam só na memória e somem ao sair da tela. Por enquanto, só em conferência de teste.
 */

import {pedirConexao, voltar} from './comum.js';
import {definirBarra} from '../componentes/barra_tela.js';
import {avisar} from '../casca.js';
import * as cofre from '../core/cofre.js';
import * as db from '../core/db.js';
import * as sync from '../core/sync.js';
import {nomeDoCargo} from '../core/cargos.js';
import {vibrar} from '../core/preferencias.js';
import {daConferencia, escolherNaAgenda, lerContatos, lerVcf, sugerirExibicao, sugerirExibicoes, temAgenda, textoDoEndereco} from '../core/contatos_agenda.js';
import {ligarEscolhaDeExibicao} from '../componentes/escolher_exibicao.js';
import {lerGuardado} from './pessoa_dados.js';
import {familiaDoAssistido, papeisQuePodeCadastrar} from './pessoa_nova.js';
import {avisoDaFila} from './pessoa_detalhe.js';

/** Não entram no app: não precisam de e-mail. */
const ATENDIDOS = ['AST', 'SOC'];
/**
 * Um de cada. O presidente já existe: é quem cria a conferência. O suporte do CP (e o DEV) importa também o presidente
 * (07/12/2026, etapa 4 do treino): ele prepara a conferência antes de tirar a demonstração.
 */
const CARGOS_DO_PRESIDENTE = ['VCF', 'SCF', 'TCF'];
const CARGOS_DO_SUPORTE = ['PCF', 'VCF', 'SCF', 'TCF'];
/** @type {!Array<string>} Os cargos que quem importa pode dar (definido ao abrir a tela). */
let CARGOS = CARGOS_DO_PRESIDENTE;
const SIGLA_DO_PAPEL = {Vicentino: 'VIC', Aspirante: 'ASP', Assistido: 'AST', Socorrido: 'SOC', Visitante: 'VIS', Benfeitor: 'BEN'};
const MAX_ARQUIVO = 5000000;

const estado = {sessao: null, papeis: [], daCargo: false, todos: '', fichas: [], pessoas: [], celulares: new Map(), emails: new Map(),
  comparou: false, ddd: '11', importando: false};
/** @type {?HTMLElement} */
let areaAtual = null;

const el = (tag, dados, filhos = []) => {
  const e = Object.assign(document.createElement(tag), dados);
  e.append(...filhos);
  return e;
};
const $ = (id) => areaAtual && areaAtual.querySelector('#' + id);
const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
const tel = (n) => (n.length === 11 ? `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}` : `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`);

// Saiu da tela: os contatos somem da memória.
window.addEventListener('hashchange', () => {
  if (location.hash.split('/')[0] !== '#importar') {
    esquecer();
  }
});

function esquecer() {
  Object.assign(estado, {fichas: [], celulares: new Map(), emails: new Map(), pessoas: [], comparou: false, importando: false});
}

/**
 * @param {!HTMLElement} area
 * @param {?Object} sessao sessaoAtual() do barra_conexao.js
 * @return {string|function(): string} Texto para o modo Ouvir.
 */
export function renderizar(area, sessao) {
  if (!sessao) {
    esquecer();
    return pedirConexao(area, 'Importar pessoas');
  }
  if (estado.sessao && estado.sessao.id_conferencia !== sessao.id_conferencia) {
    esquecer();
  }
  const permissoes = (sessao.perfil && sessao.perfil.permissoes) || [];
  areaAtual = area;
  estado.sessao = sessao;
  estado.papeis = papeisQuePodeCadastrar(permissoes);
  estado.daCargo = permissoes.includes('CARGOS_ATRIBUIR');
  CARGOS = sessao.perfil && sessao.perfil.dev === true ? CARGOS_DO_SUPORTE : CARGOS_DO_PRESIDENTE;
  estado.todos = estado.papeis.length === 1 ? estado.papeis[0].sigla : '';
  definirBarra({titulo: 'Importar pessoas', voltar: '#pessoas'});
  const aviso = !estado.papeis.length ? 'Você não pode cadastrar pessoas nesta conferência. Fale com o presidente.' :
    !sessao.perfil || sessao.perfil.teste !== true ? 'Por enquanto, a importação funciona só nas conferências de teste.' : '';
  if (aviso) {
    area.replaceChildren(el('div', {className: 'tela-pessoas tela-detalhe'}, [el('p', {className: 'tela-texto', textContent: aviso})]));
    return aviso;
  }
  montar();
  prepararComparacao().then(() => desenhar()).catch(() => {});
  receberCompartilhados().catch(() => {});
  return () => (estado.fichas.length ? 'Importar pessoas. ' + textoDaConta() :
    'Importar pessoas. Escolha os contatos na agenda do celular. O app só recebe quem você marcar.');
}

/** A parte fixa da tela. */
function montar() {
  const so = estado.papeis.length === 1 ? estado.papeis[0].nome.toLowerCase() : '';
  const escolher = el('button', {type: 'button', id: 'impEscolher', className: 'btn-submit', textContent: 'Escolher contatos na agenda',
    hidden: !temAgenda()});
  escolher.addEventListener('click', daAgenda);
  const arquivo = el('input', {type: 'file', id: 'impArquivo', className: 'form-input', accept: '.vcf,text/vcard,text/x-vcard'});
  arquivo.addEventListener('change', doArquivo);
  areaAtual.replaceChildren(el('div', {className: 'tela-pessoas tela-detalhe'}, [
    el('section', {className: 'md-card detalhe-secao'}, [
      el('h2', {className: 'detalhe-titulo', textContent: 'Da agenda do celular'}),
      el('p', {className: 'tela-texto', textContent: (so ? 'Traga os ' + so + 's que você tem na agenda. ' : '') +
        'O app só recebe os contatos que você marcar, e deles só o nome, o telefone, o e-mail e o endereço.'}),
      escolher,
      el('div', {className: 'form-grupo'}, [
        el('label', {className: 'form-label', htmlFor: 'impArquivo', textContent: temAgenda() ? 'Ou um arquivo de contatos (.vcf)' :
          'Arquivo de contatos (.vcf)'}), arquivo,
        el('p', {className: 'detalhe-nota', textContent: temAgenda() ? 'Para contatos que estão em outro celular.' :
          'Este navegador não abre a agenda. No app Contatos, exporte ou compartilhe os contatos como arquivo e abra aqui.'}),
        // Empresa e cargo (07/12/2026): só vêm no arquivo e no Compartilhar (a agenda do navegador não os dá).
        el('p', {className: 'detalhe-nota', textContent: 'No app Contatos, marque os contatos e toque em Compartilhar → SSVP ' +
          '(com o app instalado). Pelo Compartilhar ou pelo arquivo vêm também a Empresa, que diz a conferência (os de ' +
          'outra conferência ficam de fora), e o Cargo (Presidente, Vice-presidente, Secretário, Tesoureiro).'})]),
      el('p', {className: 'feedback-msg', id: 'impMsg'}),
    ]),
    el('div', {id: 'impResultado'}),
  ]));
  $('impMsg').setAttribute('role', 'status');
}

/** @param {string} texto @param {boolean=} erro */
function mensagem(texto, erro) {
  const m = $('impMsg');
  if (m) {
    m.textContent = texto;
    m.className = 'feedback-msg' + (texto ? (erro ? ' erro' : ' info') : '');
  }
}

/** Quem já está na conferência (no celular e na fila): celular e e-mail, para não cadastrar de novo. */
async function prepararComparacao() {
  const cf = estado.sessao.id_conferencia;
  const [guardadas, fila, aberto] = await Promise.all([db.listar(db.STORES.PESSOAS, cf), sync.itens(), cofre.restaurar(cf)]);
  const pessoas = sync.aplicarFila(guardadas, fila, cf);
  const celulares = new Map();
  const emails = new Map();
  const por = (dados, quem) => {
    const n = String((dados && dados.celular) || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
    if (n) {
      celulares.set(n, quem);
    }
    if (dados && dados.email) {
      emails.set(String(dados.email).toLowerCase().trim(), quem);
    }
  };
  if (aberto) {
    for (const p of pessoas) {
      const d = await lerGuardado(cf, p.id).catch(() => null);
      por(d && d.pessoa, p.nome);
    }
  }
  fila.filter((i) => i.conferencia === cf && i.tipo === 'cadastrar').forEach((i) => i.operacoes.forEach((op) =>
    por(op.dados, (op.dados && op.dados.nome_exibicao) || 'alguém da fila')));
  if (!estado.sessao || estado.sessao.id_conferencia !== cf || location.hash.split('/')[0] !== '#importar') {
    return;
  }
  const eu = [...celulares].find(([, quem]) => quem === estado.sessao.perfil.nome_exibicao);
  Object.assign(estado, {pessoas, celulares, emails, comparou: Boolean(aberto), ddd: eu ? eu[0].slice(0, 2) : '11'});
}

/** Onde o service worker guarda os contatos que chegaram pelo "Compartilhar" do Android (sw.js, 07/12/2026). */
const CACHE_COMPARTILHADO = 'ssvp-compartilhado';
const CHAVE_COMPARTILHADO = './contatos-compartilhados';

/**
 * Contatos compartilhados (07/12/2026): no app Contatos, o suporte marca os contatos e toca em Compartilhar → SSVP. O
 * service worker guarda o arquivo e abre esta tela; aqui ele é lido como um .vcf escolhido, e sai do celular.
 */
async function receberCompartilhados() {
  if (!('caches' in window)) {
    return;
  }
  const cache = await caches.open(CACHE_COMPARTILHADO);
  const r = await cache.match(CHAVE_COMPARTILHADO);
  if (!r) {
    return;
  }
  const texto = await r.text();
  await cache.delete(CHAVE_COMPARTILHADO);
  const contatos = lerVcf(texto);
  if (contatos.length) {
    receber(contatos);
  } else {
    mensagem('Não achei contatos no que foi compartilhado.', true);
  }
}

async function daAgenda() {
  vibrar();
  mensagem('');
  try {
    receber(await escolherNaAgenda());
  } catch (erro) {
    mensagem('Não deu para abrir a agenda. Tente de novo ou use o arquivo de contatos.', true);
  }
}

async function doArquivo(e) {
  const f = e.target.files[0];
  if (!f) {
    return;
  }
  mensagem('');
  if (f.size > MAX_ARQUIVO) {
    mensagem('Arquivo grande demais (mais de 5 MB). Exporte sem as fotos, ou menos contatos.', true);
  } else {
    const contatos = lerVcf(await f.text());
    if (contatos.length) {
      receber(contatos);
    } else {
      mensagem('Não achei contatos neste arquivo.', true);
    }
  }
  e.target.value = '';
}

/** Os contatos escolhidos somam aos que já estavam (quem veio de novo não repete). @param {!Array<!Object>} contatos */
async function receber(contatos) {
  if (!contatos.length) {
    return;
  }
  await prepararComparacao().catch(() => {});
  const chave = (f) => [f.celular, ...f.telefones].filter(Boolean)[0] || f.email || f.escrito;
  const ja = new Set(estado.fichas.map(chave));
  // Empresa = conferência (07/12/2026): quem tem outra conferência na empresa fica de fora; sem empresa, como antes.
  const conf = {nome: (estado.sessao.perfil && estado.sessao.perfil.nome_conferencia) || '', id: estado.sessao.id_conferencia};
  const lidos = lerContatos(contatos, {ddd: estado.ddd});
  const deOutras = lidos.filter((f) => f.empresa && !daConferencia(f.empresa, conf));
  const novas = lidos.filter((f) => !deOutras.includes(f)).map((f) => {
    const sigla = SIGLA_DO_PAPEL[f.papel] || '';
    const quem = [f.celular, ...f.telefones].map((n) => estado.celulares.get(n)).find(Boolean) || (f.email && estado.emails.get(f.email));
    const cargo = estado.daCargo && sigla === 'VIC' && CARGOS.includes(f.cargo) && !donoDoCargo(f.cargo) ? f.cargo : '';
    return {...f, papel: estado.papeis.some((p) => p.sigla === sigla) ? sigla : '', cargo, exibicao: '', jaEsta: quem || '',
      marcada: f.marcada && !quem};
  }).filter((f) => !ja.has(chave(f)));
  estado.fichas = estado.fichas.concat(novas);
  // O primeiro nome; com xará (aqui ou na conferência), também o último. Quem já está não conta.
  const entram = estado.fichas.filter((f) => !f.jaEsta && !f.mudouExibicao);
  sugerirExibicoes(entram.map((f) => (f.soPapel ? '' : f.nome)), estado.pessoas.map((p) => p.nome).concat(estado.fichas
      .filter((f) => f.mudouExibicao).map((f) => f.exibicao))).forEach((x, i) => {
    entram[i].exibicao = x.exibicao;
  });
  umCargoDeCada();
  desenhar();
  if (deOutras.length) {
    mensagem(deOutras.length === 1 ? '1 contato é de outra conferência (campo Empresa) e ficou de fora.' :
      deOutras.length + ' contatos são de outras conferências (campo Empresa) e ficaram de fora.');
  }
  const lista = $('impLista');
  if (lista) {
    lista.scrollIntoView({block: 'start'});
  }
}

const papelDe = (f) => f.papel || estado.todos;
const cargoDe = (f) => (papelDe(f) === 'VIC' ? f.cargo : '');
const entraNoApp = (f) => Boolean(papelDe(f)) && !ATENDIDOS.includes(papelDe(f));
const marcadas = () => estado.fichas.filter((f) => f.marcada);
/** @param {string} sigla @return {?Object} Quem já tem o cargo na conferência. */
const donoDoCargo = (sigla) => estado.pessoas.find((p) => p.cargo === sigla) || null;

function umCargoDeCada(preferido) {
  const donos = {};
  (preferido ? [preferido] : []).concat(estado.fichas).forEach((f) => {
    if (f.cargo && donos[f.cargo] && donos[f.cargo] !== f) {
      f.cargo = '';
    } else if (f.cargo) {
      donos[f.cargo] = f;
    }
  });
}

/** @param {!Object} f @return {string} O que impede de importar ('' se nada). */
function problema(f) {
  if (!papelDe(f)) {
    return 'Escolha o papel.';
  }
  if (!f.nome.trim() || f.soPapel) {
    return 'Escreva o nome da pessoa.';
  }
  if (!f.exibicao.trim()) {
    return 'Escreva o nome de exibição.';
  }
  const igual = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
  if (estado.pessoas.some((p) => igual(p.nome) === igual(f.exibicao)) || marcadas().some((x) => x !== f && igual(x.exibicao) === igual(f.exibicao))) {
    return 'Já há alguém com o nome de exibição "' + f.exibicao + '". Toque em mais uma parte do nome ou escreva outro nome.';
  }
  if (entraNoApp(f) && f.email) {
    if (!/^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]{2,}$/.test(f.email) || /\.(con|cmo|vom)(\.br)?$/.test(f.email)) {
      return 'E-mail com jeito de errado: corrija ou apague.';
    }
    if (estado.emails.has(f.email) || marcadas().some((x) => x !== f && entraNoApp(x) && x.email === f.email)) {
      return 'Este e-mail já é de outra pessoa.';
    }
  }
  return '';
}

/** @return {string} */
function textoDaConta() {
  const sim = marcadas();
  const semEmail = sim.filter((f) => entraNoApp(f) && !f.email).length;
  return plural(sim.length, 'pessoa marcada', 'pessoas marcadas') + '.' + (semEmail ? ' ' +
    plural(semEmail, 'sem e-mail não vai entrar', 'sem e-mail não vão entrar') + ' no app por enquanto.' : '');
}

/** A conta, o botão e os avisos de cada um, sem redesenhar (o cursor não sai do campo). */
function contar() {
  const b = $('impImportar');
  if (!b) {
    return;
  }
  const sim = marcadas();
  const falta = sim.filter((f) => problema(f)).length;
  $('impConta').textContent = textoDaConta();
  b.disabled = !sim.length || falta > 0 || estado.importando;
  b.textContent = estado.importando ? 'Importando…' : !sim.length ? 'Marque quem importar' : falta ? 'Falta conferir ' + plural(falta, 'pessoa', 'pessoas') :
    'Importar ' + plural(sim.length, 'pessoa', 'pessoas');
  estado.fichas.forEach((f, k) => {
    const a = $('impAviso' + k);
    if (a) {
      a.textContent = f.marcada ? (problema(f) ? '⚠️ ' + problema(f) : entraNoApp(f) && !f.email ? '✉️ Sem e-mail: não consegue entrar no app.' : '') : '';
    }
  });
}

function seletor(rotulo, opcoes, valor, aoMudar) {
  const s = el('select', {className: 'form-select'});
  s.setAttribute('aria-label', rotulo);
  opcoes.forEach(([v, texto, desligada]) => s.append(Object.assign(new Option(texto, v), {disabled: Boolean(desligada)})));
  s.value = valor;
  s.addEventListener('change', () => aoMudar(s.value));
  return s;
}

/** @param {!Object} f @param {number} k @return {!HTMLElement} */
function item(f, k) {
  const quem = f.nome || 'contato sem nome';
  const caixa = el('input', {type: 'checkbox', checked: f.marcada, disabled: Boolean(f.jaEsta)});
  caixa.setAttribute('aria-label', 'Importar ' + quem);
  caixa.addEventListener('change', () => {
    f.marcada = caixa.checked;
    desenhar(k, 'input');
  });
  const d = el('div', {}, [el('strong', {textContent: f.exibicao || f.nome || '(sem nome)'})]);
  const nota = (t) => d.append(el('span', {className: 'detalhe-nota', textContent: t}));
  if (f.nome && f.nome !== f.exibicao) {
    nota(f.nome);
  }
  nota([f.celular, ...f.telefones].filter(Boolean).map(tel).join(' · ') || 'sem telefone');
  if (f.endereco && !f.marcada) {
    nota('🏠 ' + textoDoEndereco(f.endereco));
  }
  if (f.jaEsta) {
    nota('Já está na conferência: ' + f.jaEsta + '.');
  }
  if (f.marcada) {
    // Nome de exibição tocando nas partes do nome (10/12/2026, js/componentes/escolher_exibicao.js), sempre à mostra.
    const exibicao = el('input', {className: 'form-input', value: f.exibicao, maxLength: 60, autocomplete: 'off', id: 'impExib' + k});
    const grupoExib = el('label', {className: 'form-label', textContent: 'Outro nome (um apelido, por exemplo)'}, [exibicao]);
    d.append(grupoExib);
    const titulo = d.querySelector('strong');
    f.escolha = ligarEscolhaDeExibicao(exibicao, {nome: f.soPapel ? '' : f.nome, aoMudar: (v, como) => {
      f.exibicao = v;
      f.mudouExibicao = como === 'toque' || v.trim() !== '';
      titulo.textContent = v.trim() || f.nome || '(sem nome)';
      contar();
    }});
    const campos = el('div', {className: 'imp-campos'});
    if (estado.papeis.length > 1) {
      campos.append(seletor('Papel de ' + quem, [['', 'Papel…']].concat(estado.papeis.map((p) => [p.sigla, p.nome])), papelDe(f), (v) => {
        f.papel = v;
        f.cargo = v === 'VIC' ? f.cargo : '';
        desenhar(k, 'select');
      }));
    }
    if (estado.daCargo && papelDe(f) === 'VIC') {
      campos.append(seletor('Cargo de ' + quem, [['', 'Sem cargo']].concat(CARGOS.map((c) => {
        const dono = donoDoCargo(c);
        return [c, nomeDoCargo(c) + (dono ? ': ' + dono.nome : ''), dono];
      })), f.cargo, (v) => {
        f.cargo = v;
        umCargoDeCada(f);
        desenhar(k, 'select + select');
      }));
    }
    d.append(campos);
    if (f.endereco) {
      const leva = el('input', {type: 'checkbox', checked: f.levarEndereco !== false});
      leva.addEventListener('change', () => {
        f.levarEndereco = leva.checked;
      });
      d.append(el('label', {className: 'imp-endereco'}, [leva, el('span', {textContent: '🏠 ' + textoDoEndereco(f.endereco) +
        (ATENDIDOS.includes(papelDe(f)) ? ' (da família)' : '')})]));
    }
    if (entraNoApp(f)) {
      const email = el('input', {type: 'email', className: 'form-input', value: f.email, placeholder: 'E-mail (opcional)', autocomplete: 'off', maxLength: 200});
      email.setAttribute('aria-label', 'E-mail de ' + quem);
      email.setAttribute('autocapitalize', 'none');
      email.addEventListener('input', () => {
        f.email = email.value.trim().toLowerCase();
        contar();
      });
      d.append(email);
    }
    const campo = (rotulo, valor, max, aoMudar) => {
      const i = el('input', {className: 'form-input', value: valor, maxLength: max, autocomplete: 'off'});
      i.addEventListener('input', () => {
        aoMudar(i.value.replace(/\s+/g, ' '));
        contar();
      });
      return el('label', {className: 'form-label', textContent: rotulo}, [i]);
    };
    d.append(el('details', {open: Boolean(f.corrigindo) || !f.nome || Boolean(f.soPapel)}, [el('summary', {textContent: 'Corrigir o nome completo'}),
      campo('Nome completo', f.soPapel ? '' : f.nome, 200, (v) => {
        f.nome = v;
        f.soPapel = false;
        f.corrigindo = true;
        if (!f.mudouExibicao) {
          f.exibicao = sugerirExibicao(v);
        }
        f.escolha.definirNome(v, f.mudouExibicao ? null : f.exibicao);
      })]));
  }
  const aviso = el('span', {className: 'imp-aviso', id: 'impAviso' + k});
  aviso.setAttribute('role', 'status');
  d.append(aviso);
  f.avisos.filter((a) => !/escreva o nome|Sem nome de pessoa/.test(a)).forEach((a) => nota('⚠️ ' + a));
  return el('li', {className: 'imp-item'}, [el('label', {className: 'imp-marca'}, [caixa]), d]);
}

/** @param {number=} foco Contato que mudou, para o foco não se perder. @param {string=} onde */
function desenhar(foco, onde) {
  const r = $('impResultado');
  if (!r) {
    return;
  }
  if (!estado.fichas.length) {
    r.replaceChildren();
    return;
  }
  const partes = [el('h2', {className: 'detalhe-titulo', textContent: 'Quem importar (' + estado.fichas.length + ')'})];
  if (!estado.comparou) {
    partes.push(el('p', {className: 'detalhe-nota', textContent: '⚠️ Os dados guardados estão trancados: não dá para saber quem já está ' +
      'na conferência. Abra uma pessoa, digite a sua senha e volte aqui.'}));
  }
  if (estado.papeis.length > 1) {
    partes.push(el('div', {className: 'form-grupo'}, [el('label', {className: 'form-label', htmlFor: 'impTodos', textContent: 'Todos são'}),
      Object.assign(seletor('Todos são', [['', 'Escolher um por um']].concat(estado.papeis.map((p) => [p.sigla, p.nome])), estado.todos, (v) => {
        estado.todos = v;
        desenhar();
      }), {id: 'impTodos'})]));
  }
  const importar = el('button', {type: 'button', id: 'impImportar', className: 'btn-submit'});
  importar.addEventListener('click', importarMarcadas);
  const conta = el('p', {className: 'detalhe-nota', id: 'impConta'});
  conta.setAttribute('role', 'status');
  r.replaceChildren(el('section', {className: 'md-card detalhe-secao'}, partes.concat([
    el('ul', {className: 'imp-lista', id: 'impLista'}, estado.fichas.map(item)),
    el('div', {className: 'imp-rodape'}, [conta, importar])])));
  contar();
  if (foco !== undefined) {
    const alvo = $('impLista').children[foco].querySelector(onde);
    if (alvo) {
      alvo.focus({preventScroll: true});
    }
  }
}

/** @param {!Object} f @return {!Object} O item da fila: o mesmo do cadastro de uma pessoa. */
function itemDaFila(f) {
  const hoje = new Date().toISOString().slice(0, 10);
  const papel = papelDe(f);
  const id = sync.novoProvisorio();
  const exibicao = f.exibicao.trim();
  const dados = {nome_exibicao: exibicao, nome: f.nome.trim(), celular: f.celular || f.telefones[0] || ''};
  // O endereço da agenda, só com o que veio, "a conferir nos Correios".
  let endereco = null;
  if (f.endereco && f.levarEndereco !== false) {
    endereco = {endereco_conferido: 'NÃO'};
    Object.keys(f.endereco).filter((c) => f.endereco[c]).forEach((c) => {
      endereco[c] = f.endereco[c];
    });
  }
  let operacoes;
  if (papel === 'SOC') {
    // completar_depois (20/12/2026): da agenda, o endereço vem incompleto; a planilha aceita sem rua, número e bairro
    operacoes = [{acao: 'cadastrar_socorrido', temp_uuid: id, dados, endereco: endereco || {}, completar_depois: true}];
  } else {
    if (entraNoApp(f) && f.email) {
      dados.email = f.email;
    }
    operacoes = [{acao: 'cadastrar_pessoa', temp_uuid: id, id_papel: papel, dados, ...(endereco && papel !== 'AST' ? {endereco} : {})}];
    if (papel === 'AST') {
      // uma família de uma pessoa, que se completa depois (completar_depois: sem exigir rua, número e bairro)
      operacoes.push(...familiaDoAssistido(id, exibicao, endereco).map((op) => (op.aba === 'familias' ?
        {...op, completar_depois: true} : op)));
    }
    if (estado.daCargo && cargoDe(f)) {
      operacoes.push({acao: 'inserir', aba: 'pessoas_cargos', dados: {id_pessoa: id, id_cargo: cargoDe(f), data_inicio: hoje}});
    }
  }
  return {conferencia: estado.sessao.id_conferencia, url_api: estado.sessao.url_api, tipo: 'cadastrar', descricao: 'Cadastro de ' + exibicao,
    id_pessoa: id, operacoes, efeito: {id, novo: {nome: exibicao, papeis: [papel], ...(cargoDe(f) ? {cargo: cargoDe(f)} : {})}}};
}

async function importarMarcadas() {
  const sim = marcadas();
  if (estado.importando || !sim.length || sim.some((f) => problema(f))) {
    return;
  }
  if (!confirm('Importar ' + plural(sim.length, 'pessoa', 'pessoas') + '? Confirme que elas sabem que os dados delas vão para o app ' +
    'da conferência.')) {
    return;
  }
  estado.importando = true; // dois toques não importam duas vezes
  contar();
  let n = 0;
  for (const f of sim) {
    try {
      await sync.enfileirar(itemDaFila(f));
    } catch (erro) {
      // As que entraram saem da lista: tentar de novo não repete.
      estado.importando = false;
      await prepararComparacao().catch(() => {});
      desenhar();
      mensagem('Importei ' + n + ' e parei: não deu para guardar no celular (' + erro.message + '). As outras continuam marcadas.', true);
      return;
    }
    n++;
    estado.fichas = estado.fichas.filter((x) => x !== f);
  }
  esquecer();
  voltar('#pessoas');
  avisar(avisoDaFila(plural(n, 'pessoa importada.', 'pessoas importadas.')));
}
