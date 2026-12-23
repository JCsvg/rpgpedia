import { describe, it, expect } from 'vitest';
import { bloqueiaVista, caminhoLivre, centroHex, dentro, explorar, naArea, paredesComVaos, visaoDoGrupo, visibilidade, visivel } from '../src/mapa/geometria';
import { cenaExemplo, novaCena, novaFicha, sanearCena } from '../src/mapa/modelo';

function sala() {
  const c = novaCena(), a = c.andares[0];
  a.paredes.push({ id: 'p', x1: 5, y1: 0, x2: 5, y2: 10 });
  a.portas.push({ id: 'd', x: 5, y: 3, ori: 'v', larg: 1, janela: false, aberta: false });
  c.fichas.push(novaFicha(a.id, 2, 3, true, 'A'));
  return { c, a };
}

describe('visão', () => {
  it('parede e porta fechada escondem, porta aberta revela', () => {
    const { c, a } = sala();
    const atras = { x: 8, y: 3 };
    expect(visivel(atras, visaoDoGrupo(c, a))).toBe(false);
    a.portas[0].aberta = true;
    expect(visivel(atras, visaoDoGrupo(c, a))).toBe(true);
  });
  it('janela deixa ver mas não passar', () => {
    const { c, a } = sala();
    a.portas[0].janela = true;
    expect(visivel({ x: 8, y: 3 }, visaoDoGrupo(c, a))).toBe(true);
    expect(caminhoLivre(a, { x: 2, y: 3 }, { x: 8, y: 3 })).toBe(false);
    a.portas[0].janela = false; a.portas[0].aberta = true;
    expect(caminhoLivre(a, { x: 2, y: 3 }, { x: 8, y: 3 })).toBe(true);
  });
  it('a porta abre um vão na parede', () => {
    const { a } = sala();
    expect(paredesComVaos(a)).toEqual([[5, 0, 5, 2.5], [5, 3.5, 5, 10]]);
    expect(bloqueiaVista(a)).toHaveLength(3);
  });
  it('no escuro só aparece o que tem luz', () => {
    const { c, a } = sala();
    c.escuro = true;
    c.fichas[0].luz = 1;
    expect(visivel({ x: 2.5, y: 3 }, visaoDoGrupo(c, a))).toBe(true);
    expect(visivel({ x: 2, y: 8 }, visaoDoGrupo(c, a))).toBe(false);
    a.luzes.push({ id: 'l', x: 2, y: 8, raio: 2 });
    expect(visivel({ x: 2, y: 8 }, visaoDoGrupo(c, a))).toBe(true);
  });
  it('alcance limita o polígono', () => {
    const poli = visibilidade({ x: 0, y: 0 }, [], 3);
    expect(dentro({ x: 2.9, y: 0 }, poli)).toBe(true);
    expect(dentro({ x: 3.1, y: 0 }, poli)).toBe(false);
  });
  it('memória de exploração só cresce', () => {
    const { c } = sala();
    const d = explorar(c);
    expect(d.andares[0].explorado).toContain('2,3');
    expect(d.andares[0].explorado).not.toContain('8,3');
    d.fichas = [];
    expect(explorar(d).andares[0].explorado).toContain('2,3');
  });
});

describe('medidas e grade', () => {
  it('círculo, cone e linha', () => {
    const de = { x: 0, y: 0 }, ate = { x: 4, y: 0 };
    expect(naArea('circulo', de, ate, { x: 0, y: 3.9 })).toBe(true);
    expect(naArea('cone', de, ate, { x: 4, y: 1.9 })).toBe(true);
    expect(naArea('cone', de, ate, { x: 1, y: 1 })).toBe(false);
    expect(naArea('linha', de, ate, { x: 3, y: 0.4 })).toBe(true);
    expect(naArea('linha', de, ate, { x: -1, y: 0 })).toBe(false);
  });
  it('centro do hexágono é estável', () => {
    const c = centroHex({ x: 3.2, y: 2.7 });
    expect(centroHex(c)).toEqual(c);
  });
});

describe('importação', () => {
  it('lê uma cena do editor de Revoada', () => {
    const c = sanearCena({ versao: 1, nome: 'Teste', area: [-5, -5, 15, 10], camadas: [
      { tipo: 'chao', x0: 0, y0: 0, x1: 2, y1: 2, textura: 'Floors/Wood_A.png' },
      { tipo: 'parede', x0: 0, y0: 0, x1: 2, y1: 0 }, { tipo: 'porta', x: 1, y: 0, ori: 'h', larg: 1 },
      { tipo: 'movel', rel: 'Furniture/Table_Round_A.png', x: 1, y: 1, larg: 1.5 },
    ] });
    const a = c.andares[0];
    expect([a.largura, a.altura]).toEqual([20, 15]);
    expect(a.pisos['5,5']).toBe('madeira');
    expect(a.paredes[0].x1).toBe(5);
    expect(a.moveis[0].nome).toBe('Table Round A');
  });
  it('ida e volta do mapa próprio, sem aceitar imagem externa', () => {
    const c = cenaExemplo();
    c.andares[0].moveis[0].imagem = 'https://exemplo.invalid/x.png';
    const d = sanearCena(JSON.parse(JSON.stringify(c)));
    expect(d.andares).toHaveLength(2);
    expect(d.andares[0].paredes).toHaveLength(c.andares[0].paredes.length);
    expect(d.andares[0].escadas[0].para).toBe(d.andares[1].id);
    expect(d.andares[0].moveis[0].imagem).toBeUndefined();
    expect(() => sanearCena({ nada: 1 })).toThrow();
  });
});
