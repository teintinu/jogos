export function HelpRules() {
  return (
    <>
      <p>Tabuleiro 8×8, começa com 4 peças no centro. Pretas (criador da sala) jogam primeiro.</p>
      <ul>
        <li>
          Cada jogada deve cercar, em linha reta, uma ou mais peças do oponente entre a nova peça e
          outra sua.
        </li>
        <li>Todas as peças cercadas (em todas as direções) são viradas para a sua cor.</li>
        <li>Sem jogada válida, você passa automaticamente.</li>
        <li>Quando ninguém pode jogar, vence quem tiver mais peças.</li>
      </ul>
      <p>Os pontinhos no tabuleiro indicam suas jogadas possíveis.</p>
    </>
  );
}
