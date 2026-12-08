/**
 * @fileoverview Contatos da agenda do celular → pessoas para importar (01/12/2026; veio do T1 e do T2, em
 * testes/importar_pessoas). Sem rede: nada sai do aparelho por aqui.
 *
 * - Escolher na agenda (Contact Picker, Chrome no Android): o app só recebe quem a pessoa marcou, e só nome, telefone e
 *   e-mail.
 * - Arquivo de contatos (.vcf; iPhone e Android): foto, anotações, aniversário, endereço e empresa nem são olhados.
 * - "Zé Vicentino", "Ana Benfeitora": as palavras sugerem o papel e saem do nome. É só sugestão.
 */

const PARTICULAS = ['de', 'da', 'do', 'das', 'dos', 'e', 'di', 'del'];
const DDDS = new Set(('11 12 13 14 15 16 17 18 19 21 22 24 27 28 31 32 33 34 35 37 38 41 42 43 44 45 46 47 48 49 51 53 54 55 ' +
  '61 62 63 64 65 66 67 68 69 71 73 74 75 77 79 81 82 83 84 85 86 87 88 89 91 92 93 94 95 96 97 98 99').split(' '));

const semAcento = (t) => String(t).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const limpo = (t) => String(t || '').replace(/\s+/g, ' ').trim();

