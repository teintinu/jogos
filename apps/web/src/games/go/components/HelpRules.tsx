export function HelpRules() {
  return (
    <>
      <p>Pretas (criador da sala) começam. Coloque uma pedra por vez nas interseções.</p>
      <ul>
        <li>
          Pedras ligadas formam um grupo. Um grupo sem liberdades (pontos vazios vizinhos) é
          capturado.
        </li>
        <li>
          Suicídio é proibido: não pode jogar onde seu grupo ficaria sem liberdades (a menos que
          capture).
        </li>
        <li>Ko: é proibido recriar uma posição que já ocorreu.</li>
        <li>Dois passes seguidos encerram a partida.</li>
      </ul>
      <h3>Contagem por área</h3>
      <p>
        Cada jogador soma suas pedras no tabuleiro mais os pontos vazios cercados só por suas
        pedras. As brancas recebem 6,5 pontos de komi. Não há marcação manual de pedras mortas:
        capture-as antes de passar.
      </p>
    </>
  );
}
