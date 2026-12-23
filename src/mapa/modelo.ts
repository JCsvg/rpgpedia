import { novoId } from '../loja';

// Unidade: 1 quadrado = 1,5 m, x para a direita, y para baixo.
export const METROS = 1.5;
export const PISOS = { madeira: '#cbb08a', ladrilho: '#d9dde6', concreto: '#b9bbc0', grama: '#9fbf8a', terra: '#b59a78', tatame: '#d6d29a', agua: '#8fb8d8', asfalto: '#6f7278' } as const;
export type Piso = keyof typeof PISOS;
export const MOVEIS = {
  mesa: { nome: 'Mesa', l: 2, a: 1 }, cadeira: { nome: 'Cadeira', l: 0.6, a: 0.6 }, carteira: { nome: 'Carteira', l: 1, a: 0.7 }, cama: { nome: 'Cama', l: 1.3, a: 2 },
  sofa: { nome: 'Sofá', l: 2, a: 0.9 }, armario: { nome: 'Armário', l: 1.5, a: 0.6 }, estante: { nome: 'Estante', l: 2, a: 0.4 }, balcao: { nome: 'Balcão', l: 2.5, a: 0.7 },
  caixa: { nome: 'Caixa', l: 0.8, a: 0.8 }, pia: { nome: 'Pia', l: 1, a: 0.6 }, vaso: { nome: 'Vaso', l: 0.6, a: 0.8 }, tapete: { nome: 'Tapete', l: 2.5, a: 1.8 },
  arvore: { nome: 'Árvore', l: 2, a: 2 }, carro: { nome: 'Carro', l: 1.6, a: 3 }, pilar: { nome: 'Pilar', l: 0.8, a: 0.8 }, altar: { nome: 'Altar', l: 2, a: 1 },
} as const;
export const SONS = { chuva: 'Chuva', zumbido: 'Zumbido elétrico', vento: 'Vento', pulso: 'Pulso grave' } as const;
export type Som = keyof typeof SONS;

export type Ponto = { x: number; y: number };
export type Parede = { id: string; x1: number; y1: number; x2: number; y2: number };
export type Porta = { id: string; x: number; y: number; ori: 'h' | 'v'; larg: number; janela: boolean; aberta: boolean };
export type Movel = { id: string; tipo: string; x: number; y: number; rot: number; escala: number; gm?: boolean; nome?: string; imagem?: string; l?: number; a?: number };
export type Rotulo = { id: string; x: number; y: number; texto: string; gm?: boolean };
export type Luz = { id: string; x: number; y: number; raio: number };
export type Fonte = { id: string; x: number; y: number; raio: number; som: Som };
export type Escada = { id: string; x: number; y: number; para: string };
export type Andar = {
  id: string; nome: string; largura: number; altura: number; pisos: Record<string, Piso>;
  paredes: Parede[]; portas: Porta[]; moveis: Movel[]; rotulos: Rotulo[]; luzes: Luz[]; sons: Fonte[]; escadas: Escada[];
  explorado: string[];
};
export type Ficha = { id: string; nome: string; andar: string; x: number; y: number; jogador: boolean; visao: number; luz: number; cor: string; oculto: boolean };
export type Cena = { id: string; nome: string; grade: 'quadrada' | 'hex' | 'livre'; escuro: boolean; nevoa: boolean; andares: Andar[]; fichas: Ficha[] };

export const novoAndar = (nome = 'Térreo', largura = 24, altura = 16): Andar => ({
  id: novoId(), nome, largura, altura, pisos: {}, paredes: [], portas: [], moveis: [], rotulos: [], luzes: [], sons: [], escadas: [], explorado: [],
});
export const novaCena = (nome = 'Mapa sem nome'): Cena => ({ id: novoId(), nome, grade: 'quadrada', escuro: false, nevoa: true, andares: [novoAndar()], fichas: [] });

export const novaFicha = (andar: string, x: number, y: number, jogador: boolean, nome: string): Ficha => ({
  id: novoId(), nome, andar, x, y, jogador, visao: jogador ? 12 : 8, luz: jogador ? 3 : 0, cor: jogador ? '#2438e8' : '#111111', oculto: false,
});

