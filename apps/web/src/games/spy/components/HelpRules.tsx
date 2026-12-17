export function HelpRules() {
  return (
    <>
      <p>3 a 8 jogadores. Todos recebem o mesmo local secreto — menos um: o <strong>espião</strong>.</p>
      <ul>
        <li>Conversem pelo chat fazendo perguntas uns aos outros sobre o local, sem entregá-lo de bandeja.</li>
        <li>Cada um vota (em segredo) em quem acha que é o espião. Quando todos votarem:</li>
        <li>se o mais votado for o espião, os locais vencem (+1 cada); senão, o espião vence (+2).</li>
        <li>O espião pode, a qualquer momento, se revelar e chutar o local: acertou, vence a rodada; errou, perde.</li>
        <li>Depois das rodadas, vence quem tiver mais pontos.</li>
      </ul>
    </>
  );
}
