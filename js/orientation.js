// orientation.js — נעילת מסך לרוחב. עובדת רק במכשירים שתומכים בכך (בעיקר Chrome באנדרואיד). באייפון אי אפשר, ושם המשתמש מסובב בעצמו.

/** האם אפשר לבקש מסך מלא ונעילה לרוחב (וללא אייפון). */
export function canLockLandscape() {
  const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
  return !iOS && !!document.documentElement.requestFullscreen && !!window.screen?.orientation?.lock;
}

/** מסך מלא + נעילה לרוחב. חייב להיקרא מתוך לחיצה. מחזיר true אם הצליח. */
export async function enterLandscape() {
  try {
    await document.documentElement.requestFullscreen();
    await screen.orientation.lock('landscape');
    return true;
  } catch (e) {
    await leaveLandscape();
    return false;
  }
}

/** חוזר למצב רגיל (בטוח לקריאה גם אם לא ננעל). */
export async function leaveLandscape() {
  try { screen.orientation?.unlock?.(); } catch (e) { /* לא נעול */ }
  try { if (document.fullscreenElement) await document.exitFullscreen(); } catch (e) { /* כבר יצא */ }
}
