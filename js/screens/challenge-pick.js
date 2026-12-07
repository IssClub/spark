// בחירת מי לאתגר: כל הפרופילים האחרים במשפחה.
import { el, icons } from '../ui.js';
import { avatarNode } from '../avatars.js';
import { session, getActiveProfile, overallLevel } from '../auth.js';

export function challengePickScreen({ go }) {
  const me = getActiveProfile();
  const others = session.profiles.filter((p) => p.id !== me.id);
  return el('div', { class: 'screen' },
    el('button', { class: 'icon-btn', 'aria-label': 'חזרה', onclick: () => go('home'), html: icons.back() }),
    el('h1', { class: 'h1' }, 'את מי לאתגר?'),
    el('p', { class: 'muted' }, 'תשחק 10 מילים, והוא יקבל אותן ברמה שלו וינסה לנצח.'),
    others.length
      ? el('div', { class: 'profile-grid' }, others.map((p) => el('button', { class: 'profile-card', type: 'button', onclick: () => go('challenge', { mode: 'send', toId: p.id }) },
          avatarNode(p, 76), el('div', { class: 'name' }, p.display_name), el('div', { class: 'small muted' }, p.kind === 'parent' ? 'הורה' : `רמה ${overallLevel(p.id)}`))))
      : el('p', { class: 'muted' }, 'אין עדיין פרופילים נוספים במשפחה.'));
}
