import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@xterm/xterm/css/xterm.css';
import './styles/tokens.css';
import './styles/global.css';
import './styles/motion.css';
import './styles/glass.css';
import './styles/o5.css';
import './styles/o6.css';
import './styles/orb.css';
import { Boot } from './shell/Boot';
import { MotionProvider } from './motion/MotionProvider';
import { studioFromLocation } from './studio';
import { StudioBoot } from './studio/StudioBoot';

// A studio site (After Dark…) is the member edition: one studio, no Orbit apps.
const studio = studioFromLocation();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionProvider>{studio ? <StudioBoot studio={studio} /> : <Boot />}</MotionProvider>
  </StrictMode>,
);
