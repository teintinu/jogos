export function HelpRules() {
  return (
    <>
      <p>Escopa (Escova) com baralho de 40 cartas. 2 jogadores ou duplas.</p>
      <ul>
        <li>Valores: Ás 1, 2 a 7 pelo número, Valete 8, Dama 9, Rei 10.</li>
        <li>
          Cada um recebe 3 cartas; 4 vão para a mesa. Quando as mãos acabam, distribui-se mais 3.
        </li>
        <li>
          Na sua vez, jogue uma carta. Se ela somada a cartas da mesa der <strong>15</strong>, você
          pode capturá-las.
        </li>
        <li>
          Se capturar todas as cartas da mesa, faz uma <strong>escova</strong> (1 ponto). A última
          jogada não conta escova.
        </li>
        <li>No fim da mão, as cartas que sobraram vão para quem capturou por último.</li>
      </ul>
      <h3>Pontos por mão</h3>
      <ul>
        <li>
          Mais cartas: 1 · Mais ouros: 1 · Mais setes: 1 · Sete belo (7♦): 1 · Cada escova: 1.
        </li>
        <li>Vence quem chegar primeiro a 21 (ou 11) pontos.</li>
      </ul>
    </>
  );
}
