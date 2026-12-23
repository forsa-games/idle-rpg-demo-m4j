import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './ui/App';
import { fitScreen } from './ui/fitScreen';
import { MockProviderDialog } from './ui/MockProviderDialog';
import { bootGame } from './state/gameStore';
import { bootAuth } from './state/authStore';
import { startCloudSync } from './state/cloudSync';
import { startMarketSync } from './state/marketStore';
import { startShopSync } from './state/shopStore';
import { startLoginSync } from './state/loginStore';

import { preloadPixelSprites, setPixelArt } from './renderer/pixelSprites';
import { useGame } from './state/gameStore';

fitScreen(); // adapta a interface a telas estreitas

// sprites em pixel art carregados antes do 1º quadro (são pequenos e vêm embutidos no build)
void preloadPixelSprites().then(() => {
  void bootAuth(); // sessão de login (Supabase ou simulado)
  bootGame(); // carrega save + inicia o loop da engine
  startMarketSync(); // mercado: entregas e ações pendentes (antes da nuvem, para ouvir o login)
  startShopSync(); // Loja: itens da conta e fim do VIP
  startLoginSync(); // login diário
  startCloudSync(); // progresso na conta (quando logado)
  setPixelArt(useGame.getState().snap?.save.settings.pixelArt !== false);
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
      <MockProviderDialog />
    </StrictMode>,
  );
});
