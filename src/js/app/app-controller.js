// App Controller — Manages the 3-step tab wizard

import { log } from '../shared/logger.js';

let currentStep = 1;
const stepCallbacks = {};

const STEP_NAMES = { 1: 'Reference Photos', 2: 'Create Composite', 3: 'Gallery' };

export function initApp() {
  log.info('app', 'App controller initializing');

  // Set up step tab clicks
  document.querySelectorAll('.step-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const step = parseInt(tab.dataset.step);
      if (step) goToStep(step);
    });
  });

  // Mobile hamburger
  document.querySelector('.hamburger')?.addEventListener('click', () => {
    document.querySelector('.navbar-links')?.classList.toggle('open');
  });

  goToStep(1);
}

export function goToStep(step) {
  if (step < 1 || step > 3) return;
  log.action('navigation', `Navigate to Step ${step}: ${STEP_NAMES[step]}`);
  currentStep = step;

  // Update tab active states
  document.querySelectorAll('.step-tab').forEach(tab => {
    tab.classList.toggle('active', parseInt(tab.dataset.step) === step);
  });

  // Show/hide step content
  document.querySelectorAll('.step-content').forEach(el => {
    el.classList.toggle('active', parseInt(el.dataset.step) === step);
  });

  // Fire callback if registered
  if (stepCallbacks[step]) {
    stepCallbacks[step]();
  }
}

export function getCurrentStep() {
  return currentStep;
}

/** Register a callback that fires whenever a step becomes active. */
export function onStepActivated(step, callback) {
  stepCallbacks[step] = callback;
}