// Mapa de demonstracao, generico: duas salas, um corredor e um deposito no subsolo.
export function cenaExemplo(): Cena {
  const c = novaCena('Escola fechada (exemplo)');
  const t = c.andares[0];
  const s = novoAndar('Subsolo');
  c.andares.push(s);
  c.escuro = true;
  const piso = (a: Andar, x0: number, y0: number, x1: number, y1: number, p: Piso) => { for (let x = x0; x < x1; x++) for (let y = y0; y < y1; y++) a.pisos[`${x},${y}`] = p; };
  const par = (a: Andar, x1: number, y1: number, x2: number, y2: number) => a.paredes.push({ id: novoId(), x1, y1, x2, y2 });
  const porta = (a: Andar, x: number, y: number, ori: 'h' | 'v', janela = false) => a.portas.push({ id: novoId(), x, y, ori, larg: janela ? 2 : 1, janela, aberta: false });
  const movel = (a: Andar, tipo: keyof typeof MOVEIS, x: number, y: number, rot = 0, gm = false) => a.moveis.push({ id: novoId(), tipo, x, y, rot, escala: 1, gm });
  piso(t, 2, 2, 11, 8, 'madeira'); piso(t, 13, 2, 22, 8, 'madeira'); piso(t, 2, 8, 22, 11, 'ladrilho'); piso(t, 11, 2, 13, 8, 'concreto'); piso(t, 2, 11, 22, 14, 'grama');
  // contorno e divisorias, com vaos para as portas
  par(t, 2, 2, 22, 2); par(t, 2, 2, 2, 11); par(t, 22, 2, 22, 11); par(t, 2, 11, 11, 11); par(t, 12, 11, 22, 11);
  par(t, 2, 8, 5, 8); par(t, 6, 8, 16, 8); par(t, 17, 8, 22, 8); par(t, 11, 2, 11, 8); par(t, 13, 2, 13, 8);
  porta(t, 5.5, 8, 'h'); t.portas[0].aberta = true; porta(t, 16.5, 8, 'h'); porta(t, 11.5, 11, 'h');
  porta(t, 6, 2, 'h', true); porta(t, 18, 2, 'h', true);
  for (const x of [4, 6, 8]) for (const y of [4, 6]) movel(t, 'carteira', x, y);
  movel(t, 'mesa', 6.5, 2.8); movel(t, 'armario', 21.3, 4, 90); movel(t, 'estante', 17, 2.4); movel(t, 'mesa', 17.5, 5); movel(t, 'cadeira', 17.5, 6.1);
  movel(t, 'arvore', 4, 12.5); movel(t, 'arvore', 19, 12.6); movel(t, 'caixa', 20.8, 10.2); movel(t, 'altar', 12, 3, 0, true);
  t.rotulos.push({ id: novoId(), x: 6.5, y: 7.3, texto: 'Sala 1' }, { id: novoId(), x: 17.5, y: 7.3, texto: 'Biblioteca' }, { id: novoId(), x: 12, y: 4.2, texto: 'alçapão secreto', gm: true });
  t.luzes.push({ id: novoId(), x: 3, y: 9.5, raio: 5 }, { id: novoId(), x: 17.5, y: 4.5, raio: 4 }, { id: novoId(), x: 6.5, y: 4.5, raio: 5 }, { id: novoId(), x: 16, y: 9.5, raio: 5 });
  t.sons.push({ id: novoId(), x: 12, y: 9.5, raio: 9, som: 'zumbido' });
  piso(s, 6, 3, 18, 12, 'concreto');
  par(s, 6, 3, 18, 3); par(s, 6, 3, 6, 12); par(s, 18, 3, 18, 12); par(s, 6, 12, 18, 12); par(s, 12, 3, 12, 8);
  for (const [x, y] of [[7, 4], [8, 4], [7, 5.2], [16.5, 10.5], [15.5, 10.5]]) movel(s, 'caixa', x, y);
  // o grupo ja passou pelo patio e pelo corredor
  for (let x = 2; x < 22; x++) for (let y = 8; y < 14; y++) t.explorado.push(`${x},${y}`);
  s.luzes.push({ id: novoId(), x: 9, y: 9, raio: 4 });
  t.escadas.push({ id: novoId(), x: 20.5, y: 9.5, para: s.id });
  s.escadas.push({ id: novoId(), x: 16.5, y: 4.5, para: t.id });
  c.fichas.push(novaFicha(t.id, 4.5, 9.5, true, 'Aoi'), novaFicha(t.id, 8.5, 9.5, true, 'Ren'), novaFicha(t.id, 17.5, 3.5, false, 'Maldição'), novaFicha(s.id, 14.5, 6.5, false, 'Vulto'));
  return c;
}

const num = (v: unknown, d = 0, min = -500, max = 500) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v as number)) : d);
const str = (v: unknown, max = 120) => (typeof v === 'string' ? v.slice(0, max) : '');
const arr = (v: unknown, max = 4000): Record<string, unknown>[] => (Array.isArray(v) ? v.slice(0, max).filter((x) => x && typeof x === 'object') : []);
const imagem = (v: unknown) => (typeof v === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length < 400_000 ? v : undefined);

