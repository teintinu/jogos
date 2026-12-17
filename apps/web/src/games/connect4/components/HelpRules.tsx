export function HelpRules() {
  return (
    <>
      <p>
        Os jogadores se alternam soltando uma ficha numa coluna; ela cai até a posição mais baixa
        livre.
      </p>
      <ul>
        <li>
          Vence quem formar <strong>4 fichas em linha</strong>: horizontal, vertical ou diagonal.
        </li>
        <li>Se o tabuleiro encher sem ninguém conectar 4, é empate.</li>
        <li>O criador da sala (vermelho) começa.</li>
      </ul>
      <h3>Variantes</h3>
      <ul>
        <li>Clássico: 7 colunas × 6 linhas.</li>
        <li>Grande: 9 colunas × 7 linhas.</li>
      </ul>
    </>
  );
}
