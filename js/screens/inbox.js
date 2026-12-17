// משימות, אתגרים ומטרה משפחתית: הפרטים שנפתחים מהשורה התחתונה של מסך הבית.
import { el, icons } from '../ui.js';
import { getActiveProfile } from '../auth.js';
import { fillTasks, fillChallenges, fillGoal } from './home.js';

export function inboxScreen({ go }) {
  const profile = getActiveProfile();
  const tasks = el('div'); const challenges = el('div'); const goal = el('div');
  fillTasks(tasks, profile, go); fillChallenges(challenges, profile, go); fillGoal(goal, profile);
  return el('div', { class: 'screen', style: { gap: '12px' } },
    el('div', { class: 'top-row' },
      el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'חזרה', onclick: () => go('home'), html: icons.back() }),
      el('h1', { class: 'h2', style: { flex: 1 } }, 'משימות ואתגרים')),
    tasks, challenges, goal,
    el('p', { class: 'muted small', style: { textAlign: 'center' } }, 'אם אין כאן כלום, אין כרגע משימות או אתגרים.'));
}
