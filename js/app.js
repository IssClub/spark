// app.js — נקודת הכניסה: מחליט איזה מסך להציג.
import { el, render, loadingScreen, friendlyError, toast } from './ui.js';
import { supabase } from './supabase.js';
import { session, restoreSession, loadFamily, loadProfiles, getActiveProfile, setActiveProfile, isChild } from './auth.js';
import { flushOutbox } from './data.js';
import { loginScreen } from './screens/login.js';
import { forgotScreen, resetScreen } from './screens/reset.js';
import { parseAuthHash } from './signup-logic.js';
import { startRecovery } from './auth.js';
import { onboardingScreen } from './screens/onboarding.js';
import { wantsChildIntro, childKey, parentKey } from './onboarding-logic.js';
import { adminScreen } from './screens/admin.js';
import { signupScreen } from './screens/signup.js';
import { createFamilyScreen } from './screens/create-family.js';
import { profilesScreen } from './screens/profiles.js';
import { pinScreen } from './screens/pin.js';
import { addProfileScreen } from './screens/add-profile.js';
import { homeScreen } from './screens/home.js';
import { placementScreen } from './screens/placement.js';
import { sessionScreen } from './screens/session.js';
import { voiceScreen } from './screens/voice.js';
import { parentGateScreen } from './screens/parent-gate.js';
import { parentScreen } from './screens/parent.js';
import { taskNewScreen } from './screens/task-new.js';
import { challengeScreen } from './screens/challenge.js';
import { leaveLandscape } from './orientation.js';
import { applyAudioSession } from './audio-session.js';
import { guestStartScreen } from './screens/guest-start.js';
import { challengeStatsScreen } from './screens/challenge-stats.js';
import { challengePickScreen } from './screens/challenge-pick.js';
import { gamesScreen } from './screens/games.js';
import { dialogueScreen } from './screens/dialogue.js';
import { chatScreen } from './screens/chat.js';
import { menuScreen } from './screens/menu.js';
import { avatarPickScreen } from './screens/avatar-pick.js';
import { videosScreen } from './screens/videos.js';
import { videoApproveScreen } from './screens/video-approve.js';
import { fxDemoScreen } from './screens/fx-demo.js';
import { joinScreen, disconnectedScreen } from './screens/join.js';
import { parseInviteToken } from './invite-logic.js';

const screens = {
  login: loginScreen,
  signup: signupScreen,
  admin: adminScreen,
  onboarding: onboardingScreen,
  forgot: forgotScreen,
  resetPassword: resetScreen,
  createFamily: createFamilyScreen,
  profiles: profilesScreen,
  pin: pinScreen,
  addProfile: addProfileScreen,
  home: homeScreen,
  placement: placementScreen,
  session: sessionScreen,
  voice: voiceScreen,
  parentGate: parentGateScreen,
  parent: parentScreen,
  taskNew: taskNewScreen,
  challenge: challengeScreen,
  challengePick: challengePickScreen,
  challengeStats: challengeStatsScreen,
  guestStart: guestStartScreen,
  dialogue: dialogueScreen,
  games: gamesScreen,
  chat: chatScreen,
  videos: videosScreen,
  menu: menuScreen,
  avatarPick: avatarPickScreen,
  videoApprove: videoApproveScreen,
  fxDemo: fxDemoScreen,
};

/** ניווט: go('start') בודק את המצב ובוחר מסך; כל שם אחר מציג מסך ישירות. */
applyAudioSession();
addEventListener('pointerdown', applyAudioSession, { once: true }); // לחיצה ראשונה: בחלק מהמכשירים ההגדרה נקלטת רק אחריה

function go(name, params) {
  leaveLandscape(); // יציאה ממסך מלא/נעילה אם נשארו מהמשחק
  if (name === 'start') return start();
  // אין פרופיל פעיל (למשל נמחק עכשיו): חוזרים לבחירת פרופיל במקום לקרוס
  if (name === 'home' && !getActiveProfile()) return go('profiles');
  // הדרכה לילד חדש: פעם אחת, לפני המסך הראשון שלו
  if (name === 'home' && !session.guest) {
    const p = getActiveProfile();
    if (p && wantsChildIntro(p, safeGet(childKey(p.id)))) return render(onboardingScreen({ go }, { flow: 'child', next: 'home' }));
  }
  const screen = screens[name];
  render(screen({ go }, params));
}

/** תוצאות תרגול שנשמרו במכשיר ולא הגיעו לשרת (תקלה או אין חיבור): שולחים ברקע, ומרעננים את הנתונים. */
async function sendPending() {
  try {
    const n = await flushOutbox();
    if (n) { await loadProfiles(); toast('התקדמות שנשמרה במכשיר נשלחה'); }
  } catch { /* ננסה שוב בפעם הבאה */ }
}
addEventListener('online', sendPending);

const safeGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };

async function start() {
  render(loadingScreen());
  try {
    // חזרה מקישור איפוס סיסמה במייל: מתחברים עם האסימונים ומציגים מסך סיסמה חדשה
    const link = parseAuthHash(location.hash);
    if (link.type || link.error) history.replaceState(null, '', location.pathname + location.search);
    if (link.type === 'recovery' && link.access_token) {
      await startRecovery(link);
      return go('resetPassword');
    }
    if (link.error) return render(forgotScreen({ go }, { notice: 'הקישור פג תוקף או כבר נוצל. בקש קישור חדש.' }));
    await restoreSession();
    // קישור הזמנה לילד: ?join=<קוד>
    const joinToken = parseInviteToken(new URLSearchParams(location.search).get('join'));
    if (joinToken) return render(joinScreen({ go }, { token: joinToken, hadSession: !!session.user }));
    if (!session.user) return go('login');
    await loadFamily();
    // חשבון אנונימי בלי משפחה = ילד שההורה ניתק: לא מציגים לו הרשמת הורה
    if (!session.member && session.user.is_anonymous) return render(disconnectedScreen({ go }));
    if (!session.member) return safeGet(parentKey(session.user.id)) ? go('createFamily') : render(onboardingScreen({ go }, { flow: 'parent', next: 'createFamily' }));
    await loadProfiles();
    sendPending();
    // ילד: נכנס ישר לפרופיל המקושר אליו (בלי בחירת פרופיל וקוד)
    if (isChild()) {
      const mine = session.profiles.find((p) => p.linked_user_id === session.user.id);
      if (!mine) return render(disconnectedScreen({ go }));
      setActiveProfile(mine.id);
      return go('home');
    }
    go(getActiveProfile() ? 'home' : 'profiles');
  } catch (e) {
    render(el('div', { class: 'screen center', style: { gap: '16px' } },
      el('h2', { class: 'h2' }, 'לא הצלחנו להתחבר'),
      el('p', { class: 'muted' }, friendlyError(e)),
      el('button', { class: 'btn btn-primary', onclick: start }, 'נסה שוב'),
    ));
  }
}

// אם ההתחברות פגה (למשל נמחקה מרחוק) חוזרים למסך הכניסה
supabase.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_OUT' && session.user) {
    session.user = null;
    go('login');
  }
});

// #fx-demo: מסך בדיקה של שכבת החוויה, בלי התחברות
if (location.hash === '#fx-demo') go('fxDemo');
else start();