export function sanearCena(bruto: unknown): Cena {
  const b = (bruto ?? {}) as Record<string, unknown>;
  if (Array.isArray(b.camadas)) return importarRevoada(b);
  if (!Array.isArray(b.andares) || b.andares.length === 0) throw new Error('Este arquivo não é um mapa da RPGPedia nem uma cena do editor de Revoada.');
  const c = novaCena(str(b.nome) || 'Mapa importado');
  c.grade = b.grade === 'hex' || b.grade === 'livre' ? b.grade : 'quadrada';
  c.escuro = b.escuro === true;
  c.nevoa = b.nevoa !== false;
  c.andares = arr(b.andares, 12).map((a) => {
    const n = novoAndar(str(a.nome) || 'Andar', num(a.largura, 24, 4, 120), num(a.altura, 16, 4, 120));
    n.id = str(a.id, 20) || n.id;
    n.pisos = Object.fromEntries(Object.entries((a.pisos ?? {}) as Record<string, string>).slice(0, 15000).filter(([k, v]) => /^-?\d+,-?\d+$/.test(k) && Object.hasOwn(PISOS, v))) as Andar['pisos'];
    n.paredes = arr(a.paredes).map((p) => ({ id: novoId(), x1: num(p.x1), y1: num(p.y1), x2: num(p.x2), y2: num(p.y2) }));
    n.portas = arr(a.portas).map((p) => ({ id: novoId(), x: num(p.x), y: num(p.y), ori: p.ori === 'v' ? 'v' : 'h', larg: num(p.larg, 1, 0.5, 8), janela: p.janela === true, aberta: p.aberta === true }));
    n.moveis = arr(a.moveis).map((m) => ({ id: novoId(), tipo: str(m.tipo, 20), x: num(m.x), y: num(m.y), rot: num(m.rot, 0, -360, 360), escala: num(m.escala, 1, 0.2, 20), gm: m.gm === true, nome: str(m.nome), imagem: imagem(m.imagem), l: num(m.l, 1, 0.1, 100), a: num(m.a, 1, 0.1, 100) }));
    n.rotulos = arr(a.rotulos).map((r) => ({ id: novoId(), x: num(r.x), y: num(r.y), texto: str(r.texto), gm: r.gm === true }));
    n.luzes = arr(a.luzes, 60).map((l) => ({ id: novoId(), x: num(l.x), y: num(l.y), raio: num(l.raio, 4, 1, 40) }));
    n.sons = arr(a.sons, 30).map((s) => ({ id: novoId(), x: num(s.x), y: num(s.y), raio: num(s.raio, 6, 1, 60), som: Object.hasOwn(SONS, String(s.som)) ? (s.som as Som) : 'vento' }));
    n.escadas = arr(a.escadas, 40).map((e) => ({ id: novoId(), x: num(e.x), y: num(e.y), para: str(e.para, 20) }));
    n.explorado = Array.isArray(a.explorado) ? a.explorado.slice(0, 15000).map((k) => str(k, 12)) : [];
    return n;
  });
  c.fichas = arr(b.fichas, 100).map((f) => ({ ...novaFicha(str(f.andar, 20), num(f.x), num(f.y), f.jogador === true, str(f.nome, 40)), visao: num(f.visao, 8, 1, 60), luz: num(f.luz, 0, 0, 40), cor: /^#[0-9a-f]{6}$/i.test(str(f.cor)) ? str(f.cor) : '#111111', oculto: f.oculto === true }));
  return c;
}

// Cena do editor local de Revoada Paranormal (cena-<andar>.json, versao 1). As artes ficam de fora:
// cada movel vira um bloco com o nome do arquivo.
export function importarRevoada(b: Record<string, unknown>): Cena {
  const area = Array.isArray(b.area) ? (b.area as number[]) : [0, 0, 30, 20];
  const [ox, oy] = [num(area[0]), num(area[1])];
  const c = novaCena(str(b.nome) || 'Cena de Revoada');
  const a = c.andares[0];
  a.largura = num(area[2] - ox, 30, 4, 120);
  a.altura = num(area[3] - oy, 20, 4, 120);
  for (const i of arr(b.camadas, 8000)) {
    const x = num(i.x) - ox, y = num(i.y) - oy, t = i.tipo;
    if (t === 'chao' || t === 'cor_chao') {
      const tex = str(i.textura, 300).toLowerCase();
      const piso: Piso = /wood|madeira/.test(tex) ? 'madeira' : /grass|grama/.test(tex) ? 'grama' : /tile|ladrilho|marble/.test(tex) ? 'ladrilho' : /water|agua/.test(tex) ? 'agua' : /asphalt|road|asfalto/.test(tex) ? 'asfalto' : 'concreto';
      for (let px = Math.floor(num(i.x0) - ox); px < Math.min(a.largura, num(i.x1) - ox); px++)
        for (let py = Math.floor(num(i.y0) - oy); py < Math.min(a.altura, num(i.y1) - oy); py++) if (px >= 0 && py >= 0) a.pisos[`${px},${py}`] = piso;
    } else if (t === 'parede') a.paredes.push({ id: novoId(), x1: num(i.x0) - ox, y1: num(i.y0) - oy, x2: num(i.x1) - ox, y2: num(i.y1) - oy });
    else if (t === 'porta' || t === 'janela') a.portas.push({ id: novoId(), x, y, ori: i.ori === 'v' ? 'v' : 'h', larg: num(i.larg, 1, 0.5, 8), janela: t === 'janela', aberta: false });
    else if (t === 'movel') {
      const l = num(i.larg, 1, 0.1, 60);
      a.moveis.push({ id: novoId(), tipo: 'bloco', x, y, rot: num(i.rot, 0, -360, 360), escala: 1, l, a: num(i.alt, l, 0.1, 60), nome: str(i.rel, 300).split('/').pop()?.replace(/\.\w+$/, '').replaceAll('_', ' ').slice(0, 30) });
    } else if (t === 'rotulo') a.rotulos.push({ id: novoId(), x, y, texto: str(i.texto) });
  }
  return c;
}
