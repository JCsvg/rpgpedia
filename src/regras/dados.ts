export type Sorte = (lados: number) => number;
export const sortear: Sorte = (lados) => {
  const limite = Math.floor(0x100000000 / lados) * lados, u = new Uint32Array(1);
  do crypto.getRandomValues(u); while (u[0] >= limite);
  return 1 + (u[0] % lados);
};

export type Rolagem = { expr: string; rotulo: string; dados: { lados: number; valor: number; fora?: boolean }[]; bonus: number; total: number; natural?: number };
export type Modo = 'normal' | 'vantagem' | 'desvantagem';

// Aceita "2d6+1d4-2", "d20+5"
export function rolar(expr: string, rotulo = '', modo: Modo = 'normal', sorte: Sorte = sortear): Rolagem {
  const limpo = expr.replace(/\s+/g, '').toLowerCase();
  if (!/^[+-]?(\d*d\d+|\d+)([+-](\d*d\d+|\d+))*$/.test(limpo)) throw new Error('Use algo como d20+5 ou 2d6+3.');
  const dados: Rolagem['dados'] = [];
  let bonus = 0, total = 0, natural: number | undefined;
  for (const [, sinal, termo] of limpo.matchAll(/([+-]?)(\d*d\d+|\d+)/g)) {
    const s = sinal === '-' ? -1 : 1;
    if (!termo.includes('d')) { bonus += s * +termo; total += s * +termo; continue; }
    const [q, lados] = termo.split('d').map((x, i) => (x === '' && i === 0 ? 1 : +x));
    if (q < 1 || q > 100 || lados < 2 || lados > 1000) throw new Error('De 1 a 100 dados, de 2 a 1000 lados.');
    if (lados === 20 && q === 1 && modo !== 'normal') {
      // p. 282: rola um dado a mais e fica com o maior ou o menor
      const a = sorte(20), b = sorte(20);
      const fica = modo === 'vantagem' ? Math.max(a, b) : Math.min(a, b);
      dados.push({ lados, valor: fica }, { lados, valor: fica === a ? b : a, fora: true });
      natural = fica; total += s * fica;
      continue;
    }
    for (let i = 0; i < q; i++) {
      const valor = sorte(lados);
      dados.push({ lados, valor });
      total += s * valor;
      if (lados === 20 && q === 1) natural = valor;
    }
  }
  return { expr: limpo, rotulo, dados, bonus, total, natural };
}

export const rolarAtributo = (sorte: Sorte = sortear) => {
  const d = [sorte(6), sorte(6), sorte(6), sorte(6)].sort((a, b) => b - a);
  return d[0] + d[1] + d[2];
};
