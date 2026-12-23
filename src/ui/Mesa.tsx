import { useEffect, useRef, useState } from 'react';
import { useLoja, novoId, baixar } from '../loja';
import { Cena, cenaExemplo, MOVEIS, novaCena, novoAndar, PISOS, Piso, sanearCena, SONS, Som } from '../mapa/modelo';
import { explorar } from '../mapa/geometria';
import { criarAmbiente } from '../mapa/som';
import { Ferramenta, Pincel, Tela } from './Tela';
import { Campo, Numero, Quadro } from './base';
import { publicar } from '../acervo';

let inicial: Cena[] | undefined;
export const useCenas = () => useLoja<Cena[]>('cenas', (inicial ??= [explorar(cenaExemplo())]));

const FERRAMENTAS: [Ferramenta, string, string][] = [
  ['mover', 'Mover', 'v'], ['parede', 'Parede', 'w'], ['piso', 'Piso', 'f'], ['porta', 'Porta', 'd'], ['janela', 'Janela', 'j'], ['movel', 'Móvel', 'm'],
  ['rotulo', 'Rótulo', 't'], ['luz', 'Luz', 'l'], ['som', 'Som', ''], ['escada', 'Escada', ''], ['jogador', 'Jogador', ''], ['criatura', 'Criatura', ''],
  ['revelar', 'Revelar', ''], ['apagar', 'Apagar', 'e'],
];
const MEDIDAS: [Ferramenta, string, string][] = [['regua', 'Régua', 'r'], ['circulo', 'Círculo', ''], ['cone', 'Cone', ''], ['linha', 'Linha', '']];

async function reduzirImagem(arq: File): Promise<string> {
  const img = await createImageBitmap(arq);
  const escala = Math.min(1, 400 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.width * escala)); c.height = Math.max(1, Math.round(img.height * escala));
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/webp', 0.8);
}

