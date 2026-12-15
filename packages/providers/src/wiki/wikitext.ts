/**
 * Small, deliberate helpers for the wikitext the OSRS Wiki stores in Bucket fields. They only
 * turn markup into readable plain text; nothing is evaluated, and anything unrecognised is
 * dropped as markup rather than interpreted.
 */

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      return String.fromCodePoint(Number.parseInt(entity.slice(2), 16));
    }
    if (entity.startsWith('#')) return String.fromCodePoint(Number.parseInt(entity.slice(1), 10));
    return ENTITIES[entity.toLowerCase()] ?? match;
  });
}

/** Placeholders MediaWiki leaves where `<ref>` footnotes were stripped (wrapped in DEL). */
const REF_MARKER = /\x7f?'"`UNIQ--[\s\S]*?-QINU`"'\x7f?/g;
// eslint-disable-next-line no-control-regex -- removing control characters is the purpose.
const CONTROL_CHARACTERS = /[\u0000-\u0008\u000b-\u001f\u007f]/g;
const SUPERSCRIPT = /<sup\b[^>]*>[\s\S]*?<\/sup>/gi;
const FILE_LINK = /\[\[(?:File|Image|Category):[^\]]*\]\]/gi;
const WIKI_LINK = /\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/g;
const EXTERNAL_LINK = /\[(?:https?:)?\/\/[^\s\]]+\s([^\]]+)\]/g;
const TEMPLATE = /\{\{[^{}]*\}\}/g;
const EMPHASIS = /'{2,}/g;
const HTML_TAG = /<[^>]+>/g;

/** Removes footnote markers and superscript notes (boost and start markers live there). */
export function stripNotes(wikitext: string): string {
  return wikitext.replace(REF_MARKER, '').replace(CONTROL_CHARACTERS, '').replace(SUPERSCRIPT, '');
}

/**
 * Canonical page title for a link target: entities decoded, underscores as spaces, no section,
 * first letter upper case (MediaWiki titles are case-insensitive only in the first letter).
 */
export function normaliseTitle(target: string): string {
  const title = decodeEntities(target)
    .replace(/#.*$/, '')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return title.charAt(0).toUpperCase() + title.slice(1);
}

/** Readable plain text: links become their labels, markup and templates are removed. */
export function wikitextToPlain(wikitext: string): string {
  let text = stripNotes(wikitext).replace(FILE_LINK, '');
  text = text.replace(WIKI_LINK, (_match, target: string, label: string | undefined) =>
    label !== undefined && label.trim() !== '' ? label : normaliseTitle(target),
  );
  text = text.replace(EXTERNAL_LINK, '$1');
  let previous;
  do {
    previous = text;
    text = text.replace(TEMPLATE, '');
  } while (text !== previous);
  text = text.replace(EMPHASIS, '').replace(HTML_TAG, '');
  return decodeEntities(text).replace(/\s+/g, ' ').trim();
}
