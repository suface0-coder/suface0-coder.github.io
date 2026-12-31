// The portal first, then the player's save, and only then the game itself.
import { platform } from './platform.js';
await platform.init();
platform.progress(10);
await import('./game.js');
document.body.style.visibility = '';
