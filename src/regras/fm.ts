// Calculos de Feiticeiros & Maldicoes 2.5.2 (Setsugiri e equipe). So numeros e formulas;
// o texto das regras fica no livro. Paginas citadas em cada bloco.
export const ATRIBUTOS = ['for', 'des', 'con', 'int', 'sab', 'pre'] as const;
export type Atr = (typeof ATRIBUTOS)[number];
export const NOME_ATR: Record<Atr, string> = { for: 'Força', des: 'Destreza', con: 'Constituição', int: 'Inteligência', sab: 'Sabedoria', pre: 'Presença' };
export type Valores = Record<Atr, number>;
export const zeros = (): Valores => ({ for: 0, des: 0, con: 0, int: 0, sab: 0, pre: 0 });

// p. 19: +1 a cada 2 acima de 10, -1 a cada 2 abaixo
export const mod = (v: number) => Math.floor((v - 10) / 2);

// p. 18
export const VALORES_FIXOS = [15, 14, 13, 12, 10, 8];
export const CUSTO: Record<number, number> = { 8: -2, 9: -1, 10: 0, 11: 2, 12: 3, 13: 4, 14: 5, 15: 7 };
export const PONTOS_COMPRA = 17;
export const pontosGastos = (base: Valores) => ATRIBUTOS.reduce((s, a) => s + (CUSTO[base[a]] ?? NaN), 0);

export const ESPECIALIZACOES = {
  lutador: { nome: 'Lutador', pv: 12, fixo: 6, dado: 10, pe: 4, chave: ['for', 'des'] as Atr[], somaModPe: false },
  combate: { nome: 'Especialista em Combate', pv: 12, fixo: 6, dado: 10, pe: 4, chave: ['for', 'des', 'sab'] as Atr[], somaModPe: false },
  tecnica: { nome: 'Especialista em Técnica', pv: 10, fixo: 5, dado: 8, pe: 6, chave: ['int', 'sab'] as Atr[], somaModPe: true },
  controlador: { nome: 'Controlador', pv: 10, fixo: 5, dado: 8, pe: 5, chave: ['pre', 'sab'] as Atr[], somaModPe: true },
  suporte: { nome: 'Suporte', pv: 10, fixo: 5, dado: 8, pe: 5, chave: ['pre', 'sab'] as Atr[], somaModPe: true },
  restringido: { nome: 'Restringido', pv: 16, fixo: 7, dado: 12, pe: 4, chave: [...ATRIBUTOS] as Atr[], somaModPe: false },
};
export type Esp = keyof typeof ESPECIALIZACOES;

// pp. 27 a 40. "duplo": +2 em um atributo e +1 em outro. "livre": pontos a distribuir.
export type Bonus = { tipo: 'duplo'; maior?: Atr[] } | { tipo: 'livre'; pontos: number; max: number; em?: Atr[]; fixo?: Partial<Valores> };
export const ORIGENS: Record<string, { nome: string; bonus: Bonus }> = {
  inato: { nome: 'Inato', bonus: { tipo: 'duplo' } },
  gojo: { nome: 'Herdado, clã Gojo', bonus: { tipo: 'duplo', maior: ['int', 'sab'] } },
  inumaki: { nome: 'Herdado, clã Inumaki', bonus: { tipo: 'duplo', maior: ['int', 'pre'] } },
  kamo: { nome: 'Herdado, clã Kamo', bonus: { tipo: 'duplo', maior: ['con', 'sab'] } },
  zenin: { nome: 'Herdado, clã Zenin', bonus: { tipo: 'duplo' } },
  derivado: { nome: 'Derivado', bonus: { tipo: 'duplo' } },
  restringido: { nome: 'Restringido', bonus: { tipo: 'livre', pontos: 2, max: 2, em: ['for', 'des', 'con'], fixo: { for: 1, des: 1, con: 1 } } },
  hibrido: { nome: 'Feto Amaldiçoado Híbrido', bonus: { tipo: 'duplo' } },
  semtecnica: { nome: 'Sem Técnica', bonus: { tipo: 'livre', pontos: 4, max: 3 } },
  corpo: { nome: 'Corpo Amaldiçoado Mutante', bonus: { tipo: 'livre', pontos: 2, max: 2 } },
};
// p. 30: em clãs com par fixo, o +1 vai no atributo do par que não recebeu o +2.
export const menorDoPar = (maior: Atr[] | undefined, escolhido: Atr): Atr[] =>
  maior ? maior.filter((a) => a !== escolhido) : ATRIBUTOS.filter((a) => a !== escolhido);

