import { useState } from 'react';
import { baixar, novoId, useLoja } from '../loja';
import { comVersao, Publicacao, Tipo } from '../acervo';
import { sanear } from '../personagem';
import { sanearCena } from '../mapa/modelo';
import { explorar } from '../mapa/geometria';
import { empacotar } from '../compartilhar';
import { usePersonagens } from './Fichas';
import { useCenas } from './Mesa';
import { Campo, Quadro } from './base';

export function Acervo() {
  const [lista, setLista] = useLoja<Publicacao[]>('acervo', []);
  const [autor, setAutor] = useLoja('autor', '');
  const [personagens, setPersonagens] = usePersonagens();
  const [destino, setDestino] = useState('');
  const [, setCenas] = useCenas();
  const [busca, setBusca] = useState('');
  const [tipo, setTipo] = useState<Tipo | 'favoritos' | ''>('');
  const [aviso, setAviso] = useState('');
  const em = (id: string, f: (p: Publicacao) => Publicacao) => setLista((l) => l.map((p) => (p.id === id ? f(p) : p)));

  const usar = (p: Publicacao, dado: unknown) => {
    try {
      if (p.tipo === 'mapa') { const c = explorar(sanearCena(dado)); setCenas((l) => [...l, c]); location.hash = '#/mesa/' + c.id; }
      else if (p.tipo === 'técnica') {
        // a técnica entra na ficha escolhida, passando pela mesma limpeza de uma ficha importada
        const alvo = personagens.find((x) => x.id === destino) ?? personagens[0];
        if (!alvo) return setAviso('Crie uma ficha para receber a técnica.');
        if (alvo.tecnica.nome && !confirm(`${alvo.nome} já tem a técnica "${alvo.tecnica.nome}". Trocar?`)) return;
        const { tecnica } = sanear({ ...alvo, tecnica: dado });
        setPersonagens((l) => l.map((x) => (x.id === alvo.id ? { ...x, tecnica } : x)));
        location.hash = '#/fichas/' + alvo.id;
      } else { const f = sanear(dado); setPersonagens((l) => [...l, f]); location.hash = '#/fichas/' + f.id; }
    } catch (e) { setAviso((e as Error).message); }
  };
  const importar = async (arq?: File) => {
    if (!arq) return;
    try {
      if (arq.size > 8e6) throw new Error('Arquivo grande demais.');
      const d = JSON.parse(await arq.text());
      if (!Array.isArray(d?.rpgpedia)) throw new Error('Este arquivo não é um pacote do acervo.');
      let n = 0;
      setLista((l) => d.rpgpedia.slice(0, 200).reduce((acc: Publicacao[], x: { tipo: Tipo; nome: string; autor: string; dado: unknown }) => {
        if (!['personagem', 'mapa', 'técnica'].includes(x?.tipo) || typeof x.nome !== 'string') return acc;
        n++;
        return comVersao(acc, x.tipo, x.nome.slice(0, 120), String(x.autor ?? '').slice(0, 40), x.dado);
      }, l));
      setAviso(`${n} itens importados.`);
    } catch (e) { setAviso(e instanceof SyntaxError ? 'O arquivo não é um JSON válido.' : (e as Error).message); }
  };
  const exportar = (itens: Publicacao[]) => baixar('acervo-rpgpedia.json', JSON.stringify({ rpgpedia: itens.map((p) => ({ tipo: p.tipo, nome: p.nome, autor: p.autor, dado: p.versoes[0].dado })) }));
  const vistos = lista.filter((p) => (tipo === 'favoritos' ? p.favorito : !tipo || p.tipo === tipo) && `${p.nome} ${p.autor}`.toLowerCase().includes(busca.toLowerCase()));

  return (
    <>
      <div className="faixa">
        <h1>Acervo</h1>
        <div className="acoes">
          <button disabled={!vistos.length} onClick={() => exportar(vistos)}>Exportar pacote</button>
          <label className="botao">Importar pacote<input type="file" accept=".json" hidden onChange={(e) => { importar(e.target.files?.[0]); e.target.value = ''; }} /></label>
        </div>
      </div>
      <p className="nota">O acervo mora neste navegador. Para trocar fichas e mapas com o grupo, exporte um pacote e envie o arquivo.</p>
      {aviso && <p className="aviso" role="status">{aviso}</p>}
      <div className="ferramentas">
        <Campo rotulo="Seu nome de autor"><input value={autor} maxLength={40} onChange={(e) => setAutor(e.target.value)} /></Campo>
        <Campo rotulo="Buscar"><input value={busca} onChange={(e) => setBusca(e.target.value)} /></Campo>
        <Campo rotulo="Mostrar"><select value={tipo} onChange={(e) => setTipo(e.target.value as Tipo)}><option value="">tudo</option><option value="personagem">personagens</option><option value="mapa">mapas</option><option value="técnica">técnicas</option><option value="favoritos">favoritos</option></select></Campo>
        {lista.some((p) => p.tipo === 'técnica') && <Campo rotulo="Técnicas vão para"><select value={destino} onChange={(e) => setDestino(e.target.value)}>{personagens.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></Campo>}
      </div>
      {!vistos.length && <Quadro><p>Nada aqui ainda. Use "Guardar no acervo" em uma ficha ou em um mapa, ou "Guardar técnica".</p></Quadro>}
      <div className="paginas tres">
        {vistos.map((p) => (
          <Quadro key={p.id} titulo={p.nome} acoes={<button aria-pressed={p.favorito} aria-label={'Favoritar ' + p.nome} onClick={() => em(p.id, (x) => ({ ...x, favorito: !x.favorito }))}>{p.favorito ? '★' : '☆'}</button>}>
            <p>{p.tipo}{p.autor && `, de ${p.autor}`}, versão {p.versoes.length}</p>
            <div className="linha" role="group" aria-label={'Sua nota para ' + p.nome}>{[1, 2, 3, 4, 5].map((n) => <button key={n} className="estrela" aria-label={`${n} de 5`} aria-pressed={p.nota >= n} onClick={() => em(p.id, (x) => ({ ...x, nota: n }))}>{p.nota >= n ? '●' : '○'}</button>)}</div>
            <div className="linha">
              <button onClick={() => usar(p, p.versoes[0].dado)}>{p.tipo === 'técnica' ? 'Usar na ficha' : 'Criar cópia para mim'}</button>
              {p.tipo === 'personagem' && <button onClick={async () => { const url = `${location.origin}${location.pathname}#/ver/${await empacotar(p.versoes[0].dado)}`; await navigator.clipboard?.writeText(url).catch(() => {}); setAviso('Link de leitura copiado.'); }}>Copiar link</button>}
              <button className="perigo" onClick={() => setLista((l) => l.filter((x) => x.id !== p.id))}>Retirar</button>
            </div>
            {p.versoes.length > 1 && <details><summary>Versões anteriores</summary><ul className="historico">{p.versoes.slice(1).map((v) => <li key={v.quando}>{new Date(v.quando).toLocaleString('pt-BR')} <button onClick={() => usar(p, v.dado)}>Abrir</button></li>)}</ul></details>}
            <ul className="historico">{p.comentarios.map((c) => <li key={c.quando}>{c.texto}</li>)}</ul>
            <form className="linha" onSubmit={(e) => { e.preventDefault(); const i = e.currentTarget.elements.namedItem('c') as HTMLInputElement; if (!i.value.trim()) return; const texto = i.value.trim().slice(0, 300); em(p.id, (x) => ({ ...x, comentarios: [...x.comentarios, { texto, quando: new Date().toISOString() + novoId() }] })); i.value = ''; }}>
              <input name="c" aria-label={'Comentário sobre ' + p.nome} placeholder="Comentário" /><button>Anotar</button>
            </form>
          </Quadro>
        ))}
      </div>
    </>
  );
}
