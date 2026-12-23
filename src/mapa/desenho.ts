import { Area, centroHex, HEX_ALT, naArea, trechoPorta, Visao, visivel } from './geometria';
import { Andar, Cena, METROS, MOVEIS, Movel, PISOS, Ponto } from './modelo';

// O mapa e desenhado como pagina de manga: traco preto, reticula e um unico azul.
export type Camera = { x: number; y: number; z: number }; // z = pixels por quadrado
export type Medida = { tipo: Area; de: Ponto; ate: Ponto } | null;
const TINTA = '#0a0a0a', AZUL = '#2438e8';
const imagens = new Map<string, HTMLImageElement>();

function reticula(ctx: CanvasRenderingContext2D, passo: number, raio: number, cor: string) {
  const c = document.createElement('canvas');
  c.width = c.height = passo;
  const g = c.getContext('2d')!;
  g.fillStyle = cor;
  for (const [x, y] of [[0, 0], [passo, 0], [0, passo], [passo, passo], [passo / 2, passo / 2]]) { g.beginPath(); g.arc(x, y, raio, 0, 7); g.fill(); }
  return ctx.createPattern(c, 'repeat')!;
}
const caminho = (ctx: CanvasRenderingContext2D, p: Ponto[]) => { ctx.beginPath(); p.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath(); };
const linha = (ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };

export const tamanhoMovel = (m: Movel) => {
  const base = MOVEIS[m.tipo as keyof typeof MOVEIS] ?? { l: m.l ?? 1, a: m.a ?? 1 };
  return { l: base.l * m.escala, a: base.a * m.escala };
};

function movel(ctx: CanvasRenderingContext2D, m: Movel, aoCarregar: () => void) {
  const { l, a } = tamanhoMovel(m), w = l / 2, h = a / 2;
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.rotate((m.rot * Math.PI) / 180);
  ctx.lineWidth = 0.06; ctx.strokeStyle = TINTA; ctx.fillStyle = '#fff';
  const caixa = (x: number, y: number, lx: number, ay: number) => { ctx.fillRect(x, y, lx, ay); ctx.strokeRect(x, y, lx, ay); };
  const bola = (x: number, y: number, r: number) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke(); };
  if (m.imagem) {
    let img = imagens.get(m.imagem);
    if (!img) { img = new Image(); img.onload = aoCarregar; img.src = m.imagem; imagens.set(m.imagem, img); }
    if (img.complete && img.naturalWidth) ctx.drawImage(img, -w, -h, l, a);
  } else if (m.tipo === 'arvore') {
    ctx.fillStyle = '#fff'; bola(0, 0, w);
    for (let i = 0; i < 7; i++) linha(ctx, 0, 0, Math.cos(i * 0.9) * w * 0.8, Math.sin(i * 0.9) * w * 0.8);
  } else if (m.tipo === 'pilar') { ctx.fillStyle = TINTA; bola(0, 0, w); }
  else {
    caixa(-w, -h, l, a);
    if (m.tipo === 'cama') { caixa(-w + 0.12, -h + 0.12, l - 0.24, a * 0.2); linha(ctx, -w, -h + a * 0.42, w, -h + a * 0.42); }
    else if (m.tipo === 'sofa') { caixa(-w, -h, l, a * 0.3); linha(ctx, 0, -h + a * 0.3, 0, h); }
    else if (m.tipo === 'cadeira') caixa(-w, h - a * 0.22, l, a * 0.22);
    else if (m.tipo === 'estante') for (let x = -w + 0.25; x < w; x += 0.25) linha(ctx, x, -h, x, h);
    else if (m.tipo === 'armario') { linha(ctx, 0, -h, 0, h); bola(-0.12, 0, 0.05); bola(0.12, 0, 0.05); }
    else if (m.tipo === 'caixa') { linha(ctx, -w, -h, w, h); linha(ctx, w, -h, -w, h); }
    else if (m.tipo === 'pia') bola(0, 0, Math.min(w, h) * 0.65);
    else if (m.tipo === 'vaso') { caixa(-w, -h, l, a * 0.3); bola(0, a * 0.12, w * 0.8); }
    else if (m.tipo === 'carro') { caixa(-w * 0.8, -h * 0.45, l * 0.8, a * 0.55); for (const s of [-1, 1]) linha(ctx, s * w * 0.5, -h, s * w * 0.5, -h * 0.8); }
    else if (m.tipo === 'altar') { bola(0, 0, h * 0.7); linha(ctx, -w, 0, w, 0); }
    else if (m.tipo === 'tapete') ctx.strokeRect(-w + 0.18, -h + 0.18, l - 0.36, a - 0.36);
    else if (m.tipo === 'balcao') linha(ctx, -w, h - 0.18, w, h - 0.18);
  }
  if (m.tipo === 'bloco' && m.nome) { ctx.fillStyle = TINTA; ctx.font = '0.22px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(m.nome, 0, 0.08, Math.max(l, 1)); }
  if (m.gm) { ctx.strokeStyle = AZUL; ctx.setLineDash([0.18, 0.12]); ctx.strokeRect(-w - 0.1, -h - 0.1, l + 0.2, a + 0.2); }
  ctx.restore();
}

