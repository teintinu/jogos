export function HelpRules() {
  return (
    <>
      <p>
        4 jogadores em duplas (1º e 3º contra 2º e 4º). Baralho de 40 cartas (sem 8, 9 e 10), 10
        cartas cada.
      </p>
      <ul>
        <li>
          A última carta do baralho define o <strong>trunfo</strong> e fica com quem deu as cartas.
        </li>
        <li>
          É obrigatório seguir o naipe; quem não tem pode jogar qualquer carta (inclusive trunfo).
        </li>
        <li>Força: Ás &gt; 7 &gt; Rei &gt; Valete &gt; Dama &gt; 6 &gt; 5 &gt; 4 &gt; 3 &gt; 2.</li>
        <li>Pontos: Ás 11, 7 (manilha) 10, Rei 4, Valete 3, Dama 2 — total 120.</li>
      </ul>
      <h3>Bandeiras</h3>
      <ul>
        <li>
          Dupla com 61–90 pontos ganha 1 bandeira; 91–119 ganha 2; todas as 120 ganha 4. 60×60
          empata.
        </li>
        <li>Vence a dupla que chegar a 4 bandeiras.</li>
      </ul>
    </>
  );
}
