import { useState } from 'react';
import { novoId, useLoja } from '../loja';
import { anotar, Campanha, Combatente, novaCampanha, ordenar, paraJogadores, Presenca, proximoTurno, resumoSessao, Sessao, Verbete } from '../campanha';
import { desempacotar, empacotar } from '../compartilhar';
import { CONDICOES, derivados } from '../regras/fm';
import { sanear } from '../personagem';
import { usePersonagens } from './Fichas';
import { Campo, Numero, Quadro, Registro, sinal, useRolar } from './base';

export const useCampanhas = () => useLoja<Campanha[]>('campanhas', []);

export function Campanhas({ id }: { id?: string }) {
  const [todas, setTodas] = useCampanhas();
  const atual = todas.find((c) => c.id === id) ?? todas[0];
  const criar = () => { const c = novaCampanha('Nova campanha'); setTodas((t) => [...t, c]); location.hash = '#/campanhas/' + c.id; };
  return (
    <>
      <div className="faixa">
        <h1>Campanhas</h1>
        <div className="abas" role="list">{todas.map((c) => <a role="listitem" key={c.id} href={'#/campanhas/' + c.id} aria-current={c.id === atual?.id}>{c.nome}</a>)}</div>
        <div className="acoes"><button onClick={criar}>Nova campanha</button></div>
      </div>
      {atual ? <Painel key={atual.id} c={atual} mudar={(f) => setTodas((t) => t.map((x) => (x.id === atual.id ? f(x) : x)))}
        apagar={() => { if (confirm(`Apagar "${atual.nome}"?`)) { setTodas((t) => t.filter((x) => x.id !== atual.id)); location.hash = '#/campanhas'; } }} />
        : <Quadro><p>Crie uma campanha para juntar as fichas do grupo, marcar sessões e controlar a iniciativa.</p></Quadro>}
    </>
  );
}

