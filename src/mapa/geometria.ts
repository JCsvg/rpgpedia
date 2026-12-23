import type { Andar, Cena, Ponto, Porta } from './modelo';

export type Seg = [number, number, number, number];

export const trechoPorta = (p: Porta): Seg =>
  p.ori === 'h' ? [p.x - p.larg / 2, p.y, p.x + p.larg / 2, p.y] : [p.x, p.y - p.larg / 2, p.x, p.y + p.larg / 2];

// Recorta o vao de portas e janelas de dentro das paredes.
export function paredesComVaos(a: Andar): Seg[] {
  const r: Seg[] = [];
  for (const w of a.paredes) {
    const h = w.y1 === w.y2, v = w.x1 === w.x2;
    if (!h && !v) { r.push([w.x1, w.y1, w.x2, w.y2]); continue; }
    const fixo = h ? w.y1 : w.x1;
    let partes: [number, number][] = [h ? [Math.min(w.x1, w.x2), Math.max(w.x1, w.x2)] : [Math.min(w.y1, w.y2), Math.max(w.y1, w.y2)]];
    for (const p of a.portas) {
      if ((p.ori === 'h') !== h || Math.abs((h ? p.y : p.x) - fixo) > 0.26) continue;
      const c = h ? p.x : p.y, i = c - p.larg / 2, f = c + p.larg / 2;
      partes = partes.flatMap(([s, e]) => [[s, Math.min(e, i)], [Math.max(s, f), e]].filter(([x, y]) => y - x > 0.01) as [number, number][]);
    }
    for (const [s, e] of partes) r.push(h ? [s, fixo, e, fixo] : [fixo, s, fixo, e]);
  }
  return r;
}

// Quem bloqueia a vista: paredes e portas fechadas. Janela deixa ver, mas nao passar.
export const bloqueiaVista = (a: Andar): Seg[] => [...paredesComVaos(a), ...a.portas.filter((p) => !p.janela && !p.aberta).map(trechoPorta)];
export const bloqueiaPasso = (a: Andar): Seg[] => [...paredesComVaos(a), ...a.portas.filter((p) => p.janela || !p.aberta).map(trechoPorta)];

export function cruza(p: Ponto, q: Ponto, [x1, y1, x2, y2]: Seg): boolean {
  const d = (q.x - p.x) * (y2 - y1) - (q.y - p.y) * (x2 - x1);
  if (Math.abs(d) < 1e-9) return false;
  const t = ((x1 - p.x) * (y2 - y1) - (y1 - p.y) * (x2 - x1)) / d;
  const u = ((x1 - p.x) * (q.y - p.y) - (y1 - p.y) * (q.x - p.x)) / d;
  return t >= 0 && t <= 1 && u >= -1e-6 && u <= 1 + 1e-6;
}
export const caminhoLivre = (a: Andar, de: Ponto, para: Ponto) => !bloqueiaPasso(a).some((s) => cruza(de, para, s));

// Poligono de visibilidade: um raio para cada ponta de parede (e um pouco de cada lado) mais raios fixos
// para arredondar o alcance.
export function visibilidade(o: Ponto, segs: Seg[], raio: number): Ponto[] {
  const perto = segs.filter(([x1, y1, x2, y2]) => Math.min(x1, x2) <= o.x + raio && Math.max(x1, x2) >= o.x - raio && Math.min(y1, y2) <= o.y + raio && Math.max(y1, y2) >= o.y - raio);
  const angulos: number[] = [];
  for (let i = 0; i < 90; i++) angulos.push(-Math.PI + (i * Math.PI * 2) / 90);
  for (const [x1, y1, x2, y2] of perto)
    for (const [x, y] of [[x1, y1], [x2, y2]]) {
      const t = Math.atan2(y - o.y, x - o.x);
      angulos.push(t - 1e-4, t, t + 1e-4);
    }
  angulos.sort((a, b) => a - b);
  return angulos.map((t) => {
    const dx = Math.cos(t), dy = Math.sin(t);
    let menor = raio;
    for (const [x1, y1, x2, y2] of perto) {
      const sx = x2 - x1, sy = y2 - y1, d = dx * sy - dy * sx;
      if (Math.abs(d) < 1e-12) continue;
      const r = ((x1 - o.x) * sy - (y1 - o.y) * sx) / d, u = ((x1 - o.x) * dy - (y1 - o.y) * dx) / d;
      if (r >= 0 && r < menor && u >= -1e-9 && u <= 1 + 1e-9) menor = r;
    }
    return { x: o.x + dx * menor, y: o.y + dy * menor };
  });
}

