import { useEffect, useState } from 'react';
import { desempacotar } from '../compartilhar';
import { sanear, Personagem } from '../personagem';
import { Campanha, sanearCampanha } from '../campanha';
import { derivados, ESPECIALIZACOES, NOME_ATR, ORIGENS, ATRIBUTOS } from '../regras/fm';
import { usePersonagens } from './Fichas';
import { useCampanhas } from './Campanhas';
import { Quadro, sinal } from './base';

function useLink<T>(dado: string, ler: (x: unknown) => T) {
  const [r, setR] = useState<{ valor?: T; erro?: string }>({});
  useEffect(() => {
    setR({});
    desempacotar(dado).then((x) => setR({ valor: ler(x) })).catch(() => setR({ erro: 'Este link está incompleto ou não é da RPGPedia. Peça para quem enviou copiar de novo.' }));
  }, [dado]);
  return r;
}

export function VerFicha({ dado }: { dado: string }) {
  const { valor: p, erro } = useLink<Personagem>(dado, sanear);
  const [, setTodos] = usePersonagens();
  if (erro) return <Quadro><p>{erro}</p></Quadro>;
  if (!p) return <p>Abrindo...</p>;
  const d = derivados(p.base);
  return (
    <>
      <div className="faixa"><h1>{p.nome}</h1><div className="acoes"><button onClick={() => { setTodos((t) => [...t, p]); location.hash = '#/fichas/' + p.id; }}>Fazer minha cópia</button></div></div>
      <p className="nota">Somente leitura. {ORIGENS[p.base.origem].nome}, {ESPECIALIZACOES[p.base.esp].nome}, nível {p.base.nivel}.</p>
      <div className="paginas">
        <Quadro titulo="Números"><dl className="selos">
          {ATRIBUTOS.map((a) => <div key={a}><dt>{NOME_ATR[a]}</dt><dd>{d.valores[a]} ({sinal(d.mods[a])})</dd></div>)}
          <div><dt>Vida</dt><dd>{d.pv}</dd></div><div><dt>{d.nomePe}</dt><dd>{d.pe}</dd></div><div><dt>Defesa</dt><dd>{d.defesa}</dd></div>
        </dl></Quadro>
        <Quadro titulo={p.tecnica.nome || 'Técnica'}><p>{p.tecnica.descricao}</p><ul>{p.tecnica.feiticos.map((f) => <li key={f.id}><b>{f.nome}</b> (nível {f.nivel}, custo {f.custo}{f.dado && `, ${f.dado}`}) {f.texto}</li>)}</ul></Quadro>
        <Quadro titulo="Inventário"><ul>{p.itens.map((i) => <li key={i.id}>{i.qtd}× {i.nome}</li>)}</ul></Quadro>
      </div>
    </>
  );
}

export function Convite({ dado }: { dado: string }) {
  const { valor: c, erro } = useLink<Campanha>(dado, sanearCampanha);
  const [, setTodas] = useCampanhas();
  if (erro) return <Quadro><p>{erro}</p></Quadro>;
  if (!c) return <p>Abrindo...</p>;
  return (
    <Quadro titulo={'Convite: ' + c.nome}>
      <p>Jogadores: {c.jogadores.join(', ') || 'ainda sem nomes'}.</p>
      <ul>{c.sessoes.map((s) => <li key={s.id}>{s.titulo} {s.data && new Date(s.data).toLocaleString('pt-BR')}</li>)}</ul>
      <button onClick={() => { setTodas((t) => [...t, c]); location.hash = '#/campanhas/' + c.id; }}>Entrar na campanha</button>
    </Quadro>
  );
}
