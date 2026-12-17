export function HelpRules() {
  return (
    <>
      <p>Cada jogador tem 15 peças. Brancas (criador) andam do ponto 24 ao 1; vermelhas do 1 ao 24. Os dados são sorteados pelo servidor.</p>
      <ul>
        <li>Mova uma peça para cada dado. Dados iguais valem 4 movimentos.</li>
        <li>Não pode parar em ponto com 2 ou mais peças adversárias. Parar sobre uma peça sozinha a manda para o bar.</li>
        <li>Peça no bar precisa entrar antes de qualquer outro movimento.</li>
        <li>Com todas as peças na sua casa (últimos 6 pontos), você pode retirá-las.</li>
        <li>É obrigatório usar o máximo de dados possível; se só der para usar um, use o maior.</li>
        <li>Vence quem retirar as 15 peças primeiro.</li>
      </ul>
      <p>Para jogar: toque na peça (contorno dourado) e depois no ponto de destino destacado.</p>
    </>
  );
}
