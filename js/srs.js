// srs.js — מחבר את מנוע ההתאמה לספריית ts-fsrs האמיתית (נטענת מ-CDN, גרסה נעולה).
import * as lib from 'https://esm.sh/ts-fsrs@6.0.1';
import { createSrs } from './engine.js';

export const srs = createSrs(lib);
export const Rating = lib.Rating;
