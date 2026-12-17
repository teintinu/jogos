export function HelpRules() {
  return (
    <>
      <p>A cada rodada o servidor sorteia uma letra. Preencha uma palavra começando com ela em cada categoria.</p>
      <ul>
        <li>Quando terminar, aperte <strong>STOP</strong>. A rodada fecha quando todos enviarem (ou o tempo acabar).</li>
        <li>As respostas só aparecem para os outros depois que todos enviarem.</li>
        <li>Na revisão, marque respostas dos outros que achar inválidas. A maioria decide.</li>
        <li>Resposta única: 10 pontos · repetida: 5 · vazia, inválida ou com outra letra: 0.</li>
        <li>Acentos são ignorados na comparação.</li>
      </ul>
      <p>Use a conversa para discutir respostas polêmicas!</p>
    </>
  );
}