export function Mesa({ id, papel }: { id?: string; papel?: string }) {
  const [cenas, setCenas] = useCenas();
  const [versoes, setVersoes] = useLoja<{ id: string; cena: Cena; quando: string }[]>('versoes', []);
  const cena = cenas.find((c) => c.id === id) ?? cenas[0];
  const soJogador = papel === 'jogador';
  const [andarMestre, setAndarMestre] = useState('');
  const [andarJogador, setAndarJogador] = useState('');
  const [modo, setModo] = useState<'mestre' | 'jogador' | 'lado'>(() => (innerWidth > 900 ? 'lado' : 'mestre'));
  const [ferramenta, setFerramenta] = useState<Ferramenta>('mover');
  const [pincel, setPincel] = useState<Pincel>({ piso: 'madeira', movel: 'mesa', som: 'chuva' });
  const [rotulo, setRotulo] = useState('');
  const [selecionado, setSelecionado] = useState<string>();
  const [aviso, setAviso] = useState('');
  const [som, setSom] = useState(false);
  const desfazer = useRef<Cena[]>([]);
  const ambiente = useRef<ReturnType<typeof criarAmbiente> | null>(null);

  const mudar = (f: (c: Cena) => Cena, historico = true) =>
    setCenas((l) => l.map((c) => {
      if (c.id !== cena.id) return c;
      if (historico) desfazer.current = [...desfazer.current.slice(-39), c];
      return f(c);
    }));
  const voltar = () => { const c = desfazer.current.pop(); if (c) setCenas((l) => l.map((x) => (x.id === c.id ? c : x))); };
  const abrir = (c: Cena) => { setCenas((l) => [...l, c]); desfazer.current = []; location.hash = '#/mesa/' + c.id; };

  useEffect(() => { desfazer.current = []; setSelecionado(undefined); }, [cena?.id]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input,textarea,select') || soJogador) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); voltar(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') { setFerramenta('mover'); setSelecionado(undefined); }
      const f = [...FERRAMENTAS, ...MEDIDAS].find(([, , k]) => k === e.key.toLowerCase());
      if (f) setFerramenta(f[0]);
    };
    addEventListener('keydown', tecla);
    return () => removeEventListener('keydown', tecla);
  });

  // som ambiente: o volume segue o jogador mais proximo de cada fonte
  useEffect(() => {
    if (!som || !cena) return;
    const volumes = new Map<string, { som: Som; volume: number }>();
    for (const a of cena.andares) for (const s of a.sons) {
      const volume = Math.max(0, ...cena.fichas.filter((f) => f.jogador && f.andar === a.id).map((f) => 1 - Math.hypot(f.x - s.x, f.y - s.y) / s.raio));
      if (volume > 0) volumes.set(s.id, { som: s.som, volume });
    }
    (ambiente.current ??= criarAmbiente()).ajustar(volumes);
  }, [som, cena]);
  useEffect(() => () => ambiente.current?.fechar(), []);

  if (!cena) return <Quadro><p>Nenhum mapa. <button onClick={() => abrir(novaCena())}>Criar o primeiro</button></p></Quadro>;

  const andar = cena.andares.find((a) => a.id === andarMestre) ?? cena.andares[0];
  // o jogador olha o andar onde esta o grupo
  const andarGrupo = cena.andares.find((a) => a.id === andarJogador && cena.fichas.some((f) => f.jogador && f.andar === a.id))
    ?? cena.andares.find((a) => cena.fichas.some((f) => f.jogador && f.andar === a.id)) ?? andar;
  const tela = { cena, ferramenta, pincel, rotulo, selecionado, selecionar: setSelecionado, mudar };
  const telaJogador = <Tela key="j" {...tela} ferramenta={soJogador || modo === 'lado' ? (ferramenta === 'regua' || ferramenta === 'circulo' || ferramenta === 'cone' || ferramenta === 'linha' ? ferramenta : 'mover') : ferramenta}
    papel="jogador" andarId={andarGrupo.id} trocarAndar={setAndarJogador} titulo={'O que o grupo vê: ' + andarGrupo.nome} />;
  if (soJogador) return <div className="so-jogador"><div className="telas">{telaJogador}</div><p>Arraste seu personagem. Portas e escadas ao lado dele abrem com um clique.</p></div>;

  const ficha = cena.fichas.find((f) => f.id === selecionado);
  const item = [...andar.moveis, ...andar.rotulos, ...andar.luzes, ...andar.sons, ...andar.escadas].find((i) => i.id === selecionado);
  const mudarFicha = (parte: object) => mudar((c) => explorar({ ...c, fichas: c.fichas.map((f) => (f.id === selecionado ? { ...f, ...parte } : f)) }));
  const mudarItem = (parte: object) => mudar((c) => ({ ...c, andares: c.andares.map((a) => {
    const em = <T extends { id: string }>(l: T[]) => l.map((i) => (i.id === selecionado ? { ...i, ...parte } : i));
    return { ...a, moveis: em(a.moveis), rotulos: em(a.rotulos), luzes: em(a.luzes), sons: em(a.sons), escadas: em(a.escadas) };
  }) }));
  const apagarSelecionado = () => mudar((c) => ({ ...c, fichas: c.fichas.filter((f) => f.id !== selecionado), andares: c.andares.map((a) => {
    const sem = <T extends { id: string }>(l: T[]) => l.filter((i) => i.id !== selecionado);
    return { ...a, moveis: sem(a.moveis), rotulos: sem(a.rotulos), luzes: sem(a.luzes), sons: sem(a.sons), escadas: sem(a.escadas) };
  }) }));

  const importar = async (arq?: File) => {
    if (!arq) return;
    try {
      if (arq.size > 8e6) throw new Error('Arquivo grande demais.');
      abrir(explorar(sanearCena(JSON.parse(await arq.text()))));
      setAviso('Mapa importado.');
    } catch (e) { setAviso(e instanceof SyntaxError ? 'O arquivo não é um JSON válido.' : (e as Error).message); }
  };
  const png = () => document.querySelector<HTMLCanvasElement>(`canvas[data-papel="${modo === 'jogador' ? 'jogador' : 'mestre'}"]`)?.toBlob((b) => b && baixar(cena.nome + '.png', b));
  const minhasVersoes = versoes.filter((v) => v.cena.id === cena.id);

  return (
    <>
      <div className="faixa">
        <h1>Mesa</h1>
        <select aria-label="Mapa" value={cena.id} onChange={(e) => (location.hash = '#/mesa/' + e.target.value)}>{cenas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
        <div className="segmentos" role="group" aria-label="Visão">
          {([['mestre', 'Mestre'], ['jogador', 'Jogador'], ['lado', 'Lado a lado']] as const).map(([m, n]) => <button key={m} aria-pressed={modo === m} onClick={() => setModo(m)}>{n}</button>)}
        </div>
        <div className="acoes">
          <a className="botao" href={`#/mesa/${cena.id}/jogador`} target="_blank" rel="noreferrer">Abrir tela do jogador</a>
          <button aria-pressed={som} onClick={() => { if (som) { ambiente.current?.fechar(); ambiente.current = null; } setSom(!som); }}>Som {som ? 'ligado' : 'desligado'}</button>
        </div>
      </div>
      {aviso && <p className="aviso" role="status">{aviso}</p>}

      <div className="ferramentas" role="toolbar" aria-label="Ferramentas do mapa">
        {FERRAMENTAS.map(([f, n, k]) => <button key={f} aria-pressed={ferramenta === f} title={k && `Atalho ${k.toUpperCase()}`} onClick={() => setFerramenta(f)}>{n}</button>)}
        <span className="separador" />
        {MEDIDAS.map(([f, n]) => <button key={f} aria-pressed={ferramenta === f} onClick={() => setFerramenta(f)}>{n}</button>)}
        <span className="separador" />
        <button onClick={voltar}>Desfazer</button>
      </div>

      <div className="ferramentas opcoes">
        {ferramenta === 'piso' && <select aria-label="Tipo de piso" value={pincel.piso} onChange={(e) => setPincel({ ...pincel, piso: e.target.value as Piso })}>{Object.keys(PISOS).map((k) => <option key={k}>{k}</option>)}</select>}
        {ferramenta === 'movel' && <>
          <select aria-label="Móvel" value={pincel.movel} onChange={(e) => setPincel({ ...pincel, movel: e.target.value })}>{Object.entries(MOVEIS).map(([k, m]) => <option key={k} value={k}>{m.nome}</option>)}{pincel.imagem && <option value="imagem">Imagem enviada</option>}</select>
          <label className="botao">Enviar imagem<input type="file" accept="image/*" hidden onChange={async (e) => { const a = e.target.files?.[0]; e.target.value = ''; if (!a) return; try { setPincel({ ...pincel, movel: 'imagem', imagem: await reduzirImagem(a) }); setAviso('Imagem pronta: clique no mapa.'); } catch { setAviso('Não consegui ler essa imagem.'); } }} /></label>
        </>}
        {ferramenta === 'som' && <select aria-label="Tipo de som" value={pincel.som} onChange={(e) => setPincel({ ...pincel, som: e.target.value as Som })}>{Object.entries(SONS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>}
        {ferramenta === 'rotulo' && <input aria-label="Texto do rótulo" placeholder="Texto do rótulo" value={rotulo} onChange={(e) => setRotulo(e.target.value)} />}
        {cena.andares.map((a) => <button key={a.id} className="andar" aria-pressed={a.id === andar.id} onClick={() => setAndarMestre(a.id)}>{a.nome}</button>)}
        <button onClick={() => { const a = novoAndar('Andar ' + (cena.andares.length + 1), andar.largura, andar.altura); mudar((c) => ({ ...c, andares: [...c.andares, a] })); setAndarMestre(a.id); }}>+ andar</button>
      </div>

      <div className={'telas ' + modo}>
        {modo !== 'jogador' && <Tela key="m" {...tela} papel="mestre" andarId={andar.id} trocarAndar={setAndarMestre} titulo={'Mestre: ' + andar.nome} />}
        {modo !== 'mestre' && telaJogador}
      </div>

      <div className="paginas tres">
        <Quadro titulo="Selecionado" acoes={(ficha || item) && <button className="perigo" onClick={apagarSelecionado}>Apagar</button>}>
          {ficha ? <div className="grade-campos">
            <Campo rotulo="Nome"><input value={ficha.nome} maxLength={40} onChange={(e) => mudarFicha({ nome: e.target.value })} /></Campo>
            <Campo rotulo="Cor"><input type="color" value={ficha.cor} onChange={(e) => mudarFicha({ cor: e.target.value })} /></Campo>
            <Campo rotulo="Enxerga (quadrados)"><Numero rotulo="Alcance da visão" valor={ficha.visao} min={1} max={60} mudar={(n) => mudarFicha({ visao: n })} /></Campo>
            <Campo rotulo="Carrega luz (raio)"><Numero rotulo="Raio da luz" valor={ficha.luz} min={0} max={40} mudar={(n) => mudarFicha({ luz: n })} /></Campo>
            {!ficha.jogador && <label className="marcar"><input type="checkbox" checked={ficha.oculto} onChange={(e) => mudarFicha({ oculto: e.target.checked })} /> escondida do grupo</label>}
          </div> : item ? <div className="grade-campos">
            {'rot' in item && <>
              <Campo rotulo="Giro"><Numero rotulo="Giro em graus" valor={item.rot} min={-360} max={360} mudar={(n) => mudarItem({ rot: n })} /></Campo>
              <Campo rotulo="Escala (%)"><Numero rotulo="Escala" valor={Math.round(item.escala * 100)} min={20} max={500} mudar={(n) => mudarItem({ escala: n / 100 })} /></Campo>
            </>}
            {'texto' in item && <Campo rotulo="Texto"><input value={item.texto} onChange={(e) => mudarItem({ texto: e.target.value })} /></Campo>}
            {'raio' in item && <Campo rotulo="Raio"><Numero rotulo="Raio" valor={item.raio} min={1} max={60} mudar={(n) => mudarItem({ raio: n })} /></Campo>}
            {'para' in item && <Campo rotulo="Leva para"><select value={item.para} onChange={(e) => mudarItem({ para: e.target.value })}>{cena.andares.filter((a) => a.id !== andar.id).map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}</select></Campo>}
            {('rot' in item || 'texto' in item) && <label className="marcar"><input type="checkbox" checked={'gm' in item && !!item.gm} onChange={(e) => mudarItem({ gm: e.target.checked })} /> só o mestre vê</label>}
          </div> : <p>Com "Mover", clique em um personagem, móvel, luz ou rótulo.</p>}
        </Quadro>

        <Quadro titulo="Cena">
          <div className="grade-campos">
            <Campo rotulo="Nome do mapa"><input value={cena.nome} maxLength={80} onChange={(e) => mudar((c) => ({ ...c, nome: e.target.value }), false)} /></Campo>
            <Campo rotulo="Nome do andar"><input value={andar.nome} maxLength={40} onChange={(e) => mudar((c) => ({ ...c, andares: c.andares.map((a) => (a.id === andar.id ? { ...a, nome: e.target.value } : a)) }), false)} /></Campo>
            <Campo rotulo="Grade"><select value={cena.grade} onChange={(e) => mudar((c) => ({ ...c, grade: e.target.value as Cena['grade'] }))}><option value="quadrada">Quadrada</option><option value="hex">Hexagonal</option><option value="livre">Livre</option></select></Campo>
            {(['largura', 'altura'] as const).map((k) => <Campo key={k} rotulo={k}><Numero rotulo={k} valor={andar[k]} min={4} max={120} mudar={(n) => mudar((c) => ({ ...c, andares: c.andares.map((a) => (a.id === andar.id ? { ...a, [k]: n } : a)) }))} /></Campo>)}
            <label className="marcar"><input type="checkbox" checked={cena.escuro} onChange={(e) => mudar((c) => explorar({ ...c, escuro: e.target.checked }))} /> escuridão (só luzes)</label>
            <label className="marcar"><input type="checkbox" checked={cena.nevoa} onChange={(e) => mudar((c) => ({ ...c, nevoa: e.target.checked }))} /> névoa de guerra</label>
          </div>
          <div className="linha">
            <button onClick={() => mudar((c) => explorar({ ...c, andares: c.andares.map((a) => (a.id === andar.id ? { ...a, explorado: [] } : a)) }))}>Recobrir de névoa</button>
            {cena.andares.length > 1 && <button className="perigo" onClick={() => confirm(`Apagar o andar ${andar.nome}?`) && mudar((c) => ({ ...c, andares: c.andares.filter((a) => a.id !== andar.id).map((a) => ({ ...a, escadas: a.escadas.filter((e) => e.para !== andar.id) })), fichas: c.fichas.filter((f) => f.andar !== andar.id) }))}>Apagar andar</button>}
          </div>
        </Quadro>

        <Quadro titulo="Arquivo">
          <div className="linha">
            <button onClick={() => abrir(novaCena())}>Novo mapa</button>
            <label className="botao">Importar JSON<input type="file" accept=".json" hidden onChange={(e) => { importar(e.target.files?.[0]); e.target.value = ''; }} /></label>
            <button onClick={() => baixar(cena.nome + '.json', JSON.stringify(cena))}>Exportar JSON</button>
            <button onClick={png}>Exportar PNG</button>
            <button onClick={() => { publicar('mapa', cena.nome, cena); setAviso('Mapa guardado no acervo.'); }}>Guardar no acervo</button>
            <button onClick={() => { setVersoes((v) => [{ id: novoId(), cena, quando: new Date().toISOString() }, ...v].slice(0, 12)); setAviso('Versão salva.'); }}>Salvar versão</button>
            <button className="perigo" onClick={() => { if (confirm(`Apagar o mapa "${cena.nome}"?`)) { setCenas((l) => l.filter((c) => c.id !== cena.id)); location.hash = '#/mesa'; } }}>Apagar mapa</button>
          </div>
          {minhasVersoes.length > 0 && <ul className="historico">{minhasVersoes.map((v) => <li key={v.id}>{new Date(v.quando).toLocaleString('pt-BR')} <button onClick={() => mudar(() => v.cena)}>Voltar a esta</button></li>)}</ul>}
          <p className="nota">O importador também lê os arquivos <code>cena-*.json</code> do editor local de Revoada Paranormal (paredes, portas, pisos, móveis e rótulos).</p>
        </Quadro>
      </div>
    </>
  );
}
