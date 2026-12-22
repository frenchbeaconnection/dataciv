import { useEffect, type ComponentType } from 'react';
import { MapView } from './map/MapView';
import { AdvisorsPanel } from './panels/AdvisorsPanel';
import { CityPanel } from './panels/CityPanel';
import { DiplomacyPanel } from './panels/DiplomacyPanel';
import { ExplorerPanel } from './panels/ExplorerPanel';
import { JournalPanel } from './panels/JournalPanel';
import { Menu } from './panels/Menu';
import { PoliciesPanel } from './panels/PoliciesPanel';
import { SourcesPanel } from './panels/SourcesPanel';
import { TechPanel } from './panels/TechPanel';
import { VictoryBanner } from './panels/VictoryBanner';
import { useStore, type PanelId } from './store';
import { LensBar, LensLegend } from './ui/LensLegend';
import { NavBar, TopBar } from './ui/TopBar';

const WIDE: PanelId[] = ['technologies', 'explorer'];

const PANELS: Record<PanelId, ComponentType> = {
  ville: CityPanel,
  conseillers: AdvisorsPanel,
  technologies: TechPanel,
  politiques: PoliciesPanel,
  diplomatie: DiplomacyPanel,
  explorer: ExplorerPanel,
  journal: JournalPanel,
  sources: SourcesPanel,
};

export function App() {
  const status = useStore((s) => s.status);
  const message = useStore((s) => s.message);
  const panel = useStore((s) => s.panel);
  const load = useStore((s) => s.load);
  const notify = useStore((s) => s.notify);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => notify(null), 4000);
    return () => clearTimeout(timer);
  }, [message, notify]);

  if (status === 'chargement') return <div className="splash">Arpentage du territoire…</div>;
  if (status === 'erreur') return <div className="splash error">{message}</div>;

  const Active = panel ? PANELS[panel] : null;
  return (
    <div className={`app${status === 'partie' ? ' in-game' : ''}${status === 'partie' && panel ? ' panel-open' : ''}${panel && WIDE.includes(panel) ? ' panel-wide-open' : ''}`}>
      {status === 'partie' && <TopBar />}
      <main className="stage">
        <MapView />
        <div className="map-ui">
          <LensLegend />
          <LensBar />
        </div>
        {status === 'menu' && <Menu />}
        {status === 'partie' && Active && <Active />}
        {status === 'partie' && <VictoryBanner />}
      </main>
      {status === 'partie' && <NavBar />}
      {message && (
        <div className="toast" role="status" onClick={() => notify(null)}>
          {message}
        </div>
      )}
    </div>
  );
}
