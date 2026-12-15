import { describe, expect, it } from 'vitest';
import { decodeEntities, normaliseTitle, wikitextToPlain } from './wikitext';

describe('wikitext helpers', () => {
  it('decodes named and numeric entities', () => {
    expect(decodeEntities('Witch&#39;s &amp; Wizard&#x27;s &quot;tale&quot;&nbsp;')).toBe(
      'Witch\'s & Wizard\'s "tale" ',
    );
    expect(decodeEntities('&unknown;')).toBe('&unknown;');
  });

  it('normalises link targets to page titles', () => {
    expect(normaliseTitle('barbarian_Training#Pyre_ships')).toBe('Barbarian Training');
    expect(normaliseTitle('Witch&#39;s House')).toBe("Witch's House");
  });

  it('turns markup into readable text', () => {
    expect(
      wikitextToPlain(
        "'''Note:''' needs [[File:Icon.png|link=X]][[Synthetic_place|a place]] and [[Synthetic thing]]{{efn|x}}<sup>[1]</sup> <small>here</small>",
      ),
    ).toBe('Note: needs a place and Synthetic thing here');
    expect(wikitextToPlain('See [https://example.org the site]')).toBe('See the site');
  });
});
