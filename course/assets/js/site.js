import {
  createProgress,
  exportProgress,
  importProgress,
  loadProgress,
  saveProgress,
} from './core/progress.js';
import { moduleHearts, moduleJourneyState, playerLevel } from './core/progress-rewards.js';

const form = document.querySelector('#create-progress');
const aliasInput = document.querySelector('#alias');
const exportButton = document.querySelector('#export-progress');
const importInput = document.querySelector('#import-file');
const summary = document.querySelector('#progress-summary');
const status = document.querySelector('#site-status');
const playerName = document.querySelector('#player-name');
const playerLevelLabel = document.querySelector('#player-level');
const xpTotal = document.querySelector('#xp-total');
const xpProgress = document.querySelector('#xp-progress');
const xpNext = document.querySelector('#xp-next');
const heartTotal = document.querySelector('#heart-total');
const badgeTotal = document.querySelector('#badge-total');
let progress = null;

function renderProgress(value) {
  progress = value;
  const xp = value?.xp_total ?? 0;
  const level = playerLevel(xp);
  const currentLevelStart = (level - 1) ** 2 * 100;
  const nextLevelXp = level ** 2 * 100;
  const levelProgress = xp - currentLevelStart;
  const needed = nextLevelXp - currentLevelStart;
  const hearts = Object.values(value?.modules ?? {})
    .map(moduleHearts)
    .reduce((total, module) => total + module.quiz + module.exercises + module.fight, 0);

  playerName.textContent = value?.alias ?? 'Nouveau personnage';
  playerLevelLabel.textContent = `Niveau ${level} · ${level === 1 ? 'Explorateur' : 'Aventurier'}`;
  xpTotal.textContent = `${xp.toLocaleString('fr-FR')} XP`;
  xpProgress.max = needed;
  xpProgress.value = levelProgress;
  xpProgress.textContent = `${Math.round(levelProgress / needed * 100)} %`;
  xpNext.textContent = level < 10
    ? `Encore ${(nextLevelXp - xp).toLocaleString('fr-FR')} XP pour atteindre le niveau ${level + 1}.`
    : 'Niveau maximum atteint : bravo, légende des données !';
  heartTotal.textContent = `${hearts} / 30`;
  badgeTotal.textContent = String(value?.badges.length ?? 0);
  exportButton.disabled = !value;
  summary.textContent = value
    ? `Progression de ${value.alias} — ${xp.toLocaleString('fr-FR')} XP, ${Object.keys(value.modules).length} module(s) commencé(s).`
    : 'Aucune progression chargée.';
  if (value) aliasInput.value = value.alias;

  const cards = [...document.querySelectorAll('.map-node[data-module]')];
  const availableModules = cards
    .filter(card => card.dataset.available === 'true')
    .map(card => card.dataset.module);
  for (const card of cards) {
    const moduleId = card.dataset.module;
    const { unlocked, completed } = moduleJourneyState(moduleId, availableModules, value?.badges ?? []);
    const state = card.querySelector('.region-state');
    const indicator = state.querySelector('i');
    const link = card.querySelector('.region-card__link');
    const regionLock = card.querySelector('.region-lock');
    const status = completed ? 'TERMINÉE' : unlocked ? 'OUVERTE' : 'VERROUILLÉE';

    card.classList.toggle('map-node--ready', unlocked && !completed);
    card.classList.toggle('map-node--locked', !unlocked);
    card.classList.toggle('map-node--completed', completed);
    state.replaceChildren(indicator, document.createTextNode(` ${status}`));
    if (link) {
      link.hidden = !unlocked;
      link.setAttribute('aria-disabled', String(!unlocked));
    }
    if (regionLock) regionLock.textContent = unlocked ? '↗' : '⌑';
  }
}

try {
  renderProgress(loadProgress());
} catch (error) {
  renderProgress(null);
  status.textContent = `La progression locale n'a pas pu être chargée : ${error.message}`;
}

form.addEventListener('submit', event => {
  event.preventDefault();
  try {
    const alias = aliasInput.value.trim();
    const alreadySaved = progress !== null;
    const updated = progress ? { ...progress, alias } : createProgress(alias);
    renderProgress(saveProgress(updated));
    status.textContent = alreadySaved
      ? 'Alias mis à jour. Ton aventure et ses récompenses sont conservés.'
      : 'Ton camp est prêt : progression enregistrée sur cet appareil.';
  } catch (error) {
    status.textContent = `La progression n'a pas pu être enregistrée : ${error.message}`;
  }
});

exportButton.addEventListener('click', () => {
  if (!progress) return;
  try {
    const file = new Blob([exportProgress(progress)], { type: 'application/json' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = `progression-${progress.alias.replace(/[^a-z0-9_-]/gi, '_')}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status.textContent = 'Fichier de progression exporté.';
  } catch (error) {
    status.textContent = `L'export a échoué : ${error.message}`;
  }
});

importInput.addEventListener('change', async () => {
  const file = importInput.files?.[0];
  if (!file) return;
  try {
    renderProgress(importProgress(await file.text()));
    status.textContent = 'Progression importée et enregistrée sur cet appareil.';
  } catch (error) {
    status.textContent = `L'import a échoué : ${error.message}`;
  } finally {
    importInput.value = '';
  }
});
