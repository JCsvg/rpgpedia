import { useEffect, useSyncExternalStore } from 'react';
// Tudo fica no navegador (localStorage). Abas abertas se atualizam pelo evento "storage".
const ouvintes = new Set<() => void>();
const cache = new Map<string, { texto: string | null; valor: unknown }>();
function ler<T>(chave: string, inicial: T): T {
  let texto: string | null = null;
  try { texto = localStorage.getItem('rpgpedia:' + chave); } catch { /* modo privado */ }
  const c = cache.get(chave);
  if (c && c.texto === texto) return c.valor as T;
  let valor: T = inicial;
  if (texto) try { valor = JSON.parse(texto); } catch { /* dado corrompido: volta ao inicial */ }
  cache.set(chave, { texto, valor });
  return valor;
}
export function gravar<T>(chave: string, valor: T) {
  const texto = JSON.stringify(valor);
  try { localStorage.setItem('rpgpedia:' + chave, texto); } catch { alert('O navegador ficou sem espaço. Exporte e apague algo.'); return; }
  cache.set(chave, { texto, valor });
  ouvintes.forEach((f) => f());
}
export const obter = ler;
export function useLoja<T>(chave: string, inicial: T): [T, (v: T | ((a: T) => T)) => void] {
  const valor = useSyncExternalStore((f) => {
    ouvintes.add(f);
    addEventListener('storage', f);
    return () => { ouvintes.delete(f); removeEventListener('storage', f); };
  }, () => ler(chave, inicial));
  useEffect(() => { if (localStorage.getItem('rpgpedia:' + chave) === null) gravar(chave, inicial); }, [chave]);
  return [valor, (v) => gravar(chave, typeof v === 'function' ? (v as (a: T) => T)(ler(chave, inicial)) : v)];
}
export const novoId = () => Math.random().toString(36).slice(2, 10);

export function baixar(nome: string, conteudo: string | Blob, tipo = 'application/json') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type: tipo }));
  a.download = nome.replace(/[^\p{L}\p{N}.-]+/gu, '-');
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
