// מסך בית — זמני. בשלב 3 מוחלף במסך הבית המלא (התרגול של היום).
import { el } from '../ui.js';
import { avatarNode } from '../avatars.js';
import { getActiveProfile, clearActiveProfile } from '../auth.js';

export function homeScreen({ go }) {
  const profile = getActiveProfile();
  return el('div', { class: 'screen center', style: { gap: '20px' } },
    avatarNode(profile, 84),
    el('h1', { class: 'h1' }, `היי ${profile.display_name}!`),
    el('p', { class: 'muted' }, 'הכניסה עובדת. מסך הבית המלא ייבנה בשלב הבא.'),
    el('button', { class: 'btn btn-ghost', onclick: () => { clearActiveProfile(); go('profiles'); } }, 'החלפת פרופיל'),
  );
}
