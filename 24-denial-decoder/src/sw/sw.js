/**
 * Denial Decoder — service worker entry.
 * Static top-level listeners only (rule 3). No globals (rule 1). No timers (rule 2).
 *
 * CONSUMER-ONLY BY LEGAL DESIGN. A patient handling their own records is not a
 * HIPAA covered entity — that is what makes this lawful. Anthropic's ZDR does not
 * cover CORS browser apps, so this can never be HIPAA-compliant and must never
 * grow provider/biller features. See docs/PRD.md §4.
 */
import { onAction, onInstalled, handlers } from './capture.js';
import { onAlarm } from './deadlines.js';

chrome.runtime.onInstalled.addListener(onInstalled);
chrome.action.onClicked.addListener(onAction);
chrome.alarms.onAlarm.addListener(onAlarm);
chrome.runtime.onMessage.addListener(handlers);
