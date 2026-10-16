import '@fontsource-variable/inter';
import '@fontsource-variable/sora';
import '@fontsource-variable/geist-mono';
import 'dayjs/locale/en-gb';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { startUiZoom } from './theme/uiZoom';

startUiZoom();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