export function bonusOrigem(origem: string, escolha: Partial<Valores>): Valores {
  const b = ORIGENS[origem]?.bonus;
  const r = zeros();
  if (!b) return r;
  if (b.tipo === 'livre') for (const a of ATRIBUTOS) r[a] += b.fixo?.[a] ?? 0;
  for (const a of ATRIBUTOS) r[a] += escolha[a] ?? 0;
  return r;
}

export function erroOrigem(origem: string, escolha: Partial<Valores>): string | null {
  const b = ORIGENS[origem]?.bonus;
  if (!b) return 'Escolha uma origem.';
  const usados = ATRIBUTOS.filter((a) => (escolha[a] ?? 0) !== 0);
  if (b.tipo === 'duplo') {
    const maior = usados.filter((a) => escolha[a] === 2), menor = usados.filter((a) => escolha[a] === 1);
    if (maior.length !== 1 || menor.length !== 1 || usados.length !== 2) return 'Dê +2 a um atributo e +1 a outro.';
    if (b.maior && (!b.maior.includes(maior[0]) || !b.maior.includes(menor[0]))) return `Este clã só aumenta ${b.maior.map((a) => NOME_ATR[a]).join(' e ')}.`;
    return null;
  }
  const soma = usados.reduce((s, a) => s + escolha[a]!, 0);
  if (soma !== b.pontos) return `Distribua exatamente ${b.pontos} pontos de origem.`;
  if (usados.some((a) => escolha[a]! < 0 || escolha[a]! > b.max)) return `No máximo ${b.max} pontos no mesmo atributo.`;
  if (b.em && usados.some((a) => !b.em!.includes(a))) return `Só em ${b.em.map((a) => NOME_ATR[a]).join(', ')}.`;
  return null;
}

// p. 278: 20 e o maximo natural (30 para os atributos fisicos do Restringido)
export const limiteAtr = (origem: string, a: Atr) => (origem === 'restringido' && ['for', 'des', 'con'].includes(a) ? 30 : 20);
// p. 46: 2 pontos de atributo a cada 4 niveis
export const pontosDeNivel = (nivel: number) => Math.floor(nivel / 4) * 2;
// p. 46
export const treino = (nivel: number) => 2 + [5, 9, 13, 17].filter((n) => nivel >= n).length;
export const metade = (nivel: number) => Math.floor(nivel / 2);

// p. 284
export const PERICIAS: [string, Atr][] = [
  ['Acrobacia', 'des'], ['Atletismo', 'for'], ['Direção', 'sab'], ['Enganação', 'pre'], ['Feitiçaria', 'int'], ['Furtividade', 'des'],
  ['História', 'int'], ['Intimidação', 'pre'], ['Intuição', 'sab'], ['Investigação', 'int'], ['Medicina', 'sab'], ['Ocultismo', 'sab'],
  ['Ofício', 'int'], ['Percepção', 'sab'], ['Performance', 'pre'], ['Persuasão', 'pre'], ['Prestidigitação', 'des'],
  ['Sobrevivência', 'sab'], ['Tecnologia', 'int'], ['Teologia', 'int'],
];
// p. 280
export const RESISTENCIAS: [string, Atr][] = [['Astúcia', 'int'], ['Fortitude', 'con'], ['Integridade', 'con'], ['Reflexos', 'des'], ['Vontade', 'sab']];
export type Grau = 0 | 1 | 2; // nada, treinado, mestre
// p. 283: mestre soma mais metade do bonus de treinamento
export const bonusTeste = (modAtr: number, nivel: number, grau: Grau) => modAtr + metade(nivel) + (grau ? treino(nivel) : 0) + (grau === 2 ? Math.floor(treino(nivel) / 2) : 0);

