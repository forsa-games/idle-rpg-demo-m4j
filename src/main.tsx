import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './ui/App';
import { bootGame } from './state/gameStore';

import { preloadPixelSprites, setPixelArt } from './renderer/pixelSprites';
import { useGame } from './state/gameStore';

// sprites em pixel art carregados antes do 1º quadro (são pequenos e vêm embutidos no build)
void preloadPixelSprites().then(() => {
  bootGame(); // carrega save + inicia o loop da engine
  setPixelArt(useGame.getState().snap?.save.settings.pixelArt !== false);
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
