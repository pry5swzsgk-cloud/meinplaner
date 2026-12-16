import { MotionConfig } from 'motion/react';
import { BackupDialog } from './components/BackupDialog';
import { KalenderDialog } from './components/KalenderDialog';
import { BuchDialog } from './components/widgets/BuchDialog';
import { GymDialog } from './components/gym/GymDialog';
import { WorkoutDialog } from './components/gym/WorkoutDialog';
import { EinstellungenDialog } from './components/EinstellungenDialog';
import { EintragDialog } from './components/planer/EintragDialog';
import { GanztagsDialog } from './components/planer/GanztagsDialog';
import { Kalender } from './components/planer/Kalender';
import { KategorienDialog } from './components/planer/KategorienDialog';
import { Notizen } from './components/notizen/Notizen';
import { Planny } from './components/planny/Planny';
import { Seitenleiste } from './components/Seitenleiste';
import { SpeicherHinweis } from './components/SpeicherHinweis';
import { Toasts } from './components/Toasts';
import { WidgetRaster } from './components/widgets/WidgetRaster';
import { WidgetsAnpassen } from './components/widgets/WidgetsAnpassen';
import { useErinnerungen } from './hooks/useErinnerungen';
import { useFristen } from './hooks/useFristen';
import { useThemaAnwenden } from './hooks/thema';
import { usePlaner } from './store';
import { useSymbolAnwenden } from './store/symbol';

export default function App() {
  useErinnerungen();
  useFristen();
  useThemaAnwenden();
  useSymbolAnwenden();
  const bereich = usePlaner((s) => s.bereich);
  const anpassen = usePlaner((s) => s.anpassen);
  return (
    // reducedMotion="user": Bei „Bewegung reduzieren“ fallen Bewegung und Skalierung weg, Ein- und Ausblenden bleibt.
    <MotionConfig reducedMotion="user">
      <div className="app">
        <Seitenleiste />
        <main className="haupt">
          <SpeicherHinweis />
          {bereich === 'notizen' ? <Notizen /> : anpassen ? <WidgetsAnpassen /> : <Kalender />}
          <WidgetRaster />
        </main>
      </div>
      <EinstellungenDialog />
      <EintragDialog />
      <GanztagsDialog />
      <KategorienDialog />
      <BuchDialog />
      <GymDialog />
      <WorkoutDialog />
      <BackupDialog />
      <KalenderDialog />
      <Planny />
      <Toasts />
    </MotionConfig>
  );
}
