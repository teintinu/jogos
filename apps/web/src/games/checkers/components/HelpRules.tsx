export function HelpRules() {
  return (
    <>
      <p>Peças nas casas escuras. Brancas (criador da sala) começam.</p>
      <h3>Movimento</h3>
      <ul>
        <li>Peão anda uma casa na diagonal para frente.</li>
        <li>
          Peão captura saltando uma peça adversária adjacente — para frente <em>ou para trás</em>.
        </li>
        <li>
          Ao terminar o lance na última linha, o peão vira <strong>dama</strong>.
        </li>
        <li>
          A dama é <strong>voadora</strong>: anda e captura a qualquer distância na diagonal.
        </li>
      </ul>
      <h3>Capturas</h3>
      <ul>
        <li>Capturar é obrigatório. Capturas em sequência fazem parte do mesmo lance.</li>
        <li>
          <strong>Lei da maioria:</strong> você deve escolher a sequência que captura mais peças.
        </li>
        <li>Peças capturadas só saem no fim do lance e não podem ser saltadas duas vezes.</li>
      </ul>
      <h3>Fim</h3>
      <ul>
        <li>Perde quem ficar sem peças ou sem lances.</li>
        <li>Empate após 20 lances seguidos só de damas sem capturas.</li>
      </ul>
      <p>Para jogar: toque na peça e depois em cada casa de pouso da sequência.</p>
      <p>Variantes: Brasileira (8×8, 12 peças) e Internacional (10×10, 20 peças).</p>
    </>
  );
}
