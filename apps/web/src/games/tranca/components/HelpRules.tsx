export function HelpRules() {
  return (
    <>
      <p>Dois baralhos, 11 cartas para cada e dois <strong>mortos</strong>. Com 4 jogadores, em duplas.</p>
      <h3>Na sua vez</h3>
      <ol className="list-decimal pl-5">
        <li>Compre do monte ou pegue o lixo inteiro — mas só se usar a carta do topo num jogo.</li>
        <li>Baixe jogos e/ou acrescente cartas aos jogos da sua equipe.</li>
        <li>Termine descartando uma carta.</li>
      </ol>
      <h3>Jogos</h3>
      <ul>
        <li>Jogos são de cartas do <strong>mesmo valor</strong> (3 ou mais). O <strong>2</strong> é curinga — no máximo um por jogo.</li>
        <li>Canastra (7+ cartas): limpa 200, suja 100.</li>
      </ul>
      <h3>Os 3</h3>
      <ul>
        <li><strong>3 vermelho:</strong> vai direto para a mesa (+100) e você compra outra carta.</li>
        <li><strong>3 preto:</strong> não forma jogo. Se você descartá-lo, o lixo fica <strong>trancado</strong> 🔒 para o próximo jogador.</li>
      </ul>
      <h3>Morto e batida</h3>
      <p>Quem esvaziar a mão pega o morto da equipe. Para bater é preciso ter pego o morto e ter uma canastra. Batida +100. Partida até 1000 (ou o melhor após 8 mãos).</p>
    </>
  );
}
