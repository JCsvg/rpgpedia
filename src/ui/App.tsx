import { useEffect, useState } from 'react';
import { ProvedorDados } from './base';
import { Inicio } from './Inicio';
import { Fichas } from './Fichas';
import { Mesa } from './Mesa';
import { Campanhas } from './Campanhas';
import { Acervo } from './Acervo';
import { Convite, VerFicha } from './Link';

const rota = () => location.hash.replace(/^#\/?/, '').split('/');
const ABAS = [['', 'Capa'], ['fichas', 'Fichas'], ['mesa', 'Mesa'], ['campanhas', 'Campanhas'], ['acervo', 'Acervo']];

export function App() {
  const [[pagina, a, b], setRota] = useState(rota);
  useEffect(() => {
    const f = () => { setRota(rota()); scrollTo(0, 0); };
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  const soJogador = pagina === 'mesa' && b === 'jogador';
  return (
    <ProvedorDados>
      {!soJogador && (
        <nav className="lombada" aria-label="Seções">
          <a className="marca" href="#/">RPG<br />Pedia</a>
          {ABAS.map(([r, n]) => <a key={r} href={'#/' + r} aria-current={pagina === r ? 'page' : undefined}>{n}</a>)}
        </nav>
      )}
      <main className={soJogador ? 'cheio' : ''}>
        {pagina === 'fichas' ? <Fichas id={a} /> : pagina === 'mesa' ? <Mesa id={a} papel={b} /> : pagina === 'campanhas' ? <Campanhas id={a} />
          : pagina === 'acervo' ? <Acervo /> : pagina === 'ver' ? <VerFicha dado={a ?? ''} /> : pagina === 'convite' ? <Convite dado={a ?? ''} /> : <Inicio />}
        {!soJogador && <footer>Projeto de fã, sem fins lucrativos, feito por JC. Os cálculos seguem Feiticeiros &amp; Maldições 2.5.2, de Setsugiri e equipe. O texto das regras não está aqui: consulte o livro. Jujutsu Kaisen é de Gege Akutami.</footer>}
      </main>
    </ProvedorDados>
  );
}
