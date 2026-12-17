export function HelpRules() {
  return (
    <>
      <p>Baralho de 52 cartas, 5 para cada. Jogue uma carta do mesmo <strong>naipe</strong> ou do mesmo <strong>valor</strong> do topo.</p>
      <ul>
        <li><strong>7:</strong> o próximo compra 2 — ou rebate com outro 7 (acumula).</li>
        <li><strong>8:</strong> o próximo perde a vez.</li>
        <li><strong>Valete:</strong> pode ser jogado sobre qualquer carta e você escolhe o naipe.</li>
        <li>Sem jogada? Compre 1; se servir pode jogar, senão passe.</li>
        <li>Ao ficar com uma carta, marque “Mau!” — senão compra 1 de penalidade.</li>
        <li>Vence quem esvaziar a mão primeiro.</li>
      </ul>
    </>
  );
}
