// מסך בית: מי אני, XP, רצף, והתרגול של היום.
// הכרטיסים של אתגר ומטרה משפחתית מוסתרים עד שלב 3 של הפרויקט (SPEC §13).
import { el, icons } from '../ui.js';
import { avatarNode } from '../avatars.js';
import { session, getActiveProfile, clearActiveProfile, overallLevel } from '../auth.js';
import { XP_PER_RANK } from '../constants.js';

// מתהפך ל-true כשהמסך המתאים נבנה (מבחן מיקום: שלב 6, סשן: שלב 5)
const READY = { placement: true, session: true };

export function homeScreen({ go }) {
  const profile = getActiveProfile();
  const level = overallLevel(profile.id);
  const vocab = session.skills[profile.id]?.vocabulary;

  const rank = Math.floor(profile.xp / XP_PER_RANK) + 1;
  const xpInRank = profile.xp % XP_PER_RANK;

  const subtitle = profile.placement_done
    ? `רמה ${level} · אוצר מילים ${(vocab ?? 1).toFixed(1)}`
    : `רמה ${level} · עוד בלי מבחן מיקום`;

  const header = el('div', { class: 'top-row' },
    avatarNode(profile, 52),
    el('div', { style: { flex: 1 } },
      el('div', { class: 'h2', style: { fontSize: '22px' } }, `היי ${profile.display_name}!`),
      el('div', { class: 'small muted' }, subtitle),
    ),
    el('span', { class: 'pill flame', 'aria-label': 'ימים ברצף', html: icons.flame() + `<span>${profile.current_streak}</span>` }),
  );

  const xpCard = el('div', { class: 'card', style: { borderRadius: '28px', display: 'flex', flexDirection: 'column', gap: '8px', padding: '14px 16px' } },
    el('div', { class: 'small muted', style: { display: 'flex', justifyContent: 'space-between' } },
      el('span', {}, `דרגה ${rank}`),
      el('span', { class: 'ltr' }, `${xpInRank} / ${XP_PER_RANK} XP`),
    ),
    el('div', { class: 'bar' }, el('i', { style: { width: Math.round((xpInRank / XP_PER_RANK) * 100) + '%' } })),
  );

  const step = (n, text) => el('div', { class: 'step' }, el('span', { class: 'step-num' }, n), text);
  const needsPlacement = !profile.placement_done && READY.placement;
  const ready = needsPlacement ? READY.placement : READY.session;

  const practice = el('div', { class: 'card purple big practice' },
    el('div', { class: 'head' },
      el('span', { class: 'h3', style: { fontSize: '20px' } }, needsPlacement ? 'נתחיל במבחן קצר' : 'התרגול של היום'),
      el('span', { class: 'small', style: { color: '#F3EEFF' } }, needsPlacement ? 'כ-4 דקות' : 'כ-10 דקות'),
    ),
    needsPlacement
      ? el('p', { style: { fontSize: '15px', lineHeight: 1.5 } }, 'כמה שאלות כמו משחק, כדי ש-Spark יכיר אותך ויתאים לך את התרגול.')
      : el('div', { class: 'steps' },
          step(1, 'חזרה על מילים מהימים האחרונים'),
          step(2, 'מילים חדשות'),
          step(3, 'משחק'),
        ),
    el('button', {
      class: 'btn btn-yellow lg', style: { marginTop: '4px' }, disabled: !ready,
      onclick: () => go(needsPlacement ? 'placement' : 'session'),
    }, 'בוא נתחיל'),
    !ready && el('div', { class: 'soon' }, 'בקרוב'),
  );

  const node = el('div', { class: 'screen', style: { paddingTop: 'calc(env(safe-area-inset-top) + 48px)' } },
    header,
    xpCard,
    practice,
    needsPlacement && el('button', { class: 'link-btn', style: { alignSelf: 'center' }, onclick: () => go('session') }, 'לדלג למבחן ולהתחיל לתרגל'),
    el('div', { style: { marginTop: 'auto', textAlign: 'center' } },
      el('button', { class: 'link-btn', onclick: () => { clearActiveProfile(); go('profiles'); } }, 'החלפת פרופיל'),
      el('button', { class: 'link-btn', onclick: () => go('voice') }, 'בחירת קול'),
      el('button', { class: 'link-btn', onclick: () => go('parentGate') }, 'מסך הורה'),
    ),
  );
  if (level === 1) node.dataset.beginner = '1';
  return node;
}