// p. 210
export const CONDICOES: Record<'fraca' | 'média' | 'forte' | 'extrema', string[]> = {
  fraca: ['Abalado', 'Caído', 'Desorientado', 'Desprevenido', 'Sangramento', 'Sofrendo'],
  'média': ['Agarrado', 'Amedrontado', 'Condenado', 'Confuso', 'Enfeitiçado', 'Engasgando', 'Enjoado', 'Enredado', 'Envenenado', 'Lento', 'Surdo'],
  forte: ['Aterrorizado', 'Cego', 'Exposto', 'Fragilizado', 'Imóvel'],
  extrema: ['Atordoado', 'Inconsciente', 'Paralisado', 'Desmembramento'],
};

export type Base = {
  nivel: number; esp: Esp; origem: string; chave: Atr;
  atributos: Valores; escolhaOrigem: Partial<Valores>; deNivel: Partial<Valores>;
  pericias: Record<string, Grau>; resistencias: Record<string, Grau>;
  outros: { pv: number; pe: number; defesa: number; iniciativa: number };
  rolagensPv?: number[]; // resultado do dado por nivel acima do 1; vazio = valor fixo
};

export function finais(f: Base): Valores {
  const o = bonusOrigem(f.origem, f.escolhaOrigem), r = zeros();
  for (const a of ATRIBUTOS) r[a] = Math.min(limiteAtr(f.origem, a), f.atributos[a] + o[a] + (f.deNivel[a] ?? 0));
  return r;
}

export function derivados(f: Base) {
  const v = finais(f), m = zeros();
  for (const a of ATRIBUTOS) m[a] = mod(v[a]);
  const e = ESPECIALIZACOES[f.esp], n = f.nivel;
  let pv = e.pv + m.con;
  for (let i = 2; i <= n; i++) pv += Math.max(1, (f.rolagensPv?.[i - 2] ?? e.fixo) + m.con);
  if (f.origem === 'kamo') pv += n - 1 + (n >= 10 ? m.con : 0); // p. 31
  let pe = e.pe * n + (e.somaModPe ? m[f.chave] : 0);
  if (f.origem === 'gojo') pe += Math.floor(n / 2); // p. 29
  pv += f.outros.pv;
  pe += f.outros.pe;
  const pericias = Object.fromEntries(PERICIAS.map(([nome, a]) => [nome, bonusTeste(m[a], n, f.pericias[nome] ?? 0)]));
  const resistencias = Object.fromEntries(RESISTENCIAS.map(([nome, a]) => [nome, bonusTeste(m[a], n, f.resistencias[nome] ?? 0)]));
  return {
    valores: v, mods: m, pericias, resistencias, pv, pe,
    nomePe: f.esp === 'restringido' ? 'Estamina' : 'Energia', // p. 21
    defesa: 10 + m.des + metade(n) + f.outros.defesa,
    atencao: 10 + pericias['Percepção'],
    iniciativa: m.des + f.outros.iniciativa,
    deslocamento: f.origem === 'restringido' ? 12 : 9,
    treino: treino(n),
    cd: 10 + metade(n) + m[f.chave] + treino(n),
    ataques: { corpo: m.for + metade(n) + treino(n), distancia: m.des + metade(n) + treino(n), amaldicoado: m[f.chave] + metade(n) + treino(n) },
  };
}

export function errosFicha(f: Base, metodo: 'fixos' | 'rolagem' | 'pontos'): string[] {
  const erros: string[] = [];
  if (metodo === 'fixos' && ATRIBUTOS.map((a) => f.atributos[a]).sort((a, b) => b - a).join() !== VALORES_FIXOS.join()) erros.push('Use cada valor fixo (15, 14, 13, 12, 10, 8) uma única vez.');
  if (metodo === 'pontos') {
    const g = pontosGastos(f.atributos);
    if (Number.isNaN(g)) erros.push('Na compra por pontos, cada atributo fica entre 8 e 15.');
    else if (g > PONTOS_COMPRA) erros.push(`Compra estourou: ${g} de ${PONTOS_COMPRA} pontos.`);
  }
  const o = erroOrigem(f.origem, f.escolhaOrigem);
  if (o) erros.push(o);
  if ((f.origem === 'restringido') !== (f.esp === 'restringido')) erros.push('A origem Restringido e a especialização Restringido andam juntas.');
  const usados = ATRIBUTOS.reduce((s, a) => s + (f.deNivel[a] ?? 0), 0);
  if (usados > pontosDeNivel(f.nivel)) erros.push(`Pontos de nível demais: ${usados} de ${pontosDeNivel(f.nivel)}.`);
  return erros;
}
