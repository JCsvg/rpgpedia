import { useState } from 'react';
import { useLoja, novoId, baixar } from '../loja';
import { novoPersonagem, Personagem, registrar, sanear } from '../personagem';
import { empacotar } from '../compartilhar';
import { ATRIBUTOS, Atr, Base, bonusOrigem, CONDICOES, derivados, ESPECIALIZACOES, errosFicha, Esp, Grau, menorDoPar, NOME_ATR, ORIGENS, PERICIAS, pontosDeNivel, pontosGastos, PONTOS_COMPRA, RESISTENCIAS, VALORES_FIXOS, zeros } from '../regras/fm';
import { rolarAtributo, sortear } from '../regras/dados';
import { Campo, Numero, Quadro, sinal, useRolar } from './base';
import { publicar } from '../acervo';

export const exemplo = () => {
  const p = novoPersonagem('Feiticeira de exemplo');
  p.base.pericias = { 'Percepção': 1, Atletismo: 1, Acrobacia: 1 };
  p.base.resistencias = { Fortitude: 1 };
  p.itens = [{ id: novoId(), nome: 'Lanterna', qtd: 1, notas: '', equipado: true }];
  return p;
};
let inicial: Personagem[] | undefined;
export const usePersonagens = () => useLoja<Personagem[]>('personagens', (inicial ??= [exemplo()]));

export function Fichas({ id }: { id?: string }) {
  const [todos, setTodos] = usePersonagens();
  const atual = todos.find((p) => p.id === id) ?? todos[0];
  const [aviso, setAviso] = useState('');
  const criar = (p: Personagem) => { setTodos((t) => [...t, p]); location.hash = '#/fichas/' + p.id; };
  const importar = async (arq?: File) => {
    if (!arq) return;
    try { if (arq.size > 1e6) throw new Error('Arquivo grande demais.'); criar(sanear(JSON.parse(await arq.text()))); setAviso('Ficha importada.'); }
    catch (e) { setAviso(e instanceof SyntaxError ? 'O arquivo não é um JSON válido.' : (e as Error).message); }
  };
  return (
    <>
      <div className="faixa">
        <h1>Fichas</h1>
        <div className="abas" role="list">
          {todos.map((p) => <a role="listitem" key={p.id} href={'#/fichas/' + p.id} aria-current={p.id === atual?.id}>{p.nome}</a>)}
        </div>
        <div className="acoes">
          <button onClick={() => criar(novoPersonagem())}>Nova ficha</button>
          <label className="botao">Importar<input type="file" accept=".json" hidden onChange={(e) => { importar(e.target.files?.[0]); e.target.value = ''; }} /></label>
        </div>
      </div>
      {aviso && <p className="aviso" role="status">{aviso}</p>}
      {atual ? <Ficha key={atual.id} p={atual}
        mudar={(f) => setTodos((t) => t.map((x) => (x.id === atual.id ? f(x) : x)))}
        apagar={() => { if (confirm(`Apagar a ficha "${atual.nome}"?`)) { setTodos((t) => t.filter((x) => x.id !== atual.id)); location.hash = '#/fichas'; } }}
        duplicar={() => criar({ ...structuredClone(atual), id: novoId(), nome: atual.nome + ' (cópia)' })} />
        : <Quadro><p>Nenhuma ficha ainda. Crie a primeira em "Nova ficha".</p></Quadro>}
    </>
  );
}

function Barra({ nome, atual, max, mudar, classe }: { nome: string; atual: number; max: number; mudar: (n: number) => void; classe: string }) {
  return (
    <div className={'recurso ' + classe}>
      <div><span>{nome}</span><b>{atual}<small>/{max}</small></b></div>
      <div className="medidor" role="meter" aria-label={nome} aria-valuenow={atual} aria-valuemin={0} aria-valuemax={max}>
        <i style={{ width: `${Math.max(0, Math.min(100, (100 * atual) / Math.max(1, max)))}%` }} />
      </div>
      <div className="linha">{[-5, -1, 1, 5].map((n) => <button key={n} aria-label={`${nome} ${sinal(n)}`} onClick={() => mudar(Math.max(0, Math.min(max, atual + n)))}>{sinal(n)}</button>)}</div>
    </div>
  );
}

