export function HelpRules() {
  return (
    <>
      <p>
        Tabuleiro 15×15. Pretas (criador da sala) começam; os jogadores se alternam colocando uma
        pedra.
      </p>
      <ul>
        <li>Vence quem formar uma linha de cinco pedras: horizontal, vertical ou diagonal.</li>
        <li>
          <strong>Livre:</strong> seis ou mais em linha também vencem.
        </li>
        <li>
          <strong>Exato:</strong> só exatamente cinco vence — uma linha de seis não conta.
        </li>
        <li>Tabuleiro cheio sem vencedor é empate.</li>
      </ul>
    </>
  );
}
