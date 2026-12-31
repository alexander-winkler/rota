export const MAX_ENTRIES = 24;
export const MIN_ENTRIES_TO_SPIN = 2;
export const LABEL_MAX_LENGTH = 40;
export const TITLE_MAX_LENGTH = LABEL_MAX_LENGTH;
export const DEFAULT_TITLE = 'Glücksrad';
export const WHEEL_LABEL_MAX_LENGTH = 16;
export const WHEEL_LABEL_MIN_ARC_DEG = 14;

export const WEIGHT_MIN = 1;
export const WEIGHT_MAX = 100;
export const WEIGHT_DEFAULT = 1;

export const HISTORY_MAX = 20;
export const REMOVE_DRAWN_DEFAULT = false;

export const SPIN_DURATION_MS = 4500;
export const SPIN_FULL_TURNS = 5;
export const SPIN_TARGET_MIN_FRACTION = 0.1;
export const SPIN_TARGET_MAX_FRACTION = 0.9;

export const STORAGE_KEY = 'rota.state.v3';
export const STORAGE_VERSION = 3;
export const V2_STORAGE_KEY = 'rota.state.v2';
export const V2_STORAGE_VERSION = 2;
export const LEGACY_STORAGE_KEY = 'rota.state.v1';
export const LEGACY_STORAGE_VERSION = 1;
export const BACKUP_KEY_PREFIX = `${STORAGE_KEY}.backup.`;

export const SHARE_VERSION = 2;
export const SHARE_LEGACY_VERSION = 1;
export const SHARE_HASH_PREFIX = '#rad=';
export const SHARE_TOKEN_PREFIX_DEFLATE = 'z';
export const SHARE_TOKEN_PREFIX_PLAIN = 'j';
export const SHARE_TOKEN_MAX_LENGTH = 8192;
export const SHARE_JSON_MAX_BYTES = 32768;

export const WHEEL_VIEWBOX = 500;
export const WHEEL_CENTER = 250;
export const WHEEL_RADIUS = 220;
export const WHEEL_INK = '#172033';

export const SAFE_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
export const ISO_UTC_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
export const SVG_NS = 'http://www.w3.org/2000/svg';

export const LABEL_ERROR = Object.freeze({
  EMPTY: 'empty',
  TOO_LONG: 'too_long',
  DUPLICATE: 'duplicate',
});

export const VALUE_LIST_ERROR = Object.freeze({
  EMPTY: 'value_list_empty',
  TOO_MANY: 'value_list_too_many',
  TOO_LONG: LABEL_ERROR.TOO_LONG,
  DUPLICATE: LABEL_ERROR.DUPLICATE,
  FAILED: 'value_list_failed',
});

export const TITLE_ERROR = Object.freeze({
  EMPTY: 'title_empty',
  TOO_LONG: 'title_too_long',
});

export const COLOR_PALETTE = Object.freeze(
  [
    { id: 'coral', name: 'Koralle', hex: '#FF8A80' },
    { id: 'amber', name: 'Bernstein', hex: '#FFD166' },
    { id: 'teal', name: 'Türkis', hex: '#6ED6C8' },
    { id: 'sky', name: 'Himmelblau', hex: '#8ECDF7' },
    { id: 'lilac', name: 'Flieder', hex: '#C9B6F2' },
    { id: 'green', name: 'Grün', hex: '#A7DD8F' },
    { id: 'pink', name: 'Rosé', hex: '#F7A8C8' },
    { id: 'peach', name: 'Pfirsich', hex: '#FFB77A' },
  ].map((color) => Object.freeze(color)),
);

export function getColor(colorId) {
  return COLOR_PALETTE.find((color) => color.id === colorId);
}

export function isColorId(colorId) {
  return typeof colorId === 'string' && COLOR_PALETTE.some((color) => color.id === colorId);
}

export const DEMO_ENTRIES = Object.freeze(
  [
    { label: 'Pizza', weight: 1, color: 'coral' },
    { label: 'Sushi', weight: 1, color: 'amber' },
    { label: 'Burger', weight: 1, color: 'teal' },
    { label: 'Salat', weight: 1, color: 'sky' },
  ].map((entry) => Object.freeze(entry)),
);

const LABEL_ERROR_MESSAGES = Object.freeze({
  [LABEL_ERROR.EMPTY]: 'Bezeichnung darf nicht leer sein.',
  [LABEL_ERROR.TOO_LONG]: 'Bezeichnung darf höchstens 40 Zeichen lang sein.',
  [LABEL_ERROR.DUPLICATE]: 'Bezeichnung muss eindeutig sein.',
});

export const TEXT = Object.freeze({
  spin: 'Drehen',
  editTitleLabel: 'Titel bearbeiten',
  titleFieldLabel: 'Titel',
  documentTitleSuffix: ' – rota',
  shareButton: 'Teilen',
  configButton: 'Konfiguration',
  configHeading: 'Konfiguration',
  removeDrawnLabel: 'Gezogene Werte entnehmen',
  removeDrawnHint:
    'Gezogene Werte verschwinden nach jeder Drehung vom Rad, bis nur noch ein Wert übrig ist.',
  shareCopied: 'Link in die Zwischenablage kopiert.',
  shareFailed: 'Link konnte nicht kopiert werden. Kopiere ihn bitte aus dem Feld.',
  shareFallbackLabel: 'Link zum Teilen',
  shareInvalid:
    'Der geteilte Link konnte nicht gelesen werden. Es wurde der gespeicherte Stand geladen.',
  wonPrefix: 'Gewonnen: ',
  wheelEmpty: 'Noch keine Einträge',
  zeroEntriesHint: 'Füge mindestens zwei Einträge hinzu.',
  needMoreEntriesHint: 'Mindestens 2 Einträge zum Drehen.',
  maxEntriesHint: 'Maximal 24 Einträge.',
  emptyList: 'Noch keine Einträge. Füge mindestens zwei hinzu.',
  historyEmpty: 'Noch keine Ziehungen.',
  storageUnavailable:
    'Speichern in diesem Browser nicht verfügbar – Änderungen gehen beim Neuladen verloren.',
  storageCorrupt:
    'Der gespeicherte Stand konnte nicht gelesen werden. Es wurde mit Beispieldaten begonnen.',
  storageCorruptBackupSaved:
    'Der gespeicherte Stand konnte nicht gelesen werden. Der alte Stand wurde als Backup gesichert; es wurde mit Beispieldaten begonnen.',
  dismissNotice: 'Hinweis schließen',
  labelErrors: LABEL_ERROR_MESSAGES,
  titleErrors: Object.freeze({
    [TITLE_ERROR.EMPTY]: 'Titel darf nicht leer sein.',
    [TITLE_ERROR.TOO_LONG]: 'Titel darf höchstens 40 Zeichen lang sein.',
  }),
  valueListErrors: Object.freeze({
    [VALUE_LIST_ERROR.EMPTY]: 'Bitte mindestens eine Bezeichnung einfügen.',
    [VALUE_LIST_ERROR.TOO_MANY]: 'Es können höchstens 24 Einträge angelegt werden.',
    [VALUE_LIST_ERROR.TOO_LONG]: LABEL_ERROR_MESSAGES[LABEL_ERROR.TOO_LONG],
    [VALUE_LIST_ERROR.DUPLICATE]: LABEL_ERROR_MESSAGES[LABEL_ERROR.DUPLICATE],
    [VALUE_LIST_ERROR.FAILED]: 'Die Werteliste konnte nicht übernommen werden.',
  }),
  weightError: 'Gewicht muss eine ganze Zahl von 1 bis 100 sein.',
});
