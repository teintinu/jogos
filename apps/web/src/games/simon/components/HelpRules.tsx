export function HelpRules() {
  return (
    <>
      <p>
        As cores piscam numa sequência. Depois que a sequência termina, repita-a clicando nas cores
        na mesma ordem. A cada rodada a sequência ganha mais uma cor.
      </p>
      <ul>
        <li>Errar uma cor reinicia a rodada (a sequência é mostrada de novo) e conta um erro.</li>
        <li>
          Sozinho: complete todas as rodadas antes do tempo. Em duelo: a sequência é a mesma para os
          dois e cada um avança no seu ritmo; quem terminar primeiro vence.
        </li>
        <li>Use “Repetir” para ver a sequência atual de novo.</li>
      </ul>
    </>
  );
}
