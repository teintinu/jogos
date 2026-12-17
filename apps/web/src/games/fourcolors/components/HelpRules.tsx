export function HelpRules() {
  return (
    <>
      <p>Cada jogador recebe 7 cartas. Jogue uma carta da mesma <strong>cor</strong> ou do mesmo <strong>número/símbolo</strong> do topo.</p>
      <ul>
        <li>⦸ Pula: o próximo perde a vez. ⇄ Inverte: muda o sentido (com 2 jogadores, funciona como pula).</li>
        <li>+2: o próximo compra 2 e perde a vez. ★ Coringa: escolhe a cor. +4: escolhe a cor e o próximo compra 4.</li>
        <li>Sem jogada? Compre 1. Se ela servir, pode jogá-la; senão, passe.</li>
        <li>Ao ficar com uma carta, marque “Última!” — senão compra 2 de penalidade.</li>
        <li><strong>Acumula:</strong> +2 e +4 podem ser rebatidos; quem não rebater compra tudo.</li>
        <li>Vence quem esvaziar a mão primeiro.</li>
      </ul>
    </>
  );
}
