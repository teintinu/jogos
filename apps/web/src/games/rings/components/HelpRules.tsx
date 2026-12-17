export function HelpRules() {
  return (
    <>
      <p>
        Clique nos números na ordem: 1, 2, 3… até o total. O 1 fica parado no centro; os outros
        anéis giram continuamente, cada um com uma velocidade e uma direção sorteadas.
      </p>
      <ul>
        <li>Clique errado conta como erro, mas não atrapalha a sequência — tente de novo.</li>
        <li>
          Os números já clicados ficam apagados; o próximo alvo aparece no topo do seu painel.
        </li>
        <li>
          Sozinho: complete a sequência antes do tempo limite. Em duelo: os dois recebem os MESMOS
          anéis, cada um com o seu progresso, e quem terminar primeiro vence.
        </li>
        <li>
          No duelo a tela fica dividida: sua metade é interativa, a do oponente mostra o progresso
          dele em tempo real.
        </li>
      </ul>
    </>
  );
}
