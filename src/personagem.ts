import { ATRIBUTOS, Base, ESPECIALIZACOES, ORIGENS, PERICIAS, RESISTENCIAS } from './regras/fm';
import { novoId } from './loja';

export type Feitico = { id: string; nome: string; nivel: number; custo: number; dado: string; texto: string };
export type Item = { id: string; nome: string; qtd: number; notas: string; equipado: boolean };
export type Personagem = {
  id: string; nome: string; jogador: string; metodo: 'fixos' | 'rolagem' | 'pontos'; base: Base;
  pvAtual: number | null; peAtual: number | null; condicoes: string[];
  tecnica: { nome: string; descricao: string; feiticos: Feitico[] };
  itens: Item[]; notas: string; historico: { quando: string; texto: string }[];
};

export const novoPersonagem = (nome = 'Sem nome'): Personagem => ({
  id: novoId(), nome, jogador: '', metodo: 'fixos',
  base: {
    nivel: 1, esp: 'combate', origem: 'inato', chave: 'for',
    atributos: { for: 15, des: 14, con: 13, int: 12, sab: 10, pre: 8 }, escolhaOrigem: { for: 2, con: 1 }, deNivel: {},
    pericias: {}, resistencias: {}, outros: { pv: 0, pe: 0, defesa: 0, iniciativa: 0 },
  },
  pvAtual: null, peAtual: null, condicoes: [], tecnica: { nome: '', descricao: '', feiticos: [] }, itens: [], notas: '',
  historico: [],
});

export const registrar = (p: Personagem, texto: string): Personagem => ({
  ...p, historico: [{ quando: new Date().toISOString(), texto }, ...p.historico].slice(0, 200),
});

const texto = (v: unknown, max = 20000) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v: unknown, padrao: number, min = -999, max = 999) => (Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v as number))) : padrao);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});
const lista = (v: unknown, max = 200) => (Array.isArray(v) ? v.slice(0, max).map(obj) : []);

// Importacao e link sao entrada de fora: reconstroi a ficha campo por campo.
export function sanear(bruto: unknown): Personagem {
  const b = obj(bruto), base = obj(b.base), p = novoPersonagem(texto(b.nome, 80) || 'Sem nome');
  const esp = String(base.esp), origem = String(base.origem), chave = String(base.chave);
  if (!Object.hasOwn(ESPECIALIZACOES, esp) || !Object.hasOwn(ORIGENS, origem)) throw new Error('Este arquivo não é uma ficha da RPGPedia.');
  const valores = (v: unknown, padrao: number) => Object.fromEntries(ATRIBUTOS.map((a) => [a, num(obj(v)[a], padrao, 0, 30)])) as Base['atributos'];
  const graus = (v: unknown, nomes: [string, unknown][]) => Object.fromEntries(nomes.map(([n]) => [n, num(obj(v)[n], 0, 0, 2)])) as Base['pericias'];
  const outros = obj(base.outros), tec = obj(b.tecnica);
  p.jogador = texto(b.jogador, 80);
  p.metodo = b.metodo === 'rolagem' || b.metodo === 'pontos' ? b.metodo : 'fixos';
  p.base = {
    nivel: num(base.nivel, 1, 1, 20), esp: esp as Base['esp'], origem,
    chave: ATRIBUTOS.includes(chave as Base['chave']) ? (chave as Base['chave']) : 'for',
    atributos: valores(base.atributos, 10), escolhaOrigem: valores(base.escolhaOrigem, 0), deNivel: valores(base.deNivel, 0),
    pericias: graus(base.pericias, PERICIAS), resistencias: graus(base.resistencias, RESISTENCIAS),
    outros: { pv: num(outros.pv, 0), pe: num(outros.pe, 0), defesa: num(outros.defesa, 0), iniciativa: num(outros.iniciativa, 0) },
    rolagensPv: Array.isArray(base.rolagensPv) ? base.rolagensPv.slice(0, 19).map((v) => num(v, 1, 1, 12)) : undefined,
  };
  p.pvAtual = b.pvAtual === null || b.pvAtual === undefined ? null : num(b.pvAtual, 0);
  p.peAtual = b.peAtual === null || b.peAtual === undefined ? null : num(b.peAtual, 0, 0);
  p.condicoes = Array.isArray(b.condicoes) ? b.condicoes.slice(0, 40).map((c) => texto(c, 40)) : [];
  p.tecnica = {
    nome: texto(tec.nome, 120), descricao: texto(tec.descricao),
    feiticos: lista(tec.feiticos).map((f) => ({ id: novoId(), nome: texto(f.nome, 120), nivel: num(f.nivel, 0, 0, 20), custo: num(f.custo, 0, 0), dado: texto(f.dado, 40), texto: texto(f.texto) })),
  };
  p.itens = lista(b.itens).map((i) => ({ id: novoId(), nome: texto(i.nome, 120), qtd: num(i.qtd, 1, 0), notas: texto(i.notas, 2000), equipado: i.equipado === true }));
  p.notas = texto(b.notas);
  p.historico = lista(b.historico).map((h) => ({ quando: texto(h.quando, 40), texto: texto(h.texto, 300) }));
  return p;
}
