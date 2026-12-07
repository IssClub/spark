// בחירת פרופיל: "מי מתאמן היום?"
import { el, icons } from '../ui.js';
import { avatarNode } from '../avatars.js';
import { session, isAdmin, overallLevel, signOut } from '../auth.js';

export function profilesScreen({ go }) {
  const cards = session.profiles.map((p) =>
    el('button', { class: 'profile-card', onclick: () => go('pin', { profile: p }) },
      avatarNode(p, 76),
      el('div', { class: 'name' }, p.display_name),
      el('div', { class: 'small muted' }, p.kind === 'parent' ? 'הורה' : `רמה ${overallLevel(p.id)}`),
    ));

  if (isAdmin()) {
    cards.push(el('button', { class: 'profile-card add', onclick: () => go('addProfile') },
      el('span', { html: icons.plus(40) }), 'הוספת לומד'));
  }

  const logout = async () => {
    if (!window.confirm('לצאת מחשבון ההורה במכשיר הזה?')) return;
    await signOut();
    go('start');
  };

  return el('div', { class: 'screen', style: { gap: '28px' } },
    el('div', { class: 'brand' }, el('span', { html: icons.spark(30) }), 'Spark'),
    el('h1', { class: 'h1' }, 'מי מתאמן היום?'),
    el('div', { class: 'profile-grid' }, cards),
    el('div', { style: { marginTop: 'auto', textAlign: 'center' } },
      el('div', { class: 'small muted' }, session.familyName),
      el('button', { class: 'link-btn', onclick: () => go('parentGate') }, 'מסך הורה'),
      el('button', { class: 'link-btn', onclick: logout }, 'יציאה מהחשבון'),
    ),
  );
}
