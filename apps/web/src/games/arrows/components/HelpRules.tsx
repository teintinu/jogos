export function HelpRules() {
  return (
    <>
      <p>
        Cada seta aponta para uma direção. Toque nela para fazê-la sair do tabuleiro — mas só sai se
        todas as casas entre ela e a borda estiverem vazias.
      </p>
      <ul>
        <li>Uma seta bloqueada não se move: tente outra até abrir o caminho.</li>
        <li>O tabuleiro é sempre gerado com solução garantida.</li>
        <li>
          Sozinho: o tempo limite da sala é o seu desafio. Em duelo: os dois recebem o MESMO
          tabuleiro, cada um com o seu progresso, e quem terminar primeiro vence.
        </li>
        <li>
          No duelo a tela fica dividida: sua metade é interativa, a do oponente mostra o progresso
          dele em tempo real.
        </li>
      </ul>
    </>
  );
}
