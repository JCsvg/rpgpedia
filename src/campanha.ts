import { novoId } from './loja';

export type Presenca = 'sim' | 'talvez' | 'não';
export type Sessao = { id: string; data: string; titulo: string; presenca: Record<string, Presenca>; iniciada?: number; encerrada?: number };
export type Entrada = { id: string; quando: string; autor: string; texto: string; privada: boolean };
export type Verbete = { id: string; tipo: 'PNJ' | 'criatura' | 'item'; nome: string; pv: number; defesa: number; iniciativa: number; notas: string };
export type Combatente = { id: string; nome: string; valor: number; pv: number; condicoes: { nome: string; rodadas: number | null }[]; fichaId?: string };
export type Campanha = {
  id: string; nome: string; jogadores: string[]; fichas: string[]; sessoes: Sessao[]; diario: Entrada[]; biblioteca: Verbete[];
  combate: { rodada: number; turno: number; lista: Combatente[] }; eventos: { quando: number; texto: string }[];
};

export const novaCampanha = (nome = 'Campanha sem nome'): Campanha => ({
  id: novoId(), nome, jogadores: [], fichas: [], sessoes: [], diario: [], biblioteca: [], combate: { rodada: 1, turno: 0, lista: [] }, eventos: [],
});
export const anotar = (c: Campanha, texto: string): Campanha => ({ ...c, eventos: [...c.eventos, { quando: Date.now(), texto }].slice(-500) });

export const ordenar = (l: Combatente[]) => [...l].sort((a, b) => b.valor - a.valor);

// Passa o turno. Quando a rodada vira, as condições com duração contam para baixo.
export function proximoTurno(c: Campanha): Campanha {
  const { lista, turno, rodada } = c.combate;
  if (!lista.length) return c;
  if (turno + 1 < lista.length) return { ...c, combate: { ...c.combate, turno: turno + 1 } };
  const novas = lista.map((x) => ({ ...x, condicoes: x.condicoes.map((k) => (k.rodadas === null ? k : { ...k, rodadas: k.rodadas - 1 })).filter((k) => k.rodadas === null || k.rodadas > 0) }));
  return anotar({ ...c, combate: { rodada: rodada + 1, turno: 0, lista: novas } }, `Começa a rodada ${rodada + 1}`);
}

export function resumoSessao(c: Campanha, s: Sessao, rolagens: { quando: number; quem: string; rotulo: string; total: number; natural?: number }[]): string[] {
  if (!s.iniciada) return [];
  const no = (t: number) => t >= s.iniciada! && t <= (s.encerrada ?? Infinity);
  const r = rolagens.filter((x) => no(x.quando));
  const eventos = c.eventos.filter((e) => no(e.quando)).map((e) => e.texto);
  const entradas = c.diario.filter((e) => !e.privada && no(Date.parse(e.quando))).length;
  return [
    `${r.length} rolagens, ${r.filter((x) => x.natural === 20).length} com 20 natural e ${r.filter((x) => x.natural === 1).length} com 1 natural`,
    `${entradas} anotações no diário do grupo`,
    ...eventos,
  ];
}

// O que vai no convite: sem anotações privadas e sem a biblioteca do mestre.
export const paraJogadores = (c: Campanha): Campanha => ({ ...c, diario: c.diario.filter((e) => !e.privada), biblioteca: [], eventos: [], combate: { rodada: 1, turno: 0, lista: [] } });

export function sanearCampanha(bruto: unknown): Campanha {
  const b = (bruto ?? {}) as Partial<Campanha>;
  if (typeof b.nome !== 'string' || !Array.isArray(b.sessoes)) throw new Error('Este convite não é de uma campanha.');
  const s = (v: unknown, max = 5000) => (typeof v === 'string' ? v.slice(0, max) : '');
  const c = novaCampanha(s(b.nome, 80));
  c.jogadores = (Array.isArray(b.jogadores) ? b.jogadores : []).slice(0, 20).map((j) => s(j, 40));
  c.sessoes = b.sessoes.slice(0, 200).map((x) => ({ id: novoId(), data: s(x?.data, 20), titulo: s(x?.titulo, 120), presenca: Object.fromEntries(Object.entries(x?.presenca ?? {}).slice(0, 20).filter(([, v]) => v === 'sim' || v === 'talvez' || v === 'não')) }));
  c.diario = (Array.isArray(b.diario) ? b.diario : []).slice(0, 500).map((x) => ({ id: novoId(), quando: s(x?.quando, 40), autor: s(x?.autor, 40), texto: s(x?.texto), privada: false }));
  return c;
}
