import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  FORMATS,
  TAB_GROUP_ID_NONE,
  buildGroupList,
  cleanTitle,
  formatGroupTabs,
  formatTabLine,
  isUrlLikeTitle,
  makeDownloadFilename,
} from '../src/lib/formatter.js';

describe('formatGroupTabs', () => {
  it('formats tabs as "URL Título" by default', () => {
    const tabs = [
      { url: 'https://vimm.net/vault/20073', title: 'The World Ends With You' },
      { url: 'https://vimm.net/vault/25578', title: 'Tales of grace f' },
    ];

    const out = formatGroupTabs(tabs);

    assert.equal(
      out,
      'https://vimm.net/vault/20073 The World Ends With You\nhttps://vimm.net/vault/25578 Tales of grace f'
    );
  });

  it('supports title-url, markdown and urls-only formats', () => {
    const tabs = [
      { url: 'https://vimm.net/vault/20073', title: 'The World Ends With You' },
      { url: 'https://example.com/a_(1)', title: 'Game [USA]' },
    ];

    assert.equal(
      formatGroupTabs(tabs, { format: FORMATS.TITLE_URL }),
      'The World Ends With You - https://vimm.net/vault/20073\nGame [USA] - https://example.com/a_(1)'
    );

    assert.equal(
      formatGroupTabs(tabs, { format: FORMATS.MARKDOWN }),
      '- [The World Ends With You](https://vimm.net/vault/20073)\n- [Game \\[USA\\]](https://example.com/a_%281%29)'
    );

    assert.equal(
      formatGroupTabs(tabs, { format: FORMATS.URLS_ONLY }),
      'https://vimm.net/vault/20073\nhttps://example.com/a_(1)'
    );
  });

  it('falls back to pendingUrl and avoids duplicating URL when title is missing or URL-like', () => {
    const tabs = [
      { pendingUrl: 'https://vimm.net/vault/20073', title: 'https://vimm.net/vault/20073' },
      { url: 'https://example.com/page/', title: 'example.com/page' },
      { url: 'https://example.com/empty', title: '' },
    ];

    assert.equal(
      formatGroupTabs(tabs, { format: FORMATS.URL_TITLE }),
      'https://vimm.net/vault/20073\nhttps://example.com/page/\nhttps://example.com/empty'
    );

    assert.equal(
      formatTabLine(tabs[0], { format: FORMATS.MARKDOWN }),
      '- [https://vimm.net/vault/20073](https://vimm.net/vault/20073)'
    );
  });

  it('collapses internal line breaks and extra spaces in tab titles', () => {
    const line = formatTabLine({
      url: 'https://example.com/1',
      title: '  Line one\n\tLine   two  ',
    });

    assert.equal(line, 'https://example.com/1 Line one Line two');
  });
});

describe('cleanTitle', () => {
  it('strips domain-matching prefixes and suffixes', () => {
    assert.equal(
      cleanTitle("Vimm's Lair: The World Ends With You", 'https://vimm.net/vault/20073'),
      'The World Ends With You'
    );
    assert.equal(
      cleanTitle("The World Ends With You - Vimm's Lair", 'https://vimm.net/vault/20073'),
      'The World Ends With You'
    );
    assert.equal(
      cleanTitle('Hollow Knight - Wikipedia', 'https://en.wikipedia.org/wiki/Hollow_Knight'),
      'Hollow Knight'
    );
    assert.equal(
      cleanTitle('OST Completo - YouTube', 'https://www.youtube.com/watch?v=123'),
      'OST Completo'
    );
    assert.equal(
      cleanTitle('Ani-DB: Cowboy Bebop', 'https://anidb.net/anime/23'),
      'Cowboy Bebop'
    );
  });

  it('strips strong site separators even when brand differs from domain', () => {
    assert.equal(
      cleanTitle('Guía completa | Mi Blog Retro', 'https://ejemplo.es/guia'),
      'Guía completa'
    );
    assert.equal(
      cleanTitle('user/repo · GitHub', 'https://github.com/user/repo'),
      'user/repo'
    );
  });

  it('preserves real subtitles with colons or hyphens that do not match the site', () => {
    assert.equal(
      cleanTitle(
        "The Legend of Zelda: Ocarina of Time - Vimm's Lair",
        'https://vimm.net/vault/123'
      ),
      'The Legend of Zelda: Ocarina of Time'
    );
    assert.equal(
      cleanTitle('Final Fantasy X - HD Remaster', 'https://example.com/ffx'),
      'Final Fantasy X - HD Remaster'
    );
    assert.equal(
      cleanTitle('Store Manager Simulator - Demo', 'https://store.steampowered.com/app/999'),
      'Store Manager Simulator - Demo'
    );
  });

  it('keeps the original title if cleaning would empty it', () => {
    assert.equal(cleanTitle("Vimm's Lair", 'https://vimm.net/'), "Vimm's Lair");
    assert.equal(isUrlLikeTitle('https://vimm.net/vault/1', 'https://vimm.net/vault/1'), true);
  });
});

