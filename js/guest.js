// guest.js — מצב אורח: מנסים את האפליקציה בלי חשבון. הכול בזיכרון בלבד ונעלם ברענון, ושום דבר לא נשלח לשרת.
import { session, setActiveProfile, clearActiveProfile } from './auth.js';
import { AVATAR_KEYS } from './avatars.js';

export const guestStore = { progress: new Map(), skills: {}, recent: [] };
export const isGuest = () => !!session.guest;

export function startGuest(age) {
  guestStore.progress = new Map(); guestStore.skills = {}; guestStore.recent = [];
  session.guest = true;
  session.user = { id: 'guest' };
  session.member = { family_id: 'guest', role: 'guest' };
  session.familyName = 'אורח';
  session.profiles = [{
    id: 'guest', display_name: 'אורח', birth_year: new Date().getFullYear() - age, avatar: AVATAR_KEYS[0], kind: 'learner',
    xp: 0, current_streak: 0, best_streak: 0, streak_freezes: 0, last_active_date: null, placement_done: false,
  }];
  session.skills = {};
  setActiveProfile('guest');
}

export function exitGuest() {
  session.guest = false; session.user = null; session.member = null; session.familyName = ''; session.profiles = []; session.skills = {};
  guestStore.progress = new Map(); guestStore.skills = {}; guestStore.recent = [];
  clearActiveProfile();
}

/** מקביל ל-saveSession של השרת, אבל בזיכרון. */
export function guestSaveSession(payload) {
  for (const r of payload.itemRows) guestStore.progress.set(r.item_id, { ...r, profile_id: 'guest' });
  for (const s of payload.skills) { guestStore.skills[s.skill] = { level: s.level, confidence: s.confidence }; (session.skills.guest ||= {})[s.skill] = s.level; }
  guestStore.recent.unshift(...payload.results.map((r) => r.activity_type).reverse());
  const local = session.profiles.find((p) => p.id === 'guest');
  if (local) Object.assign(local, payload.profile);
}

export function guestSavePlacement(levels) {
  for (const [skill, level] of Object.entries(levels)) guestStore.skills[skill] = { level: Math.round(level * 100) / 100, confidence: 0.5 };
  session.skills.guest = { ...levels };
  const local = session.profiles.find((p) => p.id === 'guest');
  if (local) local.placement_done = true;
}