export type Opcoes = { cena: Cena; andar: Andar; papel: 'mestre' | 'jogador'; camera: Camera; visao: Visao; selecionado?: string; medida: Medida; aoCarregar: () => void };

export function desenhar(tela: HTMLCanvasElement, o: Opcoes) {
  const { cena, andar, papel, camera, visao } = o, mestre = papel === 'mestre';
  const ctx = tela.getContext('2d')!, dpr = tela.width / tela.clientWidth || 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = mestre ? '#dcdcdf' : TINTA;
  ctx.fillRect(0, 0, tela.width, tela.height);
  const mundo = (c: CanvasRenderingContext2D) => c.setTransform(dpr * camera.z, 0, 0, dpr * camera.z, dpr * camera.x, dpr * camera.y);
  mundo(ctx);
  const W = andar.largura, H = andar.altura;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);

  for (const [chave, piso] of Object.entries(andar.pisos)) {
    const [x, y] = chave.split(',').map(Number);
    ctx.fillStyle = PISOS[piso]; ctx.fillRect(x, y, 1.02, 1.02);
    ctx.strokeStyle = 'rgba(10,10,10,.28)'; ctx.lineWidth = 0.02;
    if (piso === 'madeira') for (const dy of [0.33, 0.66]) linha(ctx, x, y + dy, x + 1, y + dy);
    else if (piso === 'ladrilho') { linha(ctx, x + 0.5, y, x + 0.5, y + 1); linha(ctx, x, y + 0.5, x + 1, y + 0.5); }
    else if (piso === 'agua') { ctx.beginPath(); ctx.arc(x + 0.5, y + 0.35, 0.3, 0.4, 2.7); ctx.stroke(); }
    else if (piso === 'grama') for (const [a, b] of [[0.25, 0.3], [0.7, 0.75]]) { linha(ctx, x + a, y + b, x + a - 0.08, y + b - 0.14); linha(ctx, x + a, y + b, x + a + 0.08, y + b - 0.14); }
  }

  // grade
  ctx.strokeStyle = 'rgba(10,10,10,.18)'; ctx.lineWidth = 1 / camera.z;
  if (cena.grade === 'quadrada') {
    for (let x = 0; x <= W; x++) linha(ctx, x, 0, x, H);
    for (let y = 0; y <= H; y++) linha(ctx, 0, y, W, y);
  } else if (cena.grade === 'hex') {
    const r = 1 / Math.sqrt(3);
    for (let l = 0; (l + 0.5) * HEX_ALT < H; l++)
      for (let col = 0; col + 0.5 + (l & 1 ? 0.5 : 0) < W; col++) {
        const c = centroHex({ x: col + 0.5 + (l & 1 ? 0.5 : 0), y: (l + 0.5) * HEX_ALT });
        caminho(ctx, Array.from({ length: 6 }, (_, i) => ({ x: c.x + r * Math.sin((i * Math.PI) / 3), y: c.y + r * Math.cos((i * Math.PI) / 3) })));
        ctx.stroke();
      }
  }

  for (const m of andar.moveis) if (mestre || !m.gm) movel(ctx, m, o.aoCarregar);
  for (const e of andar.escadas) {
    ctx.fillStyle = '#fff'; ctx.strokeStyle = TINTA; ctx.lineWidth = 0.06;
    ctx.fillRect(e.x - 0.5, e.y - 0.5, 1, 1); ctx.strokeRect(e.x - 0.5, e.y - 0.5, 1, 1);
    for (let i = 1; i < 5; i++) linha(ctx, e.x - 0.5, e.y - 0.5 + i * 0.2, e.x + 0.5 - i * 0.1, e.y - 0.5 + i * 0.2);
  }

  ctx.lineCap = 'round'; ctx.strokeStyle = TINTA; ctx.lineWidth = 0.22;
  for (const w of andar.paredes) linha(ctx, w.x1, w.y1, w.x2, w.y2);
  ctx.lineCap = 'butt';
  for (const p of andar.portas) {
    const [x1, y1, x2, y2] = trechoPorta(p);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.28; linha(ctx, x1, y1, x2, y2);
    ctx.strokeStyle = TINTA;
    if (p.janela) { ctx.lineWidth = 0.05; const dx = p.ori === 'v' ? 0.09 : 0, dy = p.ori === 'h' ? 0.09 : 0; linha(ctx, x1 - dx, y1 - dy, x2 - dx, y2 - dy); linha(ctx, x1 + dx, y1 + dy, x2 + dx, y2 + dy); }
    else if (p.aberta) { ctx.lineWidth = 0.1; linha(ctx, x1, y1, x1 + (p.ori === 'v' ? p.larg : 0), y1 + (p.ori === 'h' ? p.larg : 0)); ctx.lineWidth = 0.03; ctx.beginPath(); ctx.arc(x1, y1, p.larg, 0, Math.PI / 2); ctx.stroke(); }
    else { ctx.lineWidth = 0.14; ctx.strokeStyle = '#8a5a2b'; linha(ctx, x1, y1, x2, y2); }
  }

  ctx.textAlign = 'center';
  for (const r of andar.rotulos) if (mestre || !r.gm) {
    ctx.font = "0.55px 'Dela Gothic One', sans-serif";
    ctx.lineWidth = 0.14; ctx.strokeStyle = '#fff'; ctx.strokeText(r.texto, r.x, r.y);
    ctx.fillStyle = r.gm ? AZUL : TINTA; ctx.fillText(r.texto, r.x, r.y);
  }
  if (mestre) {
    ctx.lineWidth = 0.05; ctx.strokeStyle = AZUL; ctx.setLineDash([0.2, 0.2]);
    for (const s of andar.sons) { ctx.beginPath(); ctx.arc(s.x, s.y, s.raio, 0, 7); ctx.stroke(); ctx.fillStyle = AZUL; ctx.font = '0.6px sans-serif'; ctx.fillText('♪', s.x, s.y + 0.2); }
    ctx.setLineDash([]);
    for (const l of andar.luzes) { ctx.fillStyle = '#ffd400'; ctx.strokeStyle = TINTA; ctx.beginPath(); ctx.arc(l.x, l.y, 0.25, 0, 7); ctx.fill(); ctx.stroke(); }
  }

  // nevoa e escuridao
  const sombra = document.createElement('canvas');
  sombra.width = tela.width; sombra.height = tela.height;
  const s = sombra.getContext('2d')!;
  const temVisao = cena.nevoa || cena.escuro;
  if (temVisao) {
    const visto = document.createElement('canvas');
    visto.width = tela.width; visto.height = tela.height;
    const v = visto.getContext('2d')!;
    mundo(v); v.fillStyle = '#000';
    for (const olho of visao.olhos) { caminho(v, olho); v.fill(); }
    if (visao.luzes) {
      const luz = document.createElement('canvas');
      luz.width = tela.width; luz.height = tela.height;
      const g = luz.getContext('2d')!;
      mundo(g);
      for (const l of visao.luzes) {
        g.save(); caminho(g, l.poli); g.clip();
        const grad = g.createRadialGradient(l.centro.x, l.centro.y, l.raio * 0.6, l.centro.x, l.centro.y, l.raio);
        grad.addColorStop(0, 'rgba(0,0,0,1)'); grad.addColorStop(1, 'rgba(0,0,0,0.35)');
        g.fillStyle = grad; g.beginPath(); g.arc(l.centro.x, l.centro.y, l.raio, 0, 7); g.fill(); g.restore();
      }
      v.setTransform(1, 0, 0, 1, 0, 0); v.globalCompositeOperation = 'destination-in'; v.drawImage(luz, 0, 0);
    }
    s.fillStyle = mestre ? reticula(s, Math.round(7 * dpr), 1.1 * dpr, 'rgba(10,10,10,.4)') : TINTA;
    s.fillRect(0, 0, sombra.width, sombra.height);
    if (!mestre) { s.fillStyle = reticula(s, Math.round(9 * dpr), 1.1 * dpr, '#3a3a44'); s.fillRect(0, 0, sombra.width, sombra.height); }
    if (!mestre) {
      // lugares ja vistos ficam em reticula: o grupo lembra a planta, mas nao o que esta la agora
      mundo(s); s.globalCompositeOperation = 'destination-out'; s.fillStyle = 'rgba(0,0,0,.45)';
      for (const k of andar.explorado) { const [x, y] = k.split(',').map(Number); s.fillRect(x, y, 1.02, 1.02); }
      s.setTransform(1, 0, 0, 1, 0, 0);
    }
    s.globalCompositeOperation = 'destination-out'; s.drawImage(visto, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(sombra, 0, 0); mundo(ctx);
  }

  const m = o.medida;
  const alvos = new Set(m ? cena.fichas.filter((f) => f.andar === andar.id && naArea(m.tipo, m.de, m.ate, f)).map((f) => f.id) : []);
  for (const f of cena.fichas) {
    if (f.andar !== andar.id) continue;
    if (!mestre && !f.jogador && (f.oculto || (temVisao && !visivel(f, visao)))) continue;
    ctx.save();
    ctx.globalAlpha = f.oculto ? 0.5 : 1;
    if (alvos.has(f.id)) { ctx.fillStyle = 'rgba(224,0,42,.35)'; ctx.beginPath(); ctx.arc(f.x, f.y, 0.75, 0, 7); ctx.fill(); }
    ctx.fillStyle = f.cor; ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.1;
    ctx.beginPath();
    if (f.jogador) ctx.arc(f.x, f.y, 0.42, 0, 7);
    else for (let i = 0; i < 14; i++) { const r = i % 2 ? 0.34 : 0.52, t = (i * Math.PI) / 7; ctx[i ? 'lineTo' : 'moveTo'](f.x + r * Math.cos(t), f.y + r * Math.sin(t)); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = "0.42px 'Dela Gothic One', sans-serif"; ctx.textAlign = 'center';
    ctx.fillText(f.nome.slice(0, 1).toUpperCase(), f.x, f.y + 0.15);
    ctx.font = "0.34px 'Zen Kaku Gothic New', sans-serif"; ctx.lineWidth = 0.1; ctx.strokeStyle = '#fff'; ctx.fillStyle = TINTA;
    ctx.strokeText(f.nome, f.x, f.y + 0.85); ctx.fillText(f.nome, f.x, f.y + 0.85);
    ctx.restore();
  }

  if (o.selecionado) {
    const alvo = [...cena.fichas, ...andar.moveis, ...andar.rotulos, ...andar.luzes, ...andar.sons, ...andar.escadas].find((i) => i.id === o.selecionado);
    if (alvo) { ctx.strokeStyle = AZUL; ctx.lineWidth = 0.09; ctx.setLineDash([0.22, 0.12]); ctx.strokeRect(alvo.x - 0.65, alvo.y - 0.65, 1.3, 1.3); ctx.setLineDash([]); }
  }

  if (m) {
    const r = Math.hypot(m.ate.x - m.de.x, m.ate.y - m.de.y), t = Math.atan2(m.ate.y - m.de.y, m.ate.x - m.de.x);
    ctx.fillStyle = 'rgba(36,56,232,.22)'; ctx.strokeStyle = AZUL; ctx.lineWidth = 0.08;
    ctx.beginPath();
    if (m.tipo === 'circulo') ctx.arc(m.de.x, m.de.y, r, 0, 7);
    else if (m.tipo === 'cone') { const a = Math.atan(0.5), h = r / Math.cos(a); ctx.moveTo(m.de.x, m.de.y); ctx.lineTo(m.de.x + h * Math.cos(t - a), m.de.y + h * Math.sin(t - a)); ctx.lineTo(m.de.x + h * Math.cos(t + a), m.de.y + h * Math.sin(t + a)); ctx.closePath(); }
    else if (m.tipo === 'linha') { const dx = -Math.sin(t) * 0.5, dy = Math.cos(t) * 0.5; ctx.moveTo(m.de.x + dx, m.de.y + dy); ctx.lineTo(m.ate.x + dx, m.ate.y + dy); ctx.lineTo(m.ate.x - dx, m.ate.y - dy); ctx.lineTo(m.de.x - dx, m.de.y - dy); ctx.closePath(); }
    else { ctx.moveTo(m.de.x, m.de.y); ctx.lineTo(m.ate.x, m.ate.y); }
    if (m.tipo !== 'regua') ctx.fill();
    ctx.stroke();
    ctx.font = "0.55px 'Dela Gothic One', sans-serif"; ctx.textAlign = 'center';
    const txt = `${(r * METROS).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} m`;
    ctx.lineWidth = 0.18; ctx.strokeStyle = '#fff'; ctx.strokeText(txt, m.ate.x, m.ate.y - 0.4); ctx.fillStyle = AZUL; ctx.fillText(txt, m.ate.x, m.ate.y - 0.4);
  }
}