describe('buildGroupList', () => {
  const sampleGroups = [
    { id: 10, title: 'Juegos DS', color: 'blue', collapsed: false, windowId: 1 },
    { id: 20, title: '', color: 'unknown-color', collapsed: true, windowId: 1 },
    { id: 30, title: 'Otra ventana', color: 'orange', collapsed: false, windowId: 2 },
    { id: 40, title: 'Vacío', color: 'red', collapsed: false, windowId: 1 },
  ];

  const sampleTabs = [
    { id: 1, groupId: TAB_GROUP_ID_NONE, windowId: 1, index: 0, url: 'https://a.com', title: 'Suelta' },
    { id: 2, groupId: 10, windowId: 1, index: 5, url: 'https://vimm.net/vault/25578', title: 'Tales of grace f' },
    { id: 3, groupId: 10, windowId: 1, index: 3, url: 'https://vimm.net/vault/20073', title: 'The World Ends With You', active: true },
    { id: 4, groupId: 20, windowId: 1, index: 1, url: 'https://dormida.test/x', title: 'https://dormida.test/x', discarded: true },
    { id: 5, groupId: 30, windowId: 2, index: 0, url: 'https://otro.test/1', title: 'Otro enlace', active: true },
  ];

  it('filters to current window by default, orders left-to-right and sorts tabs by index', () => {
    const result = buildGroupList({
      tabs: sampleTabs,
      tabGroups: sampleGroups,
      currentWindowId: 1,
      activeTabId: 3,
      includeOtherWindows: false,
    });

    assert.equal(result.otherWindowsGroupCount, 1);
    assert.equal(result.groups.length, 2);

    // Group 20 has tab index 1, so it comes before Group 10 (lowest index 3).
    assert.equal(result.groups[0].id, 20);
    assert.equal(result.groups[0].displayTitle, 'Grupo sin nombre');
    assert.equal(result.groups[0].color, 'grey');
    assert.equal(result.groups[0].missingTitleCount, 1);
    assert.equal(result.groups[0].hasActiveTab, false);

    assert.equal(result.groups[1].id, 10);
    assert.equal(result.groups[1].hasActiveTab, true);
    assert.deepEqual(
      result.groups[1].tabs.map((t) => t.id),
      [3, 2]
    );
  });

  it('includes other windows when requested without marking them as current window', () => {
    const result = buildGroupList({
      tabs: sampleTabs,
      tabGroups: sampleGroups,
      currentWindowId: 1,
      activeTabId: 3,
      includeOtherWindows: true,
    });

    assert.equal(result.otherWindowsGroupCount, 1);
    assert.equal(result.groups.length, 3);
    assert.equal(result.groups[2].id, 30);
    assert.equal(result.groups[2].isCurrentWindow, false);
    assert.equal(result.groups[2].hasActiveTab, false);
  });
});

describe('makeDownloadFilename', () => {
  it('sanitizes Spanish accents and forbidden Windows characters', () => {
    assert.equal(makeDownloadFilename('Juegos PS3 / DS: Música!'), 'juegos-ps3-ds-musica.txt');
    assert.equal(makeDownloadFilename('   '), 'grupo-pestanas.txt');
    assert.equal(makeDownloadFilename('***'), 'grupo-pestanas.txt');
  });
});