export function dentro(p: Ponto, poli: Ponto[]): boolean {
  let r = false;
  for (let i = 0, j = poli.length - 1; i < poli.length; j = i++) {
    const a = poli[i], b = poli[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) r = !r;
  }
  return r;
}

export type Visao = { olhos: Ponto[][]; luzes: { centro: Ponto; raio: number; poli: Ponto[] }[] | null };

// O que o grupo dos jogadores ve num andar. luzes === null quando a cena esta clara.
export function visaoDoGrupo(c: Cena, andar: Andar, somente?: string): Visao {
  const segs = bloqueiaVista(andar);
  const herois = c.fichas.filter((f) => f.jogador && f.andar === andar.id && (!somente || f.id === somente));
  const olhos = herois.map((f) => visibilidade(f, segs, f.visao));
  if (!c.escuro) return { olhos, luzes: null };
  const fontes = [...andar.luzes, ...c.fichas.filter((f) => f.andar === andar.id && f.luz > 0 && !f.oculto).map((f) => ({ x: f.x, y: f.y, raio: f.luz }))];
  return { olhos, luzes: fontes.map((l) => ({ centro: { x: l.x, y: l.y }, raio: l.raio, poli: visibilidade(l, segs, l.raio) })) };
}

export const visivel = (p: Ponto, v: Visao) => v.olhos.some((o) => dentro(p, o)) && (v.luzes === null || v.luzes.some((l) => dentro(p, l.poli)));

export function explorar(c: Cena): Cena {
  return {
    ...c,
    andares: c.andares.map((a) => {
      const v = visaoDoGrupo(c, a);
      if (!v.olhos.length) return a;
      const visto = new Set(a.explorado);
      for (let x = 0; x < a.largura; x++) for (let y = 0; y < a.altura; y++) if (!visto.has(`${x},${y}`) && visivel({ x: x + 0.5, y: y + 0.5 }, v)) visto.add(`${x},${y}`);
      return visto.size === a.explorado.length ? a : { ...a, explorado: [...visto] };
    }),
  };
}

// Grade hexagonal de topo pontudo com 1 quadrado de largura entre centros vizinhos.
export const HEX_ALT = Math.sqrt(3) / 2;
export function centroHex(p: Ponto): Ponto {
  let melhor = p, dist = Infinity;
  const linha = Math.round(p.y / HEX_ALT - 0.5);
  for (let l = linha - 1; l <= linha + 1; l++) {
    const desl = l & 1 ? 0.5 : 0, col = Math.round(p.x - 0.5 - desl);
    const c = { x: col + 0.5 + desl, y: (l + 0.5) * HEX_ALT };
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    if (d < dist) { dist = d; melhor = c; }
  }
  return melhor;
}
export const encaixar = (p: Ponto, grade: Cena['grade']): Ponto =>
  grade === 'hex' ? centroHex(p) : grade === 'quadrada' ? { x: Math.floor(p.x) + 0.5, y: Math.floor(p.y) + 0.5 } : { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 };

export type Area = 'regua' | 'circulo' | 'cone' | 'linha';
// Cone com largura igual ao comprimento; linha com 1 quadrado de largura.
export function naArea(tipo: Area, de: Ponto, ate: Ponto, p: Ponto): boolean {
  const r = Math.hypot(ate.x - de.x, ate.y - de.y);
  if (tipo === 'regua' || r === 0) return false;
  const vx = p.x - de.x, vy = p.y - de.y, d = Math.hypot(vx, vy);
  if (tipo === 'circulo') return d <= r;
  const ux = (ate.x - de.x) / r, uy = (ate.y - de.y) / r, ao = vx * ux + vy * uy, lado = Math.abs(vx * uy - vy * ux);
  if (ao <= 0 || ao > r) return false;
  return tipo === 'linha' ? lado <= 0.5 : lado <= ao / 2;
}
