import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Camera, desenhar, Medida, tamanhoMovel } from '../mapa/desenho';
import { Area, caminhoLivre, encaixar, explorar, trechoPorta, visaoDoGrupo } from '../mapa/geometria';
import { Andar, Cena, MOVEIS, novaFicha, Piso, Ponto, Som } from '../mapa/modelo';
import { novoId } from '../loja';

export type Ferramenta = 'mover' | 'piso' | 'parede' | 'porta' | 'janela' | 'movel' | 'rotulo' | 'luz' | 'som' | 'escada' | 'jogador' | 'criatura' | 'revelar' | 'apagar' | Area;
export type Pincel = { piso: Piso; movel: string; som: Som; imagem?: string };
const AREAS = ['regua', 'circulo', 'cone', 'linha'];

const distSeg = (p: Ponto, [x1, y1, x2, y2]: [number, number, number, number]) => {
  const dx = x2 - x1, dy = y2 - y1, t = Math.max(0, Math.min(1, ((p.x - x1) * dx + (p.y - y1) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - x1 - t * dx, p.y - y1 - t * dy);
};

type Props = {
  cena: Cena; andarId: string; papel: 'mestre' | 'jogador'; ferramenta: Ferramenta; pincel: Pincel; rotulo: string;
  selecionado?: string; selecionar: (id?: string) => void;
  mudar: (f: (c: Cena) => Cena, historico?: boolean) => void; trocarAndar: (id: string) => void; titulo: string;
};

export function Tela(p: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const andar = p.cena.andares.find((a) => a.id === p.andarId) ?? p.cena.andares[0];
  const [camera, setCamera] = useState<Camera | null>(null);
  const [medida, setMedida] = useState<Medida>(null);
  const [quadro, setQuadro] = useState(0);
  const arrasto = useRef<{ tipo: 'item' | 'camera' | 'parede' | 'pintura' | 'medida'; id?: string; de: Ponto; tela: Ponto; origem?: Ponto; moveu: boolean } | null>(null);
  const [previa, setPrevia] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const visao = useMemo(() => visaoDoGrupo(p.cena, andar), [p.cena, andar]);
  const mestre = p.papel === 'mestre';

  const enquadrar = () => {
    const t = ref.current!, z = Math.min(t.clientWidth / (andar.largura + 1), t.clientHeight / (andar.altura + 1));
    setCamera({ z, x: (t.clientWidth - andar.largura * z) / 2, y: (t.clientHeight - andar.altura * z) / 2 });
  };
  useLayoutEffect(enquadrar, [andar.id, andar.largura, andar.altura]);
  useEffect(() => {
    const t = ref.current!;
    const obs = new ResizeObserver(() => {
      const dpr = devicePixelRatio || 1;
      t.width = Math.max(1, t.clientWidth * dpr); t.height = Math.max(1, t.clientHeight * dpr);
      enquadrar(); setQuadro((q) => q + 1);
    });
    obs.observe(t);
    document.fonts?.ready.then(() => setQuadro((q) => q + 1));
    return () => obs.disconnect();
  }, [andar.id]);
  useEffect(() => {
    if (!camera || !ref.current) return;
    const previsto = previa ? { ...andar, paredes: [...andar.paredes, { id: 'previa', ...previa }] } : andar;
    desenhar(ref.current, { cena: p.cena, andar: previsto, papel: p.papel, camera, visao, selecionado: p.selecionado, medida, aoCarregar: () => setQuadro((q) => q + 1) });
  }, [p.cena, andar, camera, medida, previa, p.selecionado, p.papel, quadro, visao]);

  const zoom = (fator: number, cx?: number, cy?: number) => setCamera((c) => {
    if (!c) return c;
    const t = ref.current!, x = cx ?? t.clientWidth / 2, y = cy ?? t.clientHeight / 2, z = Math.max(8, Math.min(140, c.z * fator));
    return { z, x: x - ((x - c.x) * z) / c.z, y: y - ((y - c.y) * z) / c.z };
  });
  useEffect(() => {
    const t = ref.current!;
    const roda = (e: WheelEvent) => { e.preventDefault(); const r = t.getBoundingClientRect(); zoom(e.deltaY < 0 ? 1.12 : 0.89, e.clientX - r.left, e.clientY - r.top); };
    t.addEventListener('wheel', roda, { passive: false });
    return () => t.removeEventListener('wheel', roda);
  }, []);

  const ponto = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect(), c = camera!;
    const tela = { x: e.clientX - r.left, y: e.clientY - r.top };
    return { tela, mundo: { x: (tela.x - c.x) / c.z, y: (tela.y - c.y) / c.z } };
  };
  const noAndar = (f: (a: Andar) => Andar) => (c: Cena) => ({ ...c, andares: c.andares.map((a) => (a.id === andar.id ? f(a) : a)) });
  const meio = (v: number) => Math.round(v * 2) / 2;

  const achar = (q: Ponto) => {
    const perto = (i: Ponto, r = 0.55) => Math.hypot(i.x - q.x, i.y - q.y) <= r;
    const ficha = [...p.cena.fichas].reverse().find((f) => f.andar === andar.id && perto(f) && (mestre || f.jogador));
    if (ficha) return { id: ficha.id, tipo: 'ficha' as const };
    const porta = andar.portas.find((d) => distSeg(q, trechoPorta(d)) < 0.35);
    if (porta) return { id: porta.id, tipo: 'porta' as const };
    const escada = andar.escadas.find((e) => perto(e, 0.6));
    if (escada) return { id: escada.id, tipo: 'escada' as const };
    if (!mestre) return null;
    const solto = [...andar.rotulos, ...andar.luzes, ...andar.sons].find((i) => perto(i));
    if (solto) return { id: solto.id, tipo: 'solto' as const };
    const movel = [...andar.moveis].reverse().find((m) => { const { l, a } = tamanhoMovel(m), t = (-m.rot * Math.PI) / 180, dx = q.x - m.x, dy = q.y - m.y; return Math.abs(dx * Math.cos(t) - dy * Math.sin(t)) <= l / 2 && Math.abs(dx * Math.sin(t) + dy * Math.cos(t)) <= a / 2; });
    if (movel) return { id: movel.id, tipo: 'movel' as const };
    const parede = andar.paredes.find((w) => distSeg(q, [w.x1, w.y1, w.x2, w.y2]) < 0.25);
    return parede ? { id: parede.id, tipo: 'parede' as const } : null;
  };

  const apagar = (q: Ponto) => {
    const a = achar(q), chave = `${Math.floor(q.x)},${Math.floor(q.y)}`;
    p.mudar((c) => {
      if (a?.tipo === 'ficha') return { ...c, fichas: c.fichas.filter((f) => f.id !== a.id) };
      return noAndar((an) => {
        if (!a) { const pisos = { ...an.pisos }; delete pisos[chave]; return { ...an, pisos }; }
        const sem = <T extends { id: string }>(l: T[]) => l.filter((i) => i.id !== a.id);
        return { ...an, paredes: sem(an.paredes), portas: sem(an.portas), moveis: sem(an.moveis), rotulos: sem(an.rotulos), luzes: sem(an.luzes), sons: sem(an.sons), escadas: sem(an.escadas) };
      })(c);
    });
  };
  const pintar = (q: Ponto, primeiro: boolean) => {
    const x = Math.floor(q.x), y = Math.floor(q.y), k = `${x},${y}`;
    if (x < 0 || y < 0 || x >= andar.largura || y >= andar.altura) return;
    if (p.ferramenta === 'piso') { if (andar.pisos[k] !== p.pincel.piso) p.mudar(noAndar((a) => ({ ...a, pisos: { ...a.pisos, [k]: p.pincel.piso } })), primeiro); }
    else if (p.ferramenta === 'revelar') { if (!andar.explorado.includes(k)) p.mudar(noAndar((a) => ({ ...a, explorado: [...a.explorado, k] })), primeiro); }
  };

  const baixo = (e: React.PointerEvent) => {
    if (!camera) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const { tela, mundo: q } = ponto(e);
    if (e.button !== 0) { arrasto.current = { tipo: 'camera', de: q, tela, moveu: false }; return; }
    const f = p.ferramenta;
    if (AREAS.includes(f)) { arrasto.current = { tipo: 'medida', de: encaixar(q, p.cena.grade), tela, moveu: false }; setMedida(null); return; }
    if (f === 'mover' || !mestre) {
      const a = achar(q);
      if (a && (mestre ? a.tipo !== 'parede' : a.tipo === 'ficha')) {
        const item = [...p.cena.fichas, ...andar.moveis, ...andar.rotulos, ...andar.luzes, ...andar.sons, ...andar.escadas].find((i) => i.id === a.id);
        arrasto.current = { tipo: item ? 'item' : 'camera', id: a.id, de: q, tela, origem: item && { x: item.x, y: item.y }, moveu: false };
        if (a.tipo !== 'porta') p.selecionar(a.id);
      } else arrasto.current = { tipo: 'camera', id: a?.id, de: q, tela, moveu: false };
      if (!a) p.selecionar(undefined);
      return;
    }
    if (f === 'piso' || f === 'revelar') { arrasto.current = { tipo: 'pintura', de: q, tela, moveu: false }; pintar(q, true); }
    else if (f === 'parede') arrasto.current = { tipo: 'parede', de: { x: meio(q.x), y: meio(q.y) }, tela, moveu: false };
    else if (f === 'apagar') apagar(q);
    else if (f === 'porta' || f === 'janela') {
      const w = andar.paredes.find((w) => distSeg(q, [w.x1, w.y1, w.x2, w.y2]) < 0.4);
      if (!w) return;
      const h = w.y1 === w.y2;
      p.mudar(noAndar((a) => ({ ...a, portas: [...a.portas, { id: novoId(), ori: h ? 'h' : 'v', x: h ? meio(q.x) : w.x1, y: h ? w.y1 : meio(q.y), larg: 1, janela: f === 'janela', aberta: false }] })));
    } else {
      const at = encaixar(q, p.cena.grade), id = novoId();
      if (f === 'jogador' || f === 'criatura') {
        const n = p.cena.fichas.filter((x) => x.jogador === (f === 'jogador')).length + 1;
        p.mudar((c) => ({ ...c, fichas: [...c.fichas, { ...novaFicha(andar.id, at.x, at.y, f === 'jogador', (f === 'jogador' ? 'Jogador ' : 'Criatura ') + n), id }] }));
      } else if (f === 'movel') {
        const imagem = p.pincel.movel === 'imagem' ? p.pincel.imagem : undefined;
        p.mudar(noAndar((a) => ({ ...a, moveis: [...a.moveis, { id, tipo: imagem ? 'imagem' : p.pincel.movel in MOVEIS ? p.pincel.movel : 'mesa', imagem, l: 2, a: 2, x: meio(q.x), y: meio(q.y), rot: 0, escala: 1 }] })));
      } else if (f === 'rotulo') p.mudar(noAndar((a) => ({ ...a, rotulos: [...a.rotulos, { id, x: q.x, y: q.y, texto: p.rotulo || 'Rótulo' }] })));
      else if (f === 'luz') p.mudar(noAndar((a) => ({ ...a, luzes: [...a.luzes, { id, x: at.x, y: at.y, raio: 4 }] })));
      else if (f === 'som') p.mudar(noAndar((a) => ({ ...a, sons: [...a.sons, { id, x: at.x, y: at.y, raio: 6, som: p.pincel.som }] })));
      else if (f === 'escada') {
        const i = p.cena.andares.findIndex((a) => a.id === andar.id), destino = p.cena.andares[(i + 1) % p.cena.andares.length];
        if (destino.id === andar.id) return alert('Crie outro andar antes de colocar a escada.');
        p.mudar(noAndar((a) => ({ ...a, escadas: [...a.escadas, { id, x: at.x, y: at.y, para: destino.id }] })));
      }
      p.selecionar(id);
    }
  };

  const mover = (e: React.PointerEvent) => {
    const a = arrasto.current;
    if (!a || !camera) return;
    const { tela, mundo: q } = ponto(e);
    if (!a.moveu && Math.hypot(tela.x - a.tela.x, tela.y - a.tela.y) < 4) return;
    a.moveu = true;
    if (a.tipo === 'camera') { const d = { x: tela.x - a.tela.x, y: tela.y - a.tela.y }; a.tela = tela; setCamera((c) => c && { ...c, x: c.x + d.x, y: c.y + d.y }); }
    else if (a.tipo === 'pintura') pintar(q, false);
    else if (a.tipo === 'medida') setMedida({ tipo: p.ferramenta as Area, de: a.de, ate: encaixar(q, p.cena.grade) });
    else if (a.tipo === 'parede') {
      const x = meio(q.x), y = meio(q.y), h = Math.abs(x - a.de.x) >= Math.abs(y - a.de.y);
      setPrevia({ x1: a.de.x, y1: a.de.y, x2: h ? x : a.de.x, y2: h ? a.de.y : y });
    } else if (a.origem) {
      const alvo = { x: a.origem.x + q.x - a.de.x, y: a.origem.y + q.y - a.de.y };
      const ficha = p.cena.fichas.find((f) => f.id === a.id);
      const final = ficha ? encaixar(alvo, p.cena.grade) : { x: meio(alvo.x), y: meio(alvo.y) };
      // jogador nao atravessa parede nem porta fechada; o mestre pode
      if (ficha && !mestre && !caminhoLivre(andar, ficha, final)) return;
      p.mudar((c) => {
        if (ficha) return explorar({ ...c, fichas: c.fichas.map((f) => (f.id === a.id ? { ...f, ...final } : f)) });
        const em = <T extends { id: string }>(l: T[]) => l.map((i) => (i.id === a.id ? { ...i, ...final } : i));
        return noAndar((an) => ({ ...an, moveis: em(an.moveis), rotulos: em(an.rotulos), luzes: em(an.luzes), sons: em(an.sons), escadas: em(an.escadas) }))(c);
      }, false);
    }
  };

  const alto = () => {
    const a = arrasto.current;
    arrasto.current = null;
    if (!a) return;
    if (a.tipo === 'parede') {
      if (previa && (previa.x1 !== previa.x2 || previa.y1 !== previa.y2)) p.mudar(noAndar((an) => ({ ...an, paredes: [...an.paredes, { id: novoId(), ...previa }] })));
      setPrevia(null);
      return;
    }
    if (a.moveu || !a.id) return;
    // clique sem arrastar: porta abre ou fecha, escada muda de andar
    const porta = andar.portas.find((d) => d.id === a.id), escada = andar.escadas.find((d) => d.id === a.id);
    const alcanca = (x: Ponto) => mestre || p.cena.fichas.some((f) => f.jogador && f.andar === andar.id && Math.hypot(f.x - x.x, f.y - x.y) <= 2.1);
    if (porta && !porta.janela && alcanca(porta)) p.mudar((c) => explorar(noAndar((an) => ({ ...an, portas: an.portas.map((d) => (d.id === porta.id ? { ...d, aberta: !d.aberta } : d)) }))(c)));
    else if (escada && alcanca(escada)) {
      const destino = p.cena.andares.find((x) => x.id === escada.para);
      if (!destino) return;
      const chegada = destino.escadas.find((x) => x.para === andar.id) ?? escada;
      // quem esta em cima ou ao lado da escada desce junto
      p.mudar((c) => explorar({ ...c, fichas: c.fichas.map((f) => (f.jogador && f.andar === andar.id && Math.hypot(f.x - escada.x, f.y - escada.y) <= 2.1 ? { ...f, andar: destino.id, x: chegada.x + (f.x - escada.x), y: chegada.y + (f.y - escada.y) } : f)) }));
      p.trocarAndar(destino.id);
    }
  };

  return (
    <figure className={'mesa-tela ' + p.papel}>
      <figcaption>{p.titulo}
        <span><button aria-label="Aproximar" onClick={() => zoom(1.25)}>+</button><button aria-label="Afastar" onClick={() => zoom(0.8)}>−</button><button onClick={enquadrar}>Ajustar</button></span>
      </figcaption>
      <canvas ref={ref} data-papel={p.papel} aria-label={`Mapa na visão do ${p.papel}`} onPointerDown={baixo} onPointerMove={mover} onPointerUp={alto} onPointerCancel={alto} onContextMenu={(e) => e.preventDefault()} />
    </figure>
  );
}
