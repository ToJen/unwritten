import { useGame } from './hooks/useGame';
import { TitleScreen } from './screens/TitleScreen';
import { GameScreen } from './screens/GameScreen';
import { EndingScreen } from './screens/EndingScreen';

export default function App() {
  const game = useGame();
  if (game.phase === 'playing' && game.view) return <GameScreen game={game} />;
  if (game.phase === 'ending' && game.view?.state.ending) return <EndingScreen game={game} />;
  return <TitleScreen game={game} />;
}