function Painel({ c, mudar, apagar }: { c: Campanha; mudar: (f: (c: Campanha) => Campanha) => void; apagar: () => void }) {
  const [personagens, setPersonagens] = usePersonagens();
  const [rolagens] = useLoja<Registro[]>('rolagens', []);
  const rola = useRolar();
  const [convite, setConvite] = useState('');
  const [aviso, setAviso] = useState('');
  const fichas = c.fichas.map((i) => personagens.find((p) => p.id === i)).filter((p) => !!p);
  const combate = (lista: Combatente[]) => mudar((x) => ({ ...x, combate: { ...x.combate, lista } }));
  const entrar = (nome: string, bonus: number, pv: number, fichaId?: string) => {
    const valor = rola('d20' + sinal(bonus), 'Iniciativa', nome) ?? bonus;
    mudar((x) => ({ ...x, combate: { ...x.combate, lista: ordenar([...x.combate.lista, { id: novoId(), nome, valor, pv, condicoes: [], fichaId }]) } }));
  };
  const convidar = async () => {
    const url = `${location.origin}${location.pathname}#/convite/${await empacotar(paraJogadores(c))}`;
    setConvite(url);
    navigator.clipboard?.writeText(url).catch(() => {});
  };
  // o jogador manda o link de leitura da ficha e o mestre cola aqui
  const receberFicha = async (texto: string) => {
    try {
      const m = texto.match(/#\/ver\/([\w-]+)/);
      if (!m) throw new Error('Cole o link de leitura gerado na ficha.');
      const f = sanear(await desempacotar(m[1]));
      setPersonagens((l) => [...l, f]);
      mudar((x) => anotar({ ...x, fichas: [...x.fichas, f.id] }, `${f.nome} entrou na campanha`));
      setAviso(`Ficha de ${f.nome} recebida.`);
    } catch (e) { setAviso((e as Error).message); }
  };

  return (
    <div className="paginas">
      <Quadro className="capa">
        <input className="nome-personagem" aria-label="Nome da campanha" value={c.nome} maxLength={80} onChange={(e) => mudar((x) => ({ ...x, nome: e.target.value }))} />
        <Campo rotulo="Jogadores (separados por vírgula)"><input defaultValue={c.jogadores.join(', ')} onBlur={(e) => mudar((x) => ({ ...x, jogadores: e.target.value.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 20) }))} /></Campo>
        <div className="linha"><button onClick={convidar}>Link de convite</button><button className="perigo" onClick={apagar}>Apagar campanha</button></div>
        {convite && <Campo rotulo="Link copiado. Vai sem as anotações privadas e sem a biblioteca do mestre."><input readOnly value={convite} onFocus={(e) => e.target.select()} /></Campo>}
      </Quadro>

      <Quadro titulo="Fichas do grupo">
        <ul className="historico">
          {fichas.map((p) => { const d = derivados(p.base); return (
            <li key={p.id}><a href={'#/fichas/' + p.id}>{p.nome}</a> nível {p.base.nivel}, vida {Math.min(p.pvAtual ?? d.pv, d.pv)}/{d.pv}, defesa {d.defesa}, atenção {d.atencao}
              <button onClick={() => entrar(p.nome, d.iniciativa, Math.min(p.pvAtual ?? d.pv, d.pv), p.id)}>Iniciativa</button>
              <button aria-label={'Tirar ' + p.nome} onClick={() => mudar((x) => ({ ...x, fichas: x.fichas.filter((i) => i !== p.id) }))}>×</button></li>
          ); })}
        </ul>
        <select aria-label="Adicionar ficha" value="" onChange={(e) => e.target.value && mudar((x) => ({ ...x, fichas: [...new Set([...x.fichas, e.target.value])] }))}>
          <option value="">Adicionar ficha deste navegador</option>
          {personagens.filter((p) => !c.fichas.includes(p.id)).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>
        <Campo rotulo="Ou cole o link de um jogador"><input onPaste={(e) => { e.preventDefault(); receberFicha(e.clipboardData.getData('text')); }} placeholder="Ctrl+V" /></Campo>
        {aviso && <p role="status">{aviso}</p>}
      </Quadro>

      <Quadro className="combate" titulo={`Iniciativa, rodada ${c.combate.rodada}`} acoes={<><button onClick={() => mudar(proximoTurno)}>Próximo turno</button><button onClick={() => mudar((x) => anotar({ ...x, combate: { rodada: 1, turno: 0, lista: [] } }, `Combate encerrado na rodada ${x.combate.rodada}`))}>Encerrar</button></>}>
        {!c.combate.lista.length && <p>Ninguém em combate. Role a iniciativa pelas fichas do grupo ou pela biblioteca.</p>}
        <ol className="iniciativa">
          {c.combate.lista.map((x, i) => {
            const em = (parte: Partial<Combatente>) => combate(c.combate.lista.map((y) => (y.id === x.id ? { ...y, ...parte } : y)));
            return (
              <li key={x.id} aria-current={i === c.combate.turno ? 'step' : undefined}>
                <b>{x.valor}</b><span>{x.nome}</span>
                <label>PV <Numero rotulo={'Vida de ' + x.nome} valor={x.pv} min={0} mudar={(n) => em({ pv: n })} /></label>
                <select aria-label={'Condição em ' + x.nome} value="" onChange={(e) => {
                  if (!e.target.value) return;
                  const n = Number(prompt('Por quantas rodadas? (vazio = até remover)') || 0);
                  em({ condicoes: [...x.condicoes, { nome: e.target.value, rodadas: n > 0 ? n : null }] });
                }}><option value="">+ condição</option>{Object.values(CONDICOES).flat().map((k) => <option key={k}>{k}</option>)}</select>
                <button aria-label={'Remover ' + x.nome} onClick={() => mudar((y) => { const l = y.combate.lista.filter((z) => z.id !== x.id); return { ...y, combate: { ...y.combate, lista: l, turno: Math.min(y.combate.turno, Math.max(0, l.length - 1)) } }; })}>×</button>
                <div className="linha">{x.condicoes.map((k, j) => <button key={j} className="condicao" onClick={() => em({ condicoes: x.condicoes.filter((_, n) => n !== j) })}>{k.nome}{k.rodadas !== null && ` (${k.rodadas})`} ×</button>)}</div>
              </li>
            );
          })}
        </ol>
      </Quadro>

      <Quadro titulo="Sessões" acoes={<button onClick={() => mudar((x) => ({ ...x, sessoes: [...x.sessoes, { id: novoId(), data: '', titulo: `Sessão ${x.sessoes.length + 1}`, presenca: {} }] }))}>Marcar sessão</button>}>
        {!c.sessoes.length && <p>Nenhuma sessão marcada.</p>}
        {c.sessoes.map((s) => {
          const em = (parte: Partial<Sessao>) => mudar((x) => ({ ...x, sessoes: x.sessoes.map((y) => (y.id === s.id ? { ...y, ...parte } : y)) }));
          const resumo = resumoSessao(c, s, rolagens);
          return (
            <fieldset key={s.id} className="sessao">
              <input aria-label="Título da sessão" value={s.titulo} onChange={(e) => em({ titulo: e.target.value })} />
              <input type="datetime-local" aria-label="Data da sessão" value={s.data} onChange={(e) => em({ data: e.target.value })} />
              {c.jogadores.map((j) => <label key={j}>{j} <select aria-label={'Presença de ' + j} value={s.presenca[j] ?? ''} onChange={(e) => em({ presenca: { ...s.presenca, [j]: e.target.value as Presenca } })}><option value="">sem resposta</option><option>sim</option><option>talvez</option><option>não</option></select></label>)}
              {!s.iniciada ? <button onClick={() => em({ iniciada: Date.now() })}>Começar agora</button> : !s.encerrada ? <button onClick={() => em({ encerrada: Date.now() })}>Encerrar sessão</button> : null}
              {resumo.length > 0 && <details open={!s.encerrada}><summary>Resumo do que mudou</summary><ul>{resumo.map((r, i) => <li key={i}>{r}</li>)}</ul></details>}
            </fieldset>
          );
        })}
      </Quadro>

      <Quadro titulo="Diário">
        <form onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget), texto = String(f.get('texto')).trim();
          if (!texto) return;
          mudar((x) => ({ ...x, diario: [{ id: novoId(), quando: new Date().toISOString(), autor: String(f.get('autor')).slice(0, 40), texto, privada: f.get('privada') === 'on' }, ...x.diario] }));
          (e.currentTarget.elements.namedItem('texto') as HTMLTextAreaElement).value = '';
        }}>
          <input name="autor" aria-label="Quem escreve" placeholder="Quem escreve" />
          <textarea name="texto" aria-label="Anotação" rows={3} />
          <label className="marcar"><input type="checkbox" name="privada" /> só o mestre</label>
          <button>Anotar</button>
        </form>
        <ul className="historico">{c.diario.map((e) => <li key={e.id} className={e.privada ? 'privada' : ''}><small>{new Date(e.quando).toLocaleDateString('pt-BR')} {e.autor}{e.privada && ' (só o mestre)'}</small> {e.texto}
          <button aria-label="Apagar anotação" onClick={() => mudar((x) => ({ ...x, diario: x.diario.filter((y) => y.id !== e.id) }))}>×</button></li>)}</ul>
      </Quadro>

      <Quadro titulo="Biblioteca do mestre" acoes={<button onClick={() => mudar((x) => ({ ...x, biblioteca: [...x.biblioteca, { id: novoId(), tipo: 'criatura', nome: '', pv: 10, defesa: 10, iniciativa: 0, notas: '' }] }))}>Novo verbete</button>}>
        {c.biblioteca.map((v) => {
          const em = (parte: Partial<Verbete>) => mudar((x) => ({ ...x, biblioteca: x.biblioteca.map((y) => (y.id === v.id ? { ...y, ...parte } : y)) }));
          return (
            <fieldset key={v.id} className="feitico">
              <input aria-label="Nome do verbete" placeholder="Nome" value={v.nome} onChange={(e) => em({ nome: e.target.value })} />
              <select aria-label="Tipo" value={v.tipo} onChange={(e) => em({ tipo: e.target.value as Verbete['tipo'] })}><option>PNJ</option><option>criatura</option><option>item</option></select>
              {v.tipo !== 'item' && <>
                <label>PV <Numero rotulo="PV" valor={v.pv} min={0} mudar={(n) => em({ pv: n })} /></label>
                <label>Defesa <Numero rotulo="Defesa" valor={v.defesa} mudar={(n) => em({ defesa: n })} /></label>
                <label>Iniciativa <Numero rotulo="Iniciativa do verbete" valor={v.iniciativa} mudar={(n) => em({ iniciativa: n })} /></label>
              </>}
              <textarea aria-label="Notas do verbete" rows={2} value={v.notas} onChange={(e) => em({ notas: e.target.value })} />
              <div className="linha">
                {v.tipo !== 'item' && <button onClick={() => entrar(v.nome || v.tipo, v.iniciativa, v.pv)}>Pôr em combate</button>}
                <button className="perigo" onClick={() => mudar((x) => ({ ...x, biblioteca: x.biblioteca.filter((y) => y.id !== v.id) }))}>Remover</button>
              </div>
            </fieldset>
          );
        })}
      </Quadro>
    </div>
  );
}
