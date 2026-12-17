export function HelpRules() {
  return (
    <>
      <p>Todos tentam adivinhar a <strong>mesma</strong> palavra secreta de 5 letras, ao mesmo tempo, em até 6 tentativas.</p>
      <ul>
        <li>🟩 letra certa no lugar certo · 🟨 letra existe em outra posição · ⬛ letra não existe.</li>
        <li>Acentos e ç são ignorados (digite "acao" ou "ação").</li>
        <li>Você vê só as <em>cores</em> dos palpites dos outros, nunca as letras.</li>
        <li>Quando todos terminarem, quem acertou com menos tentativas ganha o ponto (empate: todos pontuam).</li>
        <li>Na variante de 3 palavras, vence quem somar mais pontos.</li>
      </ul>
      <p>A palavra fica guardada só no servidor até a rodada acabar.</p>
    </>
  );
}
