// צ'אט משפחתי: הודעות באנגלית בין בני המשפחה. עברית חסומה (נפתחת רק בלחיצה ארוכה על האווטאר, להודעה אחת).
import { el, icons, toast, friendlyError } from '../ui.js';
import { avatarNode } from '../avatars.js';
import { session, getActiveProfile, isAdmin } from '../auth.js';
import { listFamilyMessages, sendFamilyMessage, deleteMessage } from '../data.js';
import { checkOutgoing, mergeMessages, HOLD_MS, MAX_LEN } from '../chat-logic.js';

const POLL_MS = 5000;

export function chatScreen({ go }) {
  const me = getActiveProfile();
  const isParent = me.kind === 'parent';
  const canDelete = isParent && isAdmin();
  let messages = [];
  let hebrewUnlocked = false;
  let busy = false;

  const list = el('div', { class: 'chat-list', 'aria-live': 'polite' });
  const note = el('div', { class: 'small muted chat-note' }, 'בצ\'אט הזה כותבים באנגלית. תנסה גם אם קשה!');
  const input = el('textarea', { class: 'input chat-input ltr', dir: 'auto', rows: 1, maxlength: MAX_LEN, placeholder: 'Write in English…', 'aria-label': 'הודעה' });
  const send = el('button', { class: 'btn btn-primary chat-send', type: 'button', onclick: submit }, 'שלח');

  // לחיצה ארוכה על האווטאר שלי: פותחת עברית להודעה אחת (אחרי אישור)
  let holdTimer = null;
  const avatar = el('div', { class: 'chat-me', 'aria-hidden': 'true' }, avatarNode(me, 40));
  const startHold = () => { holdTimer = setTimeout(askHebrew, HOLD_MS); };
  const stopHold = () => clearTimeout(holdTimer);
  for (const ev of ['pointerdown']) avatar.addEventListener(ev, startHold);
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) avatar.addEventListener(ev, stopHold);
  avatar.addEventListener('contextmenu', (e) => e.preventDefault());

  function askHebrew() {
    if (isParent || hebrewUnlocked) return;
    if (confirm('בטוח שאתה צריך עברית? בצ\'אט הזה אנחנו מתאמנים באנגלית.\nהעברית תיפתח להודעה אחת בלבד.')) {
      hebrewUnlocked = true;
      note.textContent = 'עברית פתוחה להודעה אחת.';
    }
  }

  function bubble(m) {
    const mine = m.from_profile_id === me.id;
    const who = session.profiles.find((p) => p.id === m.from_profile_id);
    const time = new Date(m.created_at).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
    return el('div', { class: `chat-row ${mine ? 'mine' : ''}` },
      !mine && avatarNode(who || { display_name: '?', avatar: null, id: m.from_profile_id }, 32),
      el('div', { class: `chat-bubble ${mine ? 'me' : 'pc'}` },
        !mine && el('div', { class: 'chat-who' }, who?.display_name || '?'),
        el('div', { class: 'chat-body', dir: 'auto' }, m.body),
        el('div', { class: 'chat-time' }, time,
          canDelete && el('button', { class: 'link-btn chat-del', type: 'button', 'aria-label': 'מחיקה', onclick: () => remove(m) }, ' מחק'))));
  }

  function paint(stick) {
    list.replaceChildren(...(messages.length ? messages.map(bubble)
      : [el('p', { class: 'muted', style: { textAlign: 'center' } }, 'עוד אין הודעות. תהיה הראשון לכתוב!')]));
    if (stick) list.scrollTop = list.scrollHeight;
  }

  async function refresh() {
    try {
      const fresh = await listFamilyMessages();
      const nearEnd = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
      const changed = fresh.length !== messages.length || fresh.at(-1)?.id !== messages.at(-1)?.id;
      messages = fresh;
      if (changed) paint(nearEnd || !list.childElementCount);
    } catch { /* כשל רשת זמני: מנסים שוב בסבב הבא */ }
  }

  async function submit() {
    if (busy) return;
    const check = checkOutgoing(input.value, { isParent, hebrewUnlocked });
    if (!check.ok) {
      if (check.reason === 'hebrew') toast('בצ\'אט הזה כותבים באנגלית. נסה לנסח במילים פשוטות!');
      return;
    }
    busy = true; send.disabled = true;
    try {
      await sendFamilyMessage(me.id, check.body);
      input.value = '';
      if (hebrewUnlocked) { hebrewUnlocked = false; note.textContent = 'בצ\'אט הזה כותבים באנגלית. תנסה גם אם קשה!'; }
      messages = mergeMessages(messages, await listFamilyMessages());
      paint(true);
    } catch (e) { toast(friendlyError(e), { error: true }); }
    busy = false; send.disabled = false;
  }

  async function remove(m) {
    if (!confirm('למחוק את ההודעה?')) return;
    try { await deleteMessage(m.id); messages = messages.filter((x) => x.id !== m.id); paint(false); }
    catch (e) { toast(friendlyError(e), { error: true }); }
  }

  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } });

  const node = el('div', { class: 'screen chat-screen' },
    el('div', { class: 'chat-head' },
      el('button', { class: 'icon-btn', 'aria-label': 'חזרה', onclick: () => go('home'), html: icons.back() }),
      el('h1', { class: 'h2', style: { margin: 0, flex: 1 } }, 'צ\'אט משפחתי'),
      avatar),
    note, list,
    el('div', { class: 'chat-compose' }, input, send));

  refresh();
  const timer = setInterval(() => { if (!node.isConnected) return clearInterval(timer); refresh(); }, POLL_MS);
  return node;
}
