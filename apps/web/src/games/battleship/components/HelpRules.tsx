export function HelpRules() {
  return (
    <>
      <p>Mar de 10×10. Cada jogador tem: porta-aviões (5), encouraçado (4), dois cruzadores (3) e destróier (2).</p>
      <h3>Posicionamento</h3>
      <p>
        Os dois posicionam a frota ao mesmo tempo, em segredo. As posições ficam guardadas só no servidor — o
        navegador do oponente nunca recebe onde estão seus navios.
      </p>
      <h3>Combate</h3>
      <ul>
        <li>Na sua vez, escolha uma casa do mar inimigo: água (·), acerto (🔥) ou navio afundado (☠️).</li>
        <li>
          <strong>Clássica:</strong> um tiro por vez. <strong>Salva:</strong> um tiro para cada navio seu ainda à
          tona.
        </li>
        <li>Vence quem afundar toda a frota inimiga.</li>
      </ul>
    </>
  );
}
