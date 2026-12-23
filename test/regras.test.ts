import { describe, it, expect } from 'vitest';
import { Base, CUSTO, derivados, errosFicha, mod, pontosGastos, treino, zeros, bonusTeste } from '../src/regras/fm';
import { rolar, rolarAtributo } from '../src/regras/dados';

const nanami: Base = {
  nivel: 1, esp: 'combate', origem: 'inato', chave: 'for',
  atributos: { for: 15, con: 14, int: 13, des: 12, sab: 10, pre: 8 },
  escolhaOrigem: { con: 2, for: 1 }, deNivel: {}, pericias: {}, resistencias: {},
  outros: { pv: 0, pe: 0, defesa: 0, iniciativa: 0 },
};

describe('ficha', () => {
  it('reproduz o exemplo do livro no nível 1', () => {
    const d = derivados(nanami);
    expect([d.valores.for, d.valores.con, d.pv, d.pe, d.defesa, d.iniciativa]).toEqual([16, 16, 15, 4, 11, 1]);
    expect(errosFicha(nanami, 'fixos')).toEqual([]);
  });
  it('modificadores da tabela', () => {
    expect([1, 8, 9, 10, 11, 12, 30].map(mod)).toEqual([-5, -1, -1, 0, 0, 1, 10]);
  });
  it('bônus de treinamento sobe nos níveis 5, 9, 13 e 17', () => {
    expect([1, 4, 5, 9, 13, 17, 20].map(treino)).toEqual([2, 2, 3, 4, 5, 6, 6]);
    expect(bonusTeste(3, 5, 2)).toBe(3 + 2 + 3 + 1);
  });
  it('PV e PE por nível, com o modificador de energia somado uma vez', () => {
    const d = derivados({ ...nanami, esp: 'tecnica', chave: 'int', nivel: 5 });
    expect(d.pv).toBe(10 + 3 + 4 * (5 + 3));
    expect(d.pe).toBe(6 * 5 + 1);
    expect(derivados({ ...nanami, origem: 'gojo', nivel: 6 }).pe).toBe(4 * 6 + 3);
    expect(derivados({ ...nanami, nivel: 2, rolagensPv: [10] }).pv).toBe(15 + 13);
  });
  it('compra por pontos', () => {
    const base = { for: 15, des: 12, con: 11, int: 10, sab: 10, pre: 10 };
    expect(pontosGastos(base)).toBe(CUSTO[15] + CUSTO[12] + CUSTO[11]);
    expect(errosFicha({ ...nanami, atributos: { ...base, int: 15 } }, 'pontos')[0]).toMatch(/estourou/);
    expect(errosFicha({ ...nanami, atributos: { ...zeros(), ...base, for: 16 } }, 'pontos')[0]).toMatch(/entre 8 e 15/);
  });
  it('valida origem e Restringido', () => {
    expect(errosFicha({ ...nanami, origem: 'gojo' }, 'fixos')[0]).toMatch(/clã/);
    expect(errosFicha({ ...nanami, origem: 'restringido', escolhaOrigem: { for: 2 } }, 'fixos').join()).toMatch(/andam juntas/);
  });
});

describe('dados', () => {
  const fila = (...v: number[]) => () => v.shift()!;
  it('soma dados e bônus', () => {
    expect(rolar('2d6+3', '', 'normal', fila(4, 5)).total).toBe(12);
    expect(rolar('d20-1', '', 'normal', fila(20)).natural).toBe(20);
  });
  it('vantagem e desvantagem', () => {
    expect(rolar('d20+2', '', 'vantagem', fila(12, 18)).total).toBe(20);
    expect(rolar('d20', '', 'desvantagem', fila(12, 18)).total).toBe(12);
  });
  it('recusa expressão estranha', () => {
    expect(() => rolar('alert(1)')).toThrow();
    expect(() => rolar('1000d6')).toThrow();
  });
  it('4d6 descarta o menor', () => expect(rolarAtributo(fila(6, 4, 3, 2))).toBe(13));
});