function Graus({ lista, valores, graus, mudar, rolarTeste }: { lista: [string, Atr][]; valores: Record<string, number>; graus: Record<string, Grau>; mudar: (n: string, g: Grau) => void; rolarTeste: (n: string, b: number) => void }) {
  return (
    <ul className="pericias">
      {lista.map(([nome, a]) => {
        const g = graus[nome] ?? 0;
        return (
          <li key={nome}>
            <button className={'grau g' + g} aria-label={`${nome}: ${['sem treino', 'treinado', 'mestre'][g]}. Mudar`} title={['sem treino', 'treinado', 'mestre'][g]} onClick={() => mudar(nome, ((g + 1) % 3) as Grau)} />
            <button className="nome" onClick={() => rolarTeste(nome, valores[nome])}>{nome} <small>{a.toUpperCase()}</small></button>
            <b>{sinal(valores[nome])}</b>
          </li>
        );
      })}
    </ul>
  );
}

export function Ficha({ p, mudar, apagar, duplicar }: { p: Personagem; mudar: (f: (p: Personagem) => Personagem) => void; apagar: () => void; duplicar: () => void }) {
  const rola = useRolar();
  const b = p.base, d = derivados(b), erros = errosFicha(b, p.metodo);
  const [link, setLink] = useState('');
  const base = (parte: Partial<Base>) => mudar((x) => ({ ...x, base: { ...x.base, ...parte } }));
  const teste = (nome: string, bonus: number) => rola('d20' + sinal(bonus), nome, p.nome);
  const pvAtual = Math.min(p.pvAtual ?? d.pv, d.pv), peAtual = Math.min(p.peAtual ?? d.pe, d.pe);
  const bonus = ORIGENS[b.origem].bonus;
  const maior = ATRIBUTOS.find((a) => b.escolhaOrigem[a] === 2), menor = ATRIBUTOS.find((a) => b.escolhaOrigem[a] === 1);

  const origem = (o: string) => {
    const bn = ORIGENS[o].bonus;
    const escolha = bn.tipo === 'duplo' ? { [bn.maior?.[0] ?? 'for']: 2, [bn.maior?.[1] ?? 'con']: 1 } : {};
    const esp: Esp = o === 'restringido' ? 'restringido' : b.esp === 'restringido' ? 'combate' : b.esp;
    base({ origem: o, escolhaOrigem: escolha, esp, chave: ESPECIALIZACOES[esp].chave[0] });
  };
  const nivel = (n: number) => mudar((x) => registrar({ ...x, base: { ...x.base, nivel: n } }, `Nível ${x.base.nivel} para ${n}`));
  const descanso = () => mudar((x) => registrar({ ...x, pvAtual: null, peAtual: null }, 'Descanso longo'));
  const compartilhar = async () => {
    const url = `${location.origin}${location.pathname}#/ver/${await empacotar(p)}`;
    setLink(url);
    navigator.clipboard?.writeText(url).catch(() => {});
  };
  const usarFeitico = (nome: string, custo: number, dado: string) => {
    if (custo > peAtual) return alert(`Faltam ${custo - peAtual} de ${d.nomePe} para ${nome}.`);
    mudar((x) => registrar({ ...x, peAtual: peAtual - custo }, `Usou ${nome || 'feitiço'} (${custo} de ${d.nomePe})`));
    if (dado.trim()) rola(dado, nome, p.nome);
  };

  return (
    <div className="paginas">
      <Quadro className="capa">
        <input className="nome-personagem" aria-label="Nome do personagem" value={p.nome} maxLength={80} onChange={(e) => mudar((x) => ({ ...x, nome: e.target.value }))} />
        <div className="grade-campos">
          <Campo rotulo="Jogador"><input value={p.jogador} maxLength={80} onChange={(e) => mudar((x) => ({ ...x, jogador: e.target.value }))} /></Campo>
          <Campo rotulo="Nível"><Numero rotulo="Nível" valor={b.nivel} min={1} max={20} mudar={nivel} /></Campo>
          <Campo rotulo="Origem"><select value={b.origem} onChange={(e) => origem(e.target.value)}>{Object.entries(ORIGENS).map(([k, o]) => <option key={k} value={k}>{o.nome}</option>)}</select></Campo>
          <Campo rotulo="Especialização"><select value={b.esp} onChange={(e) => { const esp = e.target.value as Esp; base({ esp, chave: ESPECIALIZACOES[esp].chave[0], rolagensPv: undefined }); }}>
            {Object.entries(ESPECIALIZACOES).filter(([k]) => (k === 'restringido') === (b.origem === 'restringido')).map(([k, e]) => <option key={k} value={k}>{e.nome}</option>)}</select></Campo>
          <Campo rotulo="Atributo-chave"><select value={b.chave} onChange={(e) => base({ chave: e.target.value as Atr })}>{ESPECIALIZACOES[b.esp].chave.map((a) => <option key={a} value={a}>{NOME_ATR[a]}</option>)}</select></Campo>
          <Campo rotulo="Atributos por"><select value={p.metodo} onChange={(e) => {
            const m = e.target.value as Personagem['metodo'];
            const atributos = m === 'pontos' ? { for: 10, des: 10, con: 10, int: 10, sab: 10, pre: 10 } : m === 'fixos' ? Object.fromEntries(ATRIBUTOS.map((a, i) => [a, VALORES_FIXOS[i]])) as Base['atributos'] : Object.fromEntries(ATRIBUTOS.map((a) => [a, rolarAtributo()])) as Base['atributos'];
            mudar((x) => ({ ...x, metodo: m, base: { ...x.base, atributos } }));
          }}><option value="fixos">Valores fixos</option><option value="pontos">Compra por pontos</option><option value="rolagem">Rolagem 4d6</option></select></Campo>
        </div>
        {erros.length > 0 && <ul className="erro" role="alert">{erros.map((e) => <li key={e}>{e}</li>)}</ul>}
        <div className="linha">
          <button onClick={compartilhar}>Link de leitura</button>
          <button onClick={() => baixar(p.nome + '.json', JSON.stringify(p, null, 1))}>Exportar</button>
          <button onClick={duplicar}>Duplicar</button>
          <button onClick={() => { publicar('personagem', p.nome, p); alert('Guardado no acervo.'); }}>Guardar no acervo</button>
          <button className="perigo" onClick={apagar}>Apagar</button>
        </div>
        {link && <Campo rotulo="Link copiado (quem abrir só lê)"><input readOnly value={link} onFocus={(e) => e.target.select()} /></Campo>}
      </Quadro>

      <Quadro className="vitais" titulo="Em combate" acoes={<button onClick={descanso}>Descanso longo</button>}>
        <Barra nome="Vida" classe="vida" atual={pvAtual} max={d.pv} mudar={(n) => mudar((x) => ({ ...x, pvAtual: n }))} />
        <Barra nome={d.nomePe} classe="energia" atual={peAtual} max={d.pe} mudar={(n) => mudar((x) => ({ ...x, peAtual: n }))} />
        <dl className="selos">
          <div><dt>Defesa</dt><dd>{d.defesa}</dd></div>
          <div><dt>Iniciativa</dt><dd><button onClick={() => teste('Iniciativa', d.iniciativa)}>{sinal(d.iniciativa)}</button></dd></div>
          <div><dt>Atenção</dt><dd>{d.atencao}</dd></div>
          <div><dt>Deslocamento</dt><dd>{d.deslocamento} m</dd></div>
          <div><dt>CD</dt><dd>{d.cd}</dd></div>
          <div><dt>Treino</dt><dd>{sinal(d.treino)}</dd></div>
        </dl>
        <div className="linha">
          <button onClick={() => teste('Ataque corpo a corpo', d.ataques.corpo)}>Corpo a corpo {sinal(d.ataques.corpo)}</button>
          <button onClick={() => teste('Ataque à distância', d.ataques.distancia)}>Distância {sinal(d.ataques.distancia)}</button>
          <button onClick={() => teste('Ataque amaldiçoado', d.ataques.amaldicoado)}>Amaldiçoado {sinal(d.ataques.amaldicoado)}</button>
        </div>
        <Campo rotulo="Condições">
          <select value="" onChange={(e) => e.target.value && mudar((x) => ({ ...x, condicoes: [...new Set([...x.condicoes, e.target.value])] }))}>
            <option value="">Aplicar condição</option>
            {Object.entries(CONDICOES).map(([g, l]) => <optgroup key={g} label={g}>{l.map((c) => <option key={c}>{c}</option>)}</optgroup>)}
          </select>
        </Campo>
        <div className="linha">{p.condicoes.map((c) => <button key={c} className="condicao" aria-label={'Remover ' + c} onClick={() => mudar((x) => ({ ...x, condicoes: x.condicoes.filter((y) => y !== c) }))}>{c} ×</button>)}</div>
      </Quadro>

      <Quadro className="atributos" titulo="Atributos" acoes={p.metodo === 'pontos' && <span>{PONTOS_COMPRA - pontosGastos(b.atributos) || 0} pontos livres</span>}>
        <div className="hexa">
          {ATRIBUTOS.map((a) => (
            <div className="atributo" key={a}>
              <span>{NOME_ATR[a]}</span>
              <button className="mod" aria-label={'Testar ' + NOME_ATR[a]} onClick={() => teste(NOME_ATR[a], d.mods[a])}>{sinal(d.mods[a])}</button>
              <b>{d.valores[a]}</b>
              <label>base <Numero rotulo={'Base de ' + NOME_ATR[a]} valor={b.atributos[a]} min={1} max={20} mudar={(n) => base({ atributos: { ...b.atributos, [a]: n } })} /></label>
              {pontosDeNivel(b.nivel) > 0 && <label>nível <Numero rotulo={'Pontos de nível em ' + NOME_ATR[a]} valor={b.deNivel[a] ?? 0} min={0} max={10} mudar={(n) => base({ deNivel: { ...b.deNivel, [a]: n } })} /></label>}
              {bonusOrigem(b.origem, b.escolhaOrigem)[a] > 0 && <small>origem {sinal(bonusOrigem(b.origem, b.escolhaOrigem)[a])}</small>}
            </div>
          ))}
        </div>
        {bonus.tipo === 'duplo' ? (
          <div className="grade-campos">
            <Campo rotulo="Origem dá +2 em"><select value={maior ?? ''} onChange={(e) => { const m = e.target.value as Atr; const resto = menorDoPar(bonus.maior, m); base({ escolhaOrigem: { [m]: 2, [menor && resto.includes(menor) ? menor : resto[0]]: 1 } }); }}>
              {(bonus.maior ?? [...ATRIBUTOS]).map((a) => <option key={a} value={a}>{NOME_ATR[a]}</option>)}</select></Campo>
            <Campo rotulo="e +1 em"><select value={menor ?? ''} onChange={(e) => base({ escolhaOrigem: { [maior!]: 2, [e.target.value]: 1 } })}>
              {menorDoPar(bonus.maior, maior ?? 'for').map((a) => <option key={a} value={a}>{NOME_ATR[a]}</option>)}</select></Campo>
          </div>
        ) : (
          <div className="grade-campos">
            <p>Pontos de origem: {bonus.pontos}{bonus.fixo && ', além do +1 em Força, Destreza e Constituição'}.</p>
            {(bonus.em ?? [...ATRIBUTOS]).map((a) => <Campo key={a} rotulo={NOME_ATR[a]}><Numero rotulo={'Pontos de origem em ' + NOME_ATR[a]} valor={b.escolhaOrigem[a] ?? 0} min={0} max={bonus.max} mudar={(n) => base({ escolhaOrigem: { ...zeros(), ...b.escolhaOrigem, [a]: n } })} /></Campo>)}
          </div>
        )}
        {b.nivel > 1 && (
          <p className="linha">Vida por nível: {b.rolagensPv ? 'rolada' : `fixa (${ESPECIALIZACOES[b.esp].fixo})`}
            <button onClick={() => base({ rolagensPv: b.rolagensPv ? undefined : Array.from({ length: 19 }, () => sortear(ESPECIALIZACOES[b.esp].dado)) })}>{b.rolagensPv ? 'Usar valor fixo' : `Rolar d${ESPECIALIZACOES[b.esp].dado}`}</button></p>
        )}
      </Quadro>

      <Quadro className="quadro-pericias" titulo="Perícias">
        <Graus lista={PERICIAS} valores={d.pericias} graus={b.pericias} mudar={(n, g) => base({ pericias: { ...b.pericias, [n]: g } })} rolarTeste={teste} />
        <h3>Resistências</h3>
        <Graus lista={RESISTENCIAS} valores={d.resistencias} graus={b.resistencias} mudar={(n, g) => base({ resistencias: { ...b.resistencias, [n]: g } })} rolarTeste={teste} />
      </Quadro>

      <Quadro className="tecnica" titulo="Técnica" acoes={<><button disabled={!p.tecnica.nome.trim()} onClick={() => { publicar('técnica', p.tecnica.nome, p.tecnica); alert('Técnica guardada no acervo.'); }}>Guardar técnica</button><button onClick={() => mudar((x) => ({ ...x, tecnica: { ...x.tecnica, feiticos: [...x.tecnica.feiticos, { id: novoId(), nome: '', nivel: 0, custo: 0, dado: '', texto: '' }] } }))}>Novo feitiço</button></>}>
        <Campo rotulo="Nome da técnica"><input value={p.tecnica.nome} onChange={(e) => mudar((x) => ({ ...x, tecnica: { ...x.tecnica, nome: e.target.value } }))} /></Campo>
        <Campo rotulo="Funcionamento"><textarea rows={3} value={p.tecnica.descricao} onChange={(e) => mudar((x) => ({ ...x, tecnica: { ...x.tecnica, descricao: e.target.value } }))} /></Campo>
        {p.tecnica.feiticos.map((f) => {
          const em = (parte: Partial<typeof f>) => mudar((x) => ({ ...x, tecnica: { ...x.tecnica, feiticos: x.tecnica.feiticos.map((y) => (y.id === f.id ? { ...y, ...parte } : y)) } }));
          return (
            <fieldset key={f.id} className="feitico">
              <input aria-label="Nome do feitiço" placeholder="Nome do feitiço" value={f.nome} onChange={(e) => em({ nome: e.target.value })} />
              <label>Nível <Numero rotulo="Nível do feitiço" valor={f.nivel} min={0} max={5} mudar={(n) => em({ nivel: n })} /></label>
              <label>Custo <Numero rotulo="Custo do feitiço" valor={f.custo} min={0} mudar={(n) => em({ custo: n })} /></label>
              <label>Dados <input aria-label="Dados do feitiço" placeholder="2d8+3" value={f.dado} onChange={(e) => em({ dado: e.target.value })} /></label>
              <textarea aria-label="Descrição do feitiço" rows={2} value={f.texto} onChange={(e) => em({ texto: e.target.value })} />
              <div className="linha"><button className="usar" onClick={() => usarFeitico(f.nome, f.custo, f.dado)}>Usar</button>
                <button className="perigo" onClick={() => mudar((x) => ({ ...x, tecnica: { ...x.tecnica, feiticos: x.tecnica.feiticos.filter((y) => y.id !== f.id) } }))}>Remover</button></div>
            </fieldset>
          );
        })}
      </Quadro>

      <Quadro className="inventario" titulo="Inventário" acoes={<button onClick={() => mudar((x) => ({ ...x, itens: [...x.itens, { id: novoId(), nome: '', qtd: 1, notas: '', equipado: false }] }))}>Novo item</button>}>
        {p.itens.length === 0 && <p>Mochila vazia.</p>}
        {p.itens.map((i) => {
          const em = (parte: Partial<typeof i>) => mudar((x) => ({ ...x, itens: x.itens.map((y) => (y.id === i.id ? { ...y, ...parte } : y)) }));
          return (
            <div key={i.id} className="item">
              <input type="checkbox" aria-label="Equipado" title="Equipado" checked={i.equipado} onChange={(e) => em({ equipado: e.target.checked })} />
              <input aria-label="Nome do item" placeholder="Item" value={i.nome} onChange={(e) => em({ nome: e.target.value })} />
              <Numero rotulo="Quantidade" valor={i.qtd} min={0} mudar={(n) => em({ qtd: n })} />
              <button aria-label={'Remover ' + i.nome} onClick={() => mudar((x) => ({ ...x, itens: x.itens.filter((y) => y.id !== i.id) }))}>×</button>
            </div>
          );
        })}
        <h3>Ajustes de outros bônus</h3>
        <div className="grade-campos">
          {(['pv', 'pe', 'defesa', 'iniciativa'] as const).map((k) => <Campo key={k} rotulo={{ pv: 'Vida', pe: d.nomePe, defesa: 'Defesa', iniciativa: 'Iniciativa' }[k]}><Numero rotulo={'Ajuste de ' + k} valor={b.outros[k]} mudar={(n) => base({ outros: { ...b.outros, [k]: n } })} /></Campo>)}
        </div>
      </Quadro>

      <Quadro className="historia" titulo="Anotações e evolução">
        <textarea aria-label="Anotações" rows={5} value={p.notas} onChange={(e) => mudar((x) => ({ ...x, notas: e.target.value }))} />
        <ol className="historico">{p.historico.slice(0, 20).map((h, i) => <li key={i}><small>{new Date(h.quando).toLocaleString('pt-BR')}</small> {h.texto}</li>)}</ol>
      </Quadro>
    </div>
  );
}
