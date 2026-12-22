import { useState } from 'react';
import { usePlayer, useStore } from '../store';

const LABELS = { science: 'scientifique (ITER)', culture: 'culturelle', score: 'au score' };

export function VictoryBanner() {
  const p = usePlayer();
  const quit = useStore((s) => s.quit);
  const [hidden, setHidden] = useState(false);
  if (!p || !p.state.winner || hidden) return null;
  const { winner, player, factions } = p.state;
  const won = winner.faction === player;
  return (
    <div className="banner">
      <h2>{won ? 'Victoire !' : 'Défaite'}</h2>
      <p>
        {factions[winner.faction].nom} remporte une victoire {LABELS[winner.type]}.
      </p>
      <div className="row" style={{ justifyContent: 'center' }}>
        <button className="secondary" onClick={() => setHidden(true)}>
          Voir la carte
        </button>
        <button className="primary" onClick={quit}>
          Nouvelle partie
        </button>
      </div>
    </div>
  );
}
