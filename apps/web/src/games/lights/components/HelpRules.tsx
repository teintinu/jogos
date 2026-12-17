export function HelpRules() {
  return (
    <>
      <p>
        O tabuleiro começa com luzes apagadas. Cada toque numa casa inverte ela e as quatro casas
        vizinhas (cima, baixo, esquerda e direita). O objetivo é deixar todas acesas.
      </p>
      <ul>
        <li>O tabuleiro é gerado a partir de um estado aceso, então sempre existe solução.</li>
        <li>
          Sozinho: resolve antes do tempo limite. Em duelo: os dois recebem o mesmo tabuleiro
          inicial, cada um com as suas jogadas, e quem acender tudo primeiro vence.
        </li>
        <li>
          No duelo a tela fica dividida: sua metade é interativa e a do oponente mostra o progresso
          dele em tempo real.
        </li>
      </ul>
    </>
  );
}
