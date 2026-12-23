import { novoId, obter, gravar } from './loja';

export type Tipo = 'personagem' | 'mapa' | 'técnica';
export type Publicacao = {
  id: string; tipo: Tipo; nome: string; autor: string; versoes: { dado: unknown; quando: string }[];
  favorito: boolean; nota: number; comentarios: { texto: string; quando: string }[];
};

// Publicar de novo o mesmo tipo e nome cria uma versao nova.
export function comVersao(lista: Publicacao[], tipo: Tipo, nome: string, autor: string, dado: unknown, quando = new Date().toISOString()): Publicacao[] {
  const v = { dado, quando };
  const i = lista.findIndex((p) => p.tipo === tipo && p.nome === nome && p.autor === autor);
  if (i < 0) return [{ id: novoId(), tipo, nome, autor, versoes: [v], favorito: false, nota: 0, comentarios: [] }, ...lista];
  return lista.map((p, j) => (j === i ? { ...p, versoes: [v, ...p.versoes].slice(0, 10) } : p));
}
export const publicar = (tipo: Tipo, nome: string, dado: unknown) =>
  gravar('acervo', comVersao(obter<Publicacao[]>('acervo', []), tipo, nome || 'Sem nome', obter('autor', ''), dado));
