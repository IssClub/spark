// צ'אט משפחתי + שיחות פרטיות בין שני בני משפחה. הכתיבה באנגלית, עם תיקון עדין (LanguageTool).
// עברית חסומה לילד, ונפתחת להודעה אחת בלחיצה ארוכה על האווטאר (עם טבעת התקדמות ואישור).
import { el, icons, toast, friendlyError } from '../ui.js';
import { avatarNode } from '../avatars.js';
import { session, getActiveProfile, isAdmin } from '../auth.js';
import { listMessages, sendMessage, deleteMessage, listIncoming } from '../data.js';
import { getSeen, markSeen } from '../chat-seen.js';
import { checkOutgoing, mergeMessages, unreadByKey, suggestionFor, errorSpans, markSegments, hasHebrew, HOLD_MS, MAX_LEN } from '../chat-logic.js';
import { checkEnglish } from '../languagetool.js';

const POLL_MS = 5000;
const NOTE_EN = 'בצ\'אט הזה כותבים באנגלית. תנסה גם אם קשה!';

export function chatScreen({ go }, params = {}) {
  const me = getActiveProfile();
  const isParent = me.kind === 'parent';
  const canDelete = isParent && isAdmin();
  const others = session.profiles.filter((p) => p.id !== me.id);
  let withId = others.some((p) => p.id === params?.withId) ? params.withId : null; // null = כל המשפחה
  let messages = [];
  let hebrewUnlocked = false;
  let busy = false;
  let loadToken = 0;

  const list = el('div', { class: 'chat-list', 'aria-live': 'polite' });
  const note = el('div', { class: 'small muted chat-note' }, isParent ? 'הורה: אפשר לכתוב גם בעברית.' : NOTE_EN);
  const tabs = el('div', { class: 'chat-tabs' });
  const suggest = el('div', { class: 'chat-suggest', hidden: true });
  const input = el('textarea', { class: 'input chat-input ltr', dir: 'auto', rows: 1, maxlength: MAX_LEN, placeholder: 'Write in English…', 'aria-label': 'הודעה' });
  const send = el('button', { class: 'btn btn-primary chat-send', type: 'button', onclick: () => submit() }, 'שלח');

  // ---- לחיצה ארוכה על האווטאר: פותחת עברית להודעה אחת ----
  let holdTimer = null;
  const ring = el('div', { class: 'chat-ring' });
  const avatar = el('div', { class: 'chat-me', 'aria-hidden': 'true' }, ring, avatarNode(me, 40));
  const stopHold = () => { clearTimeout(holdTimer); ring.classList.remove('go'); };
  const startHold = () => {
    stopHold();
    if (isParent || hebrewUnlocked) return;
    void ring.offsetWidth; ring.classList.add('go'); // מפעיל מחדש את האנימציה
    holdTimer = setTimeout(() => { ring.classList.remove('go'); askHebrew(); }, HOLD_MS);
  };
  for (const ev of ['pointerdown', 'touchstart', 'mousedown']) avatar.addEventListener(ev, startHold, { passive: true });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel', 'touchend', 'touchcancel', 'mouseup', 'mouseleave']) avatar.addEventListener(ev, stopHold);
  avatar.addEventListener('contextmenu', (e) => e.preventDefault());

  function dialog(text, yesLabel, onYes) {
    const box = el('div', { class: 'chat-modal', role: 'dialog' },
      el('div', { class: 'card chat-modal-card' },
        el('p', { style: { margin: 0 } }, text),
        el('div', { style: { display: 'flex', gap: '10px', justifyContent: 'center' } },
          el('button', { class: 'btn btn-primary', type: 'button', onclick: () => { box.remove(); onYes(); } }, yesLabel),
          el('button', { class: 'btn btn-ghost', type: 'button', onclick: () => box.remove() }, 'ביטול'))));
    node.append(box);
  }
  function askHebrew() {
    dialog('בטוח שאתה צריך עברית? בצ\'אט הזה אנחנו מתאמנים באנגלית. העברית תיפתח להודעה אחת בלבד.', 'כן, עברית', () => {
      hebrewUnlocked = true; note.textContent = 'עברית פתוחה להודעה אחת.'; input.focus();
    });
  }
  const relock = () => { hebrewUnlocked = false; note.textContent = isParent ? 'הורה: אפשר לכתוב גם בעברית.' : NOTE_EN; };

  // ---- בורר שיחה ----
  let unread = {};
  const keyOf = (id) => id || 'family';
  function paintTabs() {
    const tab = (id, label, p) => el('button', { class: `chat-tab ${withId === id ? 'on' : ''}`, type: 'button', onclick: () => open(id) },
      p && avatarNode(p, 22), label, unread[keyOf(id)] > 0 && withId !== id && el('span', { class: 'chat-badge' }, unread[keyOf(id)] > 9 ? '9+' : unread[keyOf(id)]));
    tabs.replaceChildren(tab(null, 'כל המשפחה'), ...others.map((p) => tab(p.id, p.display_name, p)));
  }
  async function refreshUnread() {
    try { unread = unreadByKey(await listIncoming(me.id), me.id, getSeen(me.id)); paintTabs(); } catch { /* בסבב הבא */ }
  }
  function open(id) {
    markSeen(me.id, keyOf(id)); delete unread[keyOf(id)];
    withId = id; messages = []; hideSuggest(); paintTabs(); paint(true); refresh();
  }

  // ---- הודעות ----
  function bubble(m) {
    const mine = m.from_profile_id === me.id;
    const who = session.profiles.find((p) => p.id === m.from_profile_id);
    const time = new Date(m.created_at).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
    return el('div', { class: `chat-row ${mine ? 'mine' : ''}` },
      !mine && avatarNode(who || { display_name: '?', avatar: null, id: m.from_profile_id }, 32),
      el('div', { class: `chat-bubble ${mine ? 'me' : 'pc'}` },
        !mine && !withId && el('div', { class: 'chat-who' }, who?.display_name || '?'),
        el('div', { class: 'chat-body', dir: 'auto' }, m.correction?.spans ? marked(m.body, m.correction.spans) : m.body),
        m.correction?.suggested && el('div', { class: 'chat-fix', dir: 'ltr' }, `💡 ${m.correction.suggested}`),
        el('div', { class: 'chat-time' }, time,
          canDelete && el('button', { class: 'link-btn chat-del', type: 'button', 'aria-label': 'מחיקה', onclick: () => dialog('למחוק את ההודעה?', 'מחק', () => remove(m)) }, ' מחק'))));
  }
  function paint(stick) {
    list.replaceChildren(...(messages.length ? messages.map(bubble)
      : [el('p', { class: 'muted', style: { textAlign: 'center' } }, 'עוד אין הודעות. תהיה הראשון לכתוב!')]));
    if (stick) list.scrollTop = list.scrollHeight;
  }
  async function refresh() {
    const token = ++loadToken;
    try {
      const fresh = await listMessages(me.id, withId);
      if (token !== loadToken) return; // עברנו שיחה בינתיים
      const nearEnd = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
      const changed = fresh.length !== messages.length || fresh.at(-1)?.id !== messages.at(-1)?.id || !list.childElementCount;
      messages = fresh;
      markSeen(me.id, keyOf(withId)); // השיחה פתוחה: מה שהגיע נחשב נקרא
      if (changed) paint(nearEnd || !list.childElementCount);
    } catch { /* כשל רשת זמני: מנסים שוב בסבב הבא */ }
  }
  async function remove(m) {
    try { await deleteMessage(m.id); messages = messages.filter((x) => x.id !== m.id); paint(false); }
    catch (e) { toast(friendlyError(e), { error: true }); }
  }

  // ---- שליחה, עם תיקון עדין ----
  const marked = (text, spans) => markSegments(text, spans).map((g) => (g.bad ? el('span', { class: 'chat-err' }, g.text) : g.text));
  const hideSuggest = () => { suggest.hidden = true; suggest.replaceChildren(); };
  async function deliver(body, correction) {
    busy = true; send.disabled = true;
    try {
      await sendMessage(me.id, withId, body, correction);
      input.value = ''; hideSuggest(); if (hebrewUnlocked) relock();
      messages = mergeMessages(messages, await listMessages(me.id, withId));
      paint(true);
    } catch (e) { toast(friendlyError(e), { error: true }); }
    busy = false; send.disabled = false;
  }
  async function submit() {
    if (busy) return;
    const check = checkOutgoing(input.value, { isParent, hebrewUnlocked });
    if (!check.ok) {
      if (check.reason === 'hebrew') toast('בצ\'אט הזה כותבים באנגלית. נסה לנסח במילים פשוטות!');
      return;
    }
    if (hasHebrew(check.body)) return deliver(check.body, null); // עברית: אין מה לבדוק
    busy = true; send.disabled = true; send.textContent = '…';
    const matches = await checkEnglish(check.body);
    const fixed = suggestionFor(check.body, matches);
    const spans = errorSpans(check.body, matches);
    busy = false; send.disabled = false; send.textContent = 'שלח';
    if (!fixed) return deliver(check.body, null);
    suggest.hidden = false;
    suggest.replaceChildren(
      el('div', { class: 'small muted' }, 'כתבת (הטעות מסומנת):'),
      el('div', { class: 'chat-suggest-orig', dir: 'ltr' }, marked(check.body, spans)),
      el('div', { class: 'small muted' }, 'אולי כדאי לכתוב ככה:'),
      el('div', { class: 'chat-suggest-text', dir: 'ltr' }, fixed),
      el('div', { class: 'chat-suggest-btns' },
        el('button', { class: 'btn btn-primary', type: 'button', onclick: () => deliver(fixed, null) }, 'שלח את התיקון'),
        el('button', { class: 'btn btn-ghost', type: 'button', onclick: () => deliver(check.body, { suggested: fixed, spans }) }, 'שלח כמו שכתבתי'),
        el('button', { class: 'link-btn', type: 'button', onclick: () => { hideSuggest(); input.focus(); } }, 'לערוך')));
  }

  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } });
  input.addEventListener('input', hideSuggest);

  const node = el('div', { class: 'screen chat-screen' },
    el('div', { class: 'chat-head' },
      el('button', { class: 'icon-btn', 'aria-label': 'חזרה', onclick: () => go('home'), html: icons.back() }),
      el('h1', { class: 'h2', style: { margin: 0, flex: 1 } }, 'צ\'אט'),
      avatar),
    tabs, note, list, suggest,
    el('div', { class: 'chat-compose' }, input, send));

  markSeen(me.id, keyOf(withId)); paintTabs(); refresh(); refreshUnread();
  const timer = setInterval(() => { if (!node.isConnected) return clearInterval(timer); refresh(); refreshUnread(); }, POLL_MS);
  return node;
}
