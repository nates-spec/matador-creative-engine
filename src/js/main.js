// Main entry point — initializes the 3-step app

import { log } from './shared/logger.js';
import { initLogViewer } from './shared/log-viewer.js';
import { initApp } from './app/app-controller.js';
import { initStepReferences } from './app/step-references.js';
import { initStepComposite } from './app/step-composite.js';
import { initStepGallery } from './app/step-gallery.js';

document.addEventListener('DOMContentLoaded', () => {
  log.info('app', 'Matador Creative Engine starting...');
  log.info('app', `User agent: ${navigator.userAgent}`);
  log.info('app', `Page: ${window.location.pathname}`);

  initLogViewer();
  initApp();
  initStepReferences();
  initStepComposite();
  initStepGallery();

  log.info('app', 'All modules initialized');
});
