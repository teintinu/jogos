export function HelpRules() {
  return (
    <>
      <p>Dois baralhos, 11 cartas para cada. Há dois <strong>mortos</strong> de 11 cartas. Com 4 jogadores, joga-se em duplas.</p>
      <h3>Na sua vez</h3>
      <ol className="list-decimal pl-5">
        <li>Compre do monte <em>ou</em> pegue o lixo inteiro.</li>
        <li>Baixe jogos e/ou acrescente cartas aos jogos da sua equipe.</li>
        <li>Termine descartando uma carta no lixo.</li>
      </ol>
      <h3>Jogos</h3>
      <ul>
        <li>Somente <strong>sequências do mesmo naipe</strong> com 3 ou mais cartas (Ás pode ser baixo ou alto).</li>
        <li>O <strong>2</strong> é curinga — no máximo um por jogo. No seu lugar natural (A-2-3) não conta como curinga.</li>
        <li>Jogo com 7+ cartas é <strong>canastra</strong>: limpa (sem curinga) vale 200, suja 100.</li>
      </ul>
      <h3>Morto e batida</h3>
      <ul>
        <li>Quem esvaziar a mão pela primeira vez pega o morto da equipe.</li>
        <li>Para bater é preciso já ter pego o morto e ter ao menos uma canastra limpa. Batida vale +100.</li>
        <li><strong>Fechado:</strong> só pode pegar o lixo se usar a carta do topo. <strong>Aberto:</strong> pega livremente.</li>
      </ul>
      <h3>Pontos</h3>
      <p>Cartas nos jogos: Ás 15, 2 10, 8 a K 10, 3 a 7 5. Cartas na mão descontam. Equipe que não pegou o morto perde 100. Partida até 1000 (ou o melhor após 8 mãos).</p>
    </>
  );
}
