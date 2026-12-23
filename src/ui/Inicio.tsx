import { useEffect, useState } from 'react';
import { Quadro, useRolar } from './base';
import { Tela } from './Tela';
import { cenaExemplo, Cena } from '../mapa/modelo';
import { explorar } from '../mapa/geometria';

// A capa ja e o produto: um mapa jogavel e um dado.
export function Inicio() {
  const [cena, setCena] = useState<Cena>(() => explorar(cenaExemplo()));
  const [andar, setAndar] = useState(cena.andares[0].id);
  const rola = useRolar();
  useEffect(() => { document.title = 'RPGPedia: fichas e mesa virtual para Feiticeiros & Maldições'; }, []);
  return (
    <div className="pagina-capa">
      <header className="manchete">
        <h1>A porta está fechada. O que tem atrás dela?</h1>
        <p>Fichas de Feiticeiros &amp; Maldições 2.5.2 que fazem as contas, mesa virtual com névoa e luz, e um editor de mapas. No navegador, sem cadastro.</p>
        <div className="linha">
          <a className="botao forte" href="#/fichas">Abrir uma ficha</a>
          <a className="botao" href="#/mesa">Ir para a mesa</a>
          <button onClick={() => rola('d20', 'Teste')}>Rolar um d20</button>
        </div>
      </header>
      <div className="vitrine">
        <Tela cena={cena} andarId={andar} trocarAndar={setAndar} papel="jogador" ferramenta="mover" pincel={{ piso: 'madeira', movel: 'mesa', som: 'vento' }} rotulo="" selecionar={() => {}} mudar={(f) => setCena(f)} titulo="Experimente: arraste Aoi ou Ren e clique numa porta" />
      </div>
      <div className="paginas tres">
        <Quadro titulo="Quem vê o quê"><p>O mestre enxerga o mapa inteiro. Cada jogador só vê o que o grupo alcança: parede tampa, porta fechada esconde, no escuro só o que tem luz.</p><a href="#/mesa">Comparar lado a lado</a></Quadro>
        <Quadro titulo="A ficha faz as contas"><p>Origem, especialização, atributos, perícias, defesa e energia. Clique em qualquer bônus para rolar.</p><a href="#/fichas">Ver a ficha de exemplo</a></Quadro>
        <Quadro titulo="Entre uma sessão e outra"><p>Iniciativa com condições que acabam sozinhas, diário com anotações do mestre, presença e resumo da sessão.</p><a href="#/campanhas">Criar campanha</a></Quadro>
      </div>
    </div>
  );
}
