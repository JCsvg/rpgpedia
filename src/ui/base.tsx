import { createContext, ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { Modo, rolar, Rolagem } from '../regras/dados';
import { useLoja } from '../loja';

export function Quadro({ titulo, acoes, children, className = '' }: { titulo?: ReactNode; acoes?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={'quadro ' + className}>
      {(titulo || acoes) && <header><h2>{titulo}</h2>{acoes && <div className="acoes">{acoes}</div>}</header>}
      {children}
    </section>
  );
}
export const Campo = ({ rotulo, children, className = '' }: { rotulo: string; children: ReactNode; className?: string }) => (
  <label className={'campo ' + className}><span>{rotulo}</span>{children}</label>
);
export function Numero({ valor, mudar, min = -99, max = 999, rotulo }: { valor: number; mudar: (n: number) => void; min?: number; max?: number; rotulo: string }) {
  return <input type="number" aria-label={rotulo} value={valor} min={min} max={max}
    onChange={(e) => mudar(Math.min(max, Math.max(min, Math.round(Number(e.target.value) || 0))))} />;
}
export const sinal = (n: number) => (n >= 0 ? `+${n}` : String(n));

export type Registro = Rolagem & { quem: string; quando: number };
type Rolador = (expr: string, rotulo: string, quem?: string) => number | null;
const Dados = createContext<Rolador>(() => null);
export const useRolar = () => useContext(Dados);

// A bandeja de dados mostra o resultado como uma onomatopeia de mangá.
export function ProvedorDados({ children }: { children: ReactNode }) {
  const [historico, setHistorico] = useLoja<Registro[]>('rolagens', []);
  const [ultima, setUltima] = useState<Registro | null>(null);
  const [modo, setModo] = useState<Modo>('normal');
  const [aberta, setAberta] = useState(false);
  const [expr, setExpr] = useState('d20');
  const [erro, setErro] = useState('');
  const relogio = useRef(0);
  const rola: Rolador = (e, rotulo, quem = '') => {
    try {
      const r: Registro = { ...rolar(e, rotulo, modo), quem, quando: Date.now() };
      setUltima(r);
      setErro('');
      setHistorico((h) => [r, ...h].slice(0, 100));
      clearTimeout(relogio.current);
      relogio.current = window.setTimeout(() => setUltima(null), 5000);
      return r.total;
    } catch (x) { setErro((x as Error).message); return null; }
  };
  useEffect(() => () => clearTimeout(relogio.current), []);
  const critico = ultima?.natural === 20, falha = ultima?.natural === 1;
  return (
    <Dados.Provider value={rola}>
      {children}
      <div aria-live="polite">
        {ultima && (
          <button className={'estouro' + (critico ? ' critico' : '') + (falha ? ' falha' : '')} key={ultima.quando} onClick={() => setUltima(null)}>
            <span className="onoma">{critico ? '20 natural' : falha ? '1 natural' : ultima.rotulo || ultima.expr}</span>
            <strong>{ultima.total}</strong>
            <small>{ultima.quem && ultima.quem + ': '}{ultima.rotulo} {ultima.expr} [{ultima.dados.map((d) => (d.fora ? `(${d.valor})` : d.valor)).join(', ')}]</small>
          </button>
        )}
      </div>
      <div className={'bandeja' + (aberta ? ' aberta' : '')}>
        <button className="gatilho" aria-expanded={aberta} onClick={() => setAberta(!aberta)}>Dados</button>
        {aberta && (
          <div className="painel-dados">
            <div className="segmentos" role="group" aria-label="Modo do d20">
              {(['normal', 'vantagem', 'desvantagem'] as Modo[]).map((m) => <button key={m} aria-pressed={modo === m} onClick={() => setModo(m)}>{m}</button>)}
            </div>
            <div className="linha">{[4, 6, 8, 10, 12, 20, 100].map((l) => <button key={l} onClick={() => rola('d' + l, '')}>d{l}</button>)}</div>
            <form className="linha" onSubmit={(e) => { e.preventDefault(); rola(expr, ''); }}>
              <input aria-label="Expressão de dados" value={expr} onChange={(e) => setExpr(e.target.value)} />
              <button>Rolar</button>
            </form>
            {erro && <p className="erro">{erro}</p>}
            <ol className="historico">
              {historico.slice(0, 30).map((h) => <li key={h.quando + h.expr}><b>{h.total}</b> {h.quem} {h.rotulo} <small>{h.expr}</small></li>)}
            </ol>
          </div>
        )}
      </div>
    </Dados.Provider>
  );
}
