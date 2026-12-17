import { type FormEvent, useState } from 'react';
import { registerProfile } from '../../lib/identity';

export function Onboarding() {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await registerProfile(name.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível conectar ao servidor.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-sm space-y-3 text-center">
        <div className="text-6xl" aria-hidden>
          🎲
        </div>
        <h1 className="font-display text-4xl text-cream-50">Jogos</h1>
        <p className="text-cream-300">Como seus oponentes vão te chamar?</p>
        <input
          autoFocus
          maxLength={32}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Seu apelido"
          className="input w-full text-center text-lg"
        />
        <button type="submit" disabled={busy || !name.trim()} className="btn-primary w-full">
          {busy ? 'Entrando…' : 'Começar'}
        </button>
        {error && <p className="text-sm text-clay-400">{error}</p>}
      </form>
    </main>
  );
}