/** "MARIA DA SILVA" ou "maria da silva" → "Maria da Silva". Com maiúsculas e minúsculas, fica como veio. @return {string} */
export function arrumarNome(t) {
  const nome = limpo(t).replace(/^[\s\-–—•*·.,:]+|[\s\-–—•*·,:;]+$/g, '');
  if (nome !== nome.toUpperCase() && nome !== nome.toLowerCase()) {
    return nome;
  }
  return nome.toLowerCase().split(' ').map((p, i) => (i && PARTICULAS.includes(p) ? p :
    p.replace(/(^|[-'’])(\p{L})/gu, (_, a, l) => a + l.toUpperCase()))).join(' ');
}

const partesDoNome = (nome) => limpo(nome).split(' ').filter((x) => x && !PARTICULAS.includes(x.toLowerCase()));

/** O nome de exibição costuma ser o primeiro nome (01/12/2026). @param {string} nome @return {string} */
export const sugerirExibicao = (nome) => partesDoNome(nome)[0] || '';

/**
 * Nomes de exibição de um grupo: o primeiro nome e, se dois ficariam iguais, com o último ("Maria Silva"). Quem já está na
 * conferência não muda.
 * @param {!Array<string>} nomes
 * @param {!Array<string>=} ocupados Nomes de exibição que já existem.
 * @return {!Array<{exibicao: string, repetido: boolean}>} repetido: nem com o último nome deixou de ser igual a outro.
 */
export function sugerirExibicoes(nomes, ocupados = []) {
  const contar = (lista) => {
    const n = new Map();
    lista.filter(Boolean).forEach((x) => n.set(semAcento(x), (n.get(semAcento(x)) || 0) + 1));
    return n;
  };
  const primeiros = nomes.map(sugerirExibicao);
  const vezes = contar(primeiros.concat(ocupados));
  const saida = nomes.map((nome, i) => {
    const p = partesDoNome(nome);
    return vezes.get(semAcento(primeiros[i])) > 1 && p.length > 1 ? p[0] + ' ' + p[p.length - 1] : primeiros[i];
  });
  const finais = contar(saida.concat(ocupados));
  return saida.map((exibicao) => ({exibicao, repetido: Boolean(exibicao) && finais.get(semAcento(exibicao)) > 1}));
}

/** @param {string} parte @param {string} ddd @return {?{numero: string, semDdd: boolean}} */
export function lerTelefone(parte, ddd) {
  let d = parte.replace(/\D/g, '');
  if (/^55\d{10,11}$/.test(d)) {
    d = d.slice(2);
  }
  d = d.replace(/^0(?=\d{10,11}$)/, '');
  if (/^(9\d{8}|[2-9]\d{7})$/.test(d)) {
    return {numero: ddd + d, semDdd: true};
  }
  return DDDS.has(d.slice(0, 2)) && /^\d{2}(9\d{8}|[2-9]\d{7})$/.test(d) ? {numero: d, semDdd: false} : null;
}

const SUGERE = [
  ['Aspirante', /^aspirantes?$/], ['Socorrido', /^socorrid[oa]s?$/], ['Benfeitor', /^(benfeitora?|benfeitores|benf|doadora?|doadores)$/],
  ['Assistido', /^(assistid[oa]s?|cestas?|ast)$/], ['Vicentino', /^(vicentin[oa]s?|vic|ssvp|confrade|consocia|cf|csc|cfd|conf)$/],
];
const CARGOS = [['VCF', /^vice(-?presidente)?$/], ['PCF', /^(presidente|pres)$/], ['SCF', /^(secretari[oa]|sec)$/], ['TCF', /^(tesoureir[oa]|tes)$/]];
/** Palavras que acompanham as de cima e saem junto ("cesta básica", "família assistida", "da conferência"). */
const ACOMPANHA = /^(basicas?|familia|fam|conferencia|paroquia|sao|vicente|pastoral)$/;
const TRATAMENTO = /^(dona|d|seu|sr|sra|senhor|senhora)$/;
/** Nomes que não parecem de gente: começam desmarcados. */
const NEGOCIO = /\b(padaria|mercad\w*|farmacia|pizzaria|restaurante|bar|lanchonete|loja|oficina|banco|taxi|uber|clinica|hospital|posto|escola|creche|igreja|paroquia|secretaria da|gas|agua|entrega|delivery|condominio|portaria|sindico|ltda|me|eireli)\b/;

/**
 * O nome da agenda, sem as palavras de papel e cargo.
 * @param {string} escrito
 * @return {{nome: string, papel: string, cargo: string, avisos: !Array<string>}}
 */
export function lerNomeDaAgenda(escrito) {
  const r = {nome: '', papel: '', cargo: '', avisos: []};
  let t = limpo(String(escrito || '').replace(/\p{Extended_Pictographic}/gu, ' ').replace(/[\u{FE0F}\u{200D}]/gu, ' '));
  const nota = [];
  t = limpo(t.replace(/[([]([^)\]]*)[)\]]/g, (_, dentro) => {
    nota.push(limpo(dentro));
    return ' ';
  }));
  const papeis = new Set();
  const cargos = new Set();
  const olhar = (palavra) => {
    const n = semAcento(palavra).replace(/[^a-z-]/g, '');
    const p = SUGERE.find(([, re]) => re.test(n));
    const c = CARGOS.find(([, re]) => re.test(n));
    if (p) {
      papeis.add(p[0]);
    }
    if (c) {
      cargos.add(c[0]);
    }
    return Boolean(p || c);
  };
  nota.forEach((x) => x.split(/[\s,/-]+/).forEach(olhar));
  const palavras = t.split(/[\s,/|]+|\s-\s/).filter((x) => /\p{L}/u.test(x));
  const marcadas = palavras.map(olhar);
  const ficam = palavras.filter((x, k) => {
    const n = semAcento(x).replace(/[^a-z]/g, '');
    // "básica", "família" e "da" só saem ao lado de uma palavra de papel.
    const perto = marcadas[k - 1] || marcadas[k + 1] || (marcadas[k + 2] && /^d[aeo]s?$/.test(semAcento(palavras[k + 1] || '')));
    if (marcadas[k] || (perto && ACOMPANHA.test(n)) || (/^(da|de|do|das|dos)$/.test(n) && (marcadas[k + 1] || (k === palavras.length - 1)))) {
      return false;
    }
    return true;
  });
  while (ficam.length > 1 && TRATAMENTO.test(semAcento(ficam[0]).replace(/[^a-z]/g, ''))) {
    ficam.shift();
  }
  r.nome = arrumarNome(ficam.join(' '));
  // "Vicentino 1" (Moto E7, 01/12/2026): o nome é só o papel. Fica como está, e a pessoa escreve o nome.
  r.soPapel = !r.nome && Boolean(t);
  if (r.soPapel) {
    r.nome = arrumarNome(t);
    r.avisos.push('Na agenda está só "' + t.slice(0, 40) + '": escreva o nome da pessoa.');
  }
  if (papeis.has('Vicentino') && papeis.size > 1) {
    papeis.delete('Vicentino'); // "Carlos Aspirante SSVP": SSVP só diz de onde é
  }
  if (papeis.size === 1) {
    r.papel = [...papeis][0];
  } else if (papeis.size > 1) {
    r.avisos.push('O nome sugere mais de um papel (' + [...papeis].join(', ') + '): escolha.');
  }
  if (cargos.size === 1 && (!r.papel || r.papel === 'Vicentino')) {
    r.cargo = [...cargos][0];
    r.papel = 'Vicentino';
  }
  const resto = nota.filter((x) => x && !x.split(/[\s,/-]+/).some((y) => SUGERE.some(([, re]) => re.test(semAcento(y))) || CARGOS.some(([, re]) => re.test(semAcento(y)))));
  if (resto.length) {
    r.avisos.push('Ficou de fora do nome: (' + resto.join('), (') + ').');
  }
  return r;
}

/** Estados pelo nome (sem acento, minúsculas) → UF. */
const UFS = {acre: 'AC', alagoas: 'AL', amapa: 'AP', amazonas: 'AM', bahia: 'BA', ceara: 'CE', 'distrito federal': 'DF',
  'espirito santo': 'ES', goias: 'GO', maranhao: 'MA', 'mato grosso': 'MT', 'mato grosso do sul': 'MS', 'minas gerais': 'MG',
  para: 'PA', paraiba: 'PB', parana: 'PR', pernambuco: 'PE', piaui: 'PI', 'rio de janeiro': 'RJ', 'rio grande do norte': 'RN',
  'rio grande do sul': 'RS', rondonia: 'RO', roraima: 'RR', 'santa catarina': 'SC', 'sao paulo': 'SP', sergipe: 'SE',
  tocantins: 'TO'};
const SIGLAS_UF = new Set(Object.values(UFS));

/** @param {string} t @return {string} "SP" (pela sigla ou pelo nome do estado), ou ''. */
function ufDe(t) {
  const s = limpo(t);
  if (SIGLAS_UF.has(s.toUpperCase())) {
    return s.toUpperCase();
  }
  return UFS[semAcento(s)] || '';
}

/**
 * Endereço da agenda (Contact Picker: addressLine, dependentLocality, city, region, postalCode, country; o .vcf vem no
 * mesmo formato, de ADR) → os campos do app (pessoas_enderecos e familias_enderecos). Só do Brasil.
 * "Rua das Flores, 123, apto 4 - Vila Teste" → logradouro "Rua das Flores", número "123", complemento "apto 4", bairro
 * "Vila Teste". O endereço entra "a conferir nos Correios" (o app marca endereco_conferido = NÃO).
 * @param {?Object} a
 * @return {?{logradouro: string, numero: string, complemento: string, bairro: string, cidade: string, estado_uf: string,
 *     cep: string}} null se não há endereço (ou é de fora do Brasil).
 */
export function lerEndereco(a) {
  if (!a || typeof a !== 'object') {
    return null;
  }
  const pais = semAcento(limpo(a.country));
  if (pais && !/^(brasil|brazil|br|bra)$/.test(pais)) {
    return null;
  }
  const linhas = [].concat(a.addressLine || []).flatMap((x) => String(x || '').split(/\n|\\n/)).map(limpo).filter(Boolean);
  let resto = linhas.join(', ').slice(0, 300);
  const e = {logradouro: '', numero: '', complemento: '', bairro: limpo(a.dependentLocality), cidade: limpo(a.city),
    estado_uf: ufDe(a.region || ''), cep: String(a.postalCode || '').replace(/\D/g, '')};
  // O CEP, a cidade, a UF e o país que vieram também na linha da rua (o Android às vezes junta tudo).
  resto = resto.replace(/(?:cep\s*:?\s*)?\b(\d{5})-?(\d{3})\b/i, (m, x, y) => {
    e.cep = e.cep || x + y;
    return '';
  }).replace(/\b(brasil|brazil)\b/i, '').replace(/[\s,;–-]+$/, '');
  const fimUf = resto.match(/[,\s]+[-–/]?\s*([A-Za-z]{2})\s*[,.]?\s*$/);
  if (fimUf && SIGLAS_UF.has(fimUf[1].toUpperCase())) {
    e.estado_uf = e.estado_uf || fimUf[1].toUpperCase();
    resto = resto.slice(0, fimUf.index).replace(/[\s,;–-]+$/, '');
  }
  const partes = resto.split(/\s*(?:,|\s[-–]\s)\s*/).map(limpo).filter(Boolean);
  const igual = (x, y) => Boolean(x && y) && semAcento(x) === semAcento(y);
  while (partes.length > 1 && (igual(partes[partes.length - 1], e.cidade) || igual(partes[partes.length - 1], e.bairro) ||
      SIGLAS_UF.has(partes[partes.length - 1].toUpperCase()))) { // só a sigla: "São Paulo" também é cidade
    partes.pop();
  }
  const cidadeNaLinha = !e.cidade && partes.length > 2;
  if (cidadeNaLinha) {
    e.cidade = partes.pop();
  }
  const rua = partes.shift() || '';
  // "Rua X 123" ou "Rua X, nº 123": o número pode vir junto da rua ou na parte seguinte.
  const junto = rua.match(/^(.+?)[\s,]+(?:n[º°o.]?\s*)?(\d{1,6}[A-Za-z]?|s\/?n)$/i);
  if (junto) {
    e.logradouro = junto[1];
    e.numero = junto[2];
  } else {
    e.logradouro = rua;
    const num = partes.length && partes[0].match(/^(?:n[º°o.]?\s*)?(\d{1,6}[A-Za-z]?|s\/?n)\b\s*(.*)$/i);
    if (num) {
      partes.shift();
      e.numero = num[1];
      if (num[2]) {
        partes.unshift(num[2]);
      }
    }
  }
  // Com a cidade na linha ("Rua X, 55 - Vila Y, Cidade"), o que sobra depois do número é o bairro.
  if (!e.bairro && (partes.length > 1 || (cidadeNaLinha && partes.length === 1))) {
    e.bairro = partes.pop();
  }
  e.complemento = partes.join(', ');
  if (e.cep.length !== 8) {
    e.cep = '';
  }
  const lim = {logradouro: 150, numero: 20, complemento: 100, bairro: 80, cidade: 80};
  Object.keys(lim).forEach((c) => {
    e[c] = limpo(e[c]).replace(/^[,.\s-]+|[,.\s-]+$/g, '').slice(0, lim[c]);
  });
  return e.logradouro || e.cep ? e : null;
}

/** @param {?Object} e lerEndereco() @return {string} "Rua das Flores, 123, apto 4 - Vila Teste, São Paulo/SP" */
export function textoDoEndereco(e) {
  if (!e) {
    return '';
  }
  const rua = [e.logradouro, e.numero, e.complemento].filter(Boolean).join(', ');
  const lugar = [e.bairro, [e.cidade, e.estado_uf].filter(Boolean).join('/')].filter(Boolean).join(', ');
  return [rua, lugar].filter(Boolean).join(' - ') + (e.cep ? ' (CEP ' + e.cep.slice(0, 5) + '-' + e.cep.slice(5) + ')' : '');
}

/**
 * @param {!Array<{name: !Array<string>, tel: !Array<string>, email: !Array<string>, address: (!Array<!Object>|undefined)}>} contatos
 * @param {{ddd: string}} op
 * @return {!Array<!Object>} {nome, papel, cargo, celular, telefones, email, endereco, avisos, escrito, marcada}
 */
export function lerContatos(contatos, op) {
  const vistos = new Map();
  return (contatos || []).slice(0, 500).map((c, k) => {
    const nomes = [...new Set((c.name || []).map(limpo).filter(Boolean))];
    const lido = lerNomeDaAgenda(nomes[0] || '');
    const p = {...lido, celular: '', telefones: [], email: '', escrito: nomes[0] || '', marcada: true,
      empresa: limpo(c.org || '')};
    // O cargo do contato (07/12/2026): "Presidente", "Vice-presidente"… vale mais que as palavras do nome.
    const doCargo = lerNomeDaAgenda(limpo(c.title || ''));
    if (doCargo.cargo && (!p.papel || p.papel === 'Vicentino')) {
      p.cargo = doCargo.cargo;
      p.papel = 'Vicentino';
    } else if (doCargo.papel && !p.papel) {
      p.papel = doCargo.papel;
    }
    if (p.empresa && !p.papel) {
      p.papel = 'Vicentino'; // a empresa é a conferência: quem está nela é vicentino
    }
    [...new Set((c.tel || []).map((x) => limpo(x)).filter(Boolean))].forEach((x) => {
      const t = lerTelefone(x, op.ddd);
      if (!t) {
        p.avisos.push('Telefone que não entendi: ' + x.slice(0, 30) + '.');
      } else if (!p.telefones.includes(t.numero)) {
        p.telefones.push(t.numero);
        if (t.semDdd) {
          p.avisos.push('Telefone sem DDD: usei ' + op.ddd + '.');
        }
      }
    });
    p.celular = p.telefones.find((x) => x.length === 11) || '';
    p.telefones = p.telefones.filter((x) => x !== p.celular).slice(0, 4);
    const emails = [...new Set((c.email || []).map((x) => limpo(x).toLowerCase()).filter((x) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x)))];
    p.email = emails[0] || '';
    if (emails.length > 1) {
      p.avisos.push('Mais de um e-mail: usei o primeiro.');
    }
    // O endereço (02/12/2026): o primeiro do Brasil; entra "a conferir nos Correios".
    const enderecos = (c.address || []).slice(0, 5).map(lerEndereco).filter(Boolean);
    p.endereco = enderecos[0] || null;
    if (enderecos.length > 1) {
      p.avisos.push('Mais de um endereço: usei o primeiro.');
    }
    if (!p.nome) {
      p.avisos.unshift('Sem nome de pessoa.');
      p.marcada = false;
    } else if (p.soPapel) {
      p.marcada = false;
    }
    if (NEGOCIO.test(semAcento(p.escrito)) && !p.papel) {
      p.avisos.unshift('Não parece uma pessoa.');
      p.marcada = false;
    }
    [p.celular, ...p.telefones, p.email].filter(Boolean).forEach((x) => {
      if (vistos.has(x) && vistos.get(x) !== k) {
        p.avisos.unshift('Mesmo telefone ou e-mail do contato ' + (vistos.get(x) + 1) + '.');
        p.marcada = false;
      } else {
        vistos.set(x, k);
      }
    });
    if (!p.celular && !p.telefones.length && !p.email) {
      p.avisos.push('Sem telefone e sem e-mail.');
    }
    p.avisos = [...new Set(p.avisos)];
    return p;
  });
}

/** Texto quoted-printable (vCard 2.1, agendas antigas do Android). @return {string} */
function deQuoted(t, charset) {
  const bytes = [];
  for (let i = 0; i < t.length; i++) {
    if (t[i] === '=' && /^[0-9A-Fa-f]{2}$/.test(t.slice(i + 1, i + 3))) {
      bytes.push(parseInt(t.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(...new TextEncoder().encode(t[i]));
    }
  }
  try {
    return new TextDecoder(charset || 'utf-8').decode(new Uint8Array(bytes));
  } catch (erro) {
    return new TextDecoder().decode(new Uint8Array(bytes));
  }
}

/**
 * Arquivo de contatos (vCard 2.1, 3.0 e 4.0) → o mesmo formato do Contact Picker. Só FN, N, TEL, EMAIL e ADR, e ainda
 * ORG (empresa) e TITLE (cargo), que o Contact Picker não dá (07/12/2026).
 * @param {string} texto
 * @return {!Array<{name: !Array<string>, tel: !Array<string>, email: !Array<string>}>}
 */
export function lerVcf(texto) {
  const t = String(texto || '').slice(0, 5000000).replace(/\r\n?/g, '\n').replace(/=\n/g, '').replace(/\n[ \t]/g, '');
  const contatos = [];
  let atual = null;
  let partes = '';
  for (const linha of t.split('\n')) {
    if (/^BEGIN:VCARD/i.test(linha)) {
      atual = {name: [], tel: [], email: [], address: [], org: '', title: ''};
      partes = '';
    } else if (/^END:VCARD/i.test(linha) && atual) {
      if (!atual.name.length && partes) {
        atual.name.push(partes);
      }
      contatos.push(atual);
      atual = null;
      if (contatos.length >= 500) {
        break;
      }
    } else if (atual && linha.length < 2000) {
      const m = linha.match(/^(?:[\w-]+\.)?(FN|N|TEL|EMAIL|ADR|ORG|TITLE)((?:;[^:]*)?):(.*)$/i);
      if (m) {
        let valor = /QUOTED-PRINTABLE/i.test(m[2]) ? deQuoted(m[3], (m[2].match(/CHARSET=([\w-]+)/i) || [])[1]) : m[3];
        valor = valor.replace(/^(tel|mailto):/i, '');
        const campo = m[1].toUpperCase();
        if (campo === 'ADR') {
          // Caixa postal; complemento; rua; cidade; estado; CEP; país.
          const [, ext, rua, cidade, estado, cep, pais] = valor.split(/(?<!\\);/).map((x) => limpo(x.replace(/\\n/gi, ', ')
              .replace(/\\([;,\\])/g, '$1')));
          atual.address.push({addressLine: [rua, ext].filter(Boolean), city: cidade || '', region: estado || '',
            postalCode: cep || '', country: pais || ''});
        } else if (campo === 'ORG' || campo === 'TITLE') {
          // Empresa (a conferência) e cargo (07/12/2026): ORG é "empresa;departamento"; fica a empresa.
          const chave = campo === 'ORG' ? 'org' : 'title';
          const texto = limpo(valor.split(/(?<!\\);/)[0].replace(/\\n/gi, ' ').replace(/\\([;,\\])/g, '$1'));
          if (texto && !atual[chave]) {
            atual[chave] = texto.slice(0, 120);
          }
        } else if (campo === 'N') {
          const [sobrenome, nome, meio] = valor.split(/(?<!\\);/).map((x) => limpo(x.replace(/\\([;,\\])/g, '$1')));
          partes = limpo([nome, meio, sobrenome].filter(Boolean).join(' '));
        } else {
          atual[{FN: 'name', TEL: 'tel', EMAIL: 'email'}[campo]].push(limpo(valor.replace(/\\n/gi, ' ').replace(/\\([;,\\])/g, '$1')));
        }
      }
    }
  }
  return contatos;
}

/** Há como escolher contatos na agenda neste navegador? @return {boolean} */
export const temAgenda = () => Boolean(window.isSecureContext && navigator.contacts && navigator.contacts.select);

/**
 * Abre a agenda (num toque da pessoa). Só nome, telefone, e-mail e endereço (02/12/2026).
 * @return {!Promise<!Array<{name: !Array<string>, tel: !Array<string>, email: !Array<string>, address: !Array<!Object>}>>}
 */
export async function escolherNaAgenda() {
  const oferece = await navigator.contacts.getProperties();
  return navigator.contacts.select(['name', 'tel', 'email', 'address'].filter((x) => oferece.includes(x)), {multiple: true});
}

/**
 * A empresa do contato é esta conferência? (07/12/2026) Aceita o nome da conferência, a sigla (o fim do id) ou o id,
 * sem acentos e maiúsculas, com ou sem "Conferência", "SSVP" ou "CF" antes.
 * @param {string} empresa
 * @param {{nome: string, id: string}} conferencia
 * @return {boolean}
 */
export function daConferencia(empresa, conferencia) {
  const n = (t) => semAcento(t || '').replace(/[^a-z0-9]+/g, ' ').trim()
      .replace(/^((conferencia|ssvp|cf|vicentina)\s+)+/, '').trim();
  const e = n(empresa);
  if (!e) {
    return false;
  }
  const id = String(conferencia.id || '');
  return [conferencia.nome, id, id.split('_').pop()].map(n).filter(Boolean).includes(e);
}
