export const TAB_GROUP_ID_NONE = -1;

export const FORMATS = Object.freeze({
  URL_TITLE: 'url-title',
  TITLE_URL: 'title-url',
  MARKDOWN: 'markdown',
  URLS_ONLY: 'urls-only',
});

export const GROUP_COLORS = Object.freeze({
  grey: '#9aa0a6',
  blue: '#4285f4',
  red: '#ea4335',
  yellow: '#fbbc04',
  green: '#34a853',
  pink: '#f06292',
  purple: '#a142f4',
  cyan: '#24c1e0',
  orange: '#fa903e',
});

const IGNORED_HOST_PARTS = new Set([
  'www',
  'm',
  'mobile',
  'com',
  'net',
  'org',
  'io',
  'co',
  'app',
  'dev',
  'gov',
  'edu',
  'tv',
  'gg',
  'me',
  'uk',
  'es',
  'mx',
  'ar',
  'cl',
  'jp',
  'de',
  'fr',
  'br',
  'ca',
  'au',
  'info',
  'xyz',
  'site',
  'online',
  'pages',
]);

const GENERIC_SUBDOMAINS = new Set([
  'en',
  'es',
  'fr',
  'de',
  'pt',
  'it',
  'ja',
  'ko',
  'zh',
  'ru',
  'store',
  'shop',
  'blog',
  'docs',
  'wiki',
  'news',
  'help',
  'support',
  'forum',
  'forums',
  'web',
  'old',
  'new',
  'beta',
  'cdn',
  'static',
]);

const PREFIX_SEPARATORS = [': ', ' :: ', ' | ', ' · ', ' — ', ' – ', ' - '];
const SUFFIX_SEPARATORS = [' :: ', ' | ', ' · ', ' — ', ' – ', ' - '];
const STRONG_SUFFIX_SEPARATORS = new Set([' :: ', ' | ', ' · ']);

export function normalizeWhitespace(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function stripUrlNoise(value) {
  return normalizeWhitespace(value)
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/+$/, '');
}

export function isUrlLikeTitle(title, url) {
  const clean = normalizeWhitespace(title);
  if (!clean) return true;
  if (!url) return false;
  return stripUrlNoise(clean) === stripUrlNoise(url);
}

function normalizeToken(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function extractHostTokens(url) {
  if (!url) return [];
  let hostname = '';
  try {
    hostname = new URL(url).hostname.toLowerCase();
  } catch {
    return [];
  }

  const rawParts = hostname.split('.').filter(Boolean);
  const tokens = new Set();

  rawParts.forEach((part, idx) => {
    const norm = normalizeToken(part);
    if (norm.length < 3) return;
    if (IGNORED_HOST_PARTS.has(norm)) return;
    if (idx === 0 && rawParts.length >= 3 && GENERIC_SUBDOMAINS.has(norm)) return;
    tokens.add(norm);
  });

  return [...tokens];
}

function segmentMatchesHost(segment, hostTokens) {
  if (!segment || hostTokens.length === 0) return false;

  const joined = normalizeToken(segment);
  if (!joined) return false;

  for (const token of hostTokens) {
    if (joined.includes(token)) return true;
  }

  const words = segment
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4);

  if (words.length > 0 && words.length <= 3) {
    for (const word of words) {
      for (const token of hostTokens) {
        if (token.startsWith(word)) return true;
      }
    }
  }

  return false;
}

function stripMatchingSuffix(text, hostTokens) {
  let bestIndex = -1;
  let bestSep = '';

  for (const sep of SUFFIX_SEPARATORS) {
    const idx = text.lastIndexOf(sep);
    if (idx > bestIndex) {
      bestIndex = idx;
      bestSep = sep;
    }
  }

  if (bestIndex <= 0) return text;

  const left = text.slice(0, bestIndex).trim();
  const right = text.slice(bestIndex + bestSep.length).trim();

  if (left.length < 2 || !right) return text;

  if (segmentMatchesHost(right, hostTokens)) {
    return left;
  }

  if (STRONG_SUFFIX_SEPARATORS.has(bestSep) && right.length <= 45) {
    return left;
  }

  return text;
}

function stripMatchingPrefix(text, hostTokens) {
  let bestIndex = -1;
  let bestSep = '';

  for (const sep of PREFIX_SEPARATORS) {
    const idx = text.indexOf(sep);
    if (idx >= 2 && idx <= 42 && (bestIndex === -1 || idx < bestIndex)) {
      bestIndex = idx;
      bestSep = sep;
    }
  }

  if (bestIndex === -1) return text;

  const left = text.slice(0, bestIndex).trim();
  const right = text.slice(bestIndex + bestSep.length).trim();

  if (right.length < 2) return text;
  if (segmentMatchesHost(left, hostTokens)) {
    return right;
  }

  return text;
}

export function cleanTitle(rawTitle, url) {
  const normalized = normalizeWhitespace(rawTitle);
  if (isUrlLikeTitle(normalized, url)) return '';

  const hostTokens = extractHostTokens(url);
  let current = normalized;

  for (let pass = 0; pass < 2; pass++) {
    const afterPrefix = stripMatchingPrefix(current, hostTokens);
    const afterSuffix = stripMatchingSuffix(afterPrefix, hostTokens);
    if (afterSuffix === current) break;
    current = afterSuffix;
  }

  if (!current || isUrlLikeTitle(current, url)) {
    return normalized;
  }

  return current;
}

export function escapeMarkdownText(text) {
  return String(text ?? '').replace(/([\[\]])/g, '\\$1');
}

export function escapeMarkdownUrl(url) {
  return String(url ?? '')
    .replace(/\s/g, '%20')
    .replace(/\(/g, '%28')
    .replace(/\)/g, '%29');
}

export function formatTabLine(tab, options = {}) {
  const { format = FORMATS.URL_TITLE, cleanSiteName = false } = options;
  const url = normalizeWhitespace(tab?.url || tab?.pendingUrl || '');
  if (!url) return null;

  const rawTitle = normalizeWhitespace(tab?.title || '');
  let title = '';

  if (!isUrlLikeTitle(rawTitle, url)) {
    title = cleanSiteName ? cleanTitle(rawTitle, url) : rawTitle;
  }

  switch (format) {
    case FORMATS.URLS_ONLY:
      return url;
    case FORMATS.TITLE_URL:
      return title ? `${title} - ${url}` : url;
    case FORMATS.MARKDOWN:
      return `- [${escapeMarkdownText(title || url)}](${escapeMarkdownUrl(url)})`;
    case FORMATS.URL_TITLE:
    default:
      return title ? `${url} ${title}` : url;
  }
}

export function formatGroupTabs(tabs, options = {}) {
  if (!Array.isArray(tabs) || tabs.length === 0) return '';
  const lines = [];
  for (const tab of tabs) {
    const line = formatTabLine(tab, options);
    if (line !== null) lines.push(line);
  }
  return lines.join('\n');
}

export function buildGroupList({
  tabs = [],
  tabGroups = [],
  currentWindowId = null,
  activeTabId = null,
  includeOtherWindows = false,
} = {}) {
  const tabsByGroup = new Map();

  for (const tab of tabs) {
    if (typeof tab?.groupId !== 'number' || tab.groupId === TAB_GROUP_ID_NONE) {
      continue;
    }
    const url = normalizeWhitespace(tab.url || tab.pendingUrl || '');
    if (!url) continue;

    const rawTitle = normalizeWhitespace(tab.title || '');
    const normalizedTab = {
      id: tab.id,
      url,
      title: rawTitle,
      index: typeof tab.index === 'number' ? tab.index : Number.MAX_SAFE_INTEGER,
      active: activeTabId !== null ? tab.id === activeTabId : Boolean(tab.active),
      discarded: Boolean(tab.discarded),
      hasMissingTitle: isUrlLikeTitle(rawTitle, url),
    };

    const list = tabsByGroup.get(tab.groupId);
    if (list) {
      list.push(normalizedTab);
    } else {
      tabsByGroup.set(tab.groupId, [normalizedTab]);
    }
  }

  let otherWindowsGroupCount = 0;
  const groups = [];

  for (const group of tabGroups) {
    const groupTabs = tabsByGroup.get(group.id);
    if (!groupTabs || groupTabs.length === 0) continue;

    const isCurrentWindow =
      currentWindowId === null || group.windowId === currentWindowId;

    if (!isCurrentWindow) {
      otherWindowsGroupCount += 1;
      if (!includeOtherWindows) continue;
    }

    groupTabs.sort((a, b) => a.index - b.index);

    const title = normalizeWhitespace(group.title || '');
    const color = Object.hasOwn(GROUP_COLORS, group.color) ? group.color : 'grey';
    const missingTitleCount = groupTabs.filter((t) => t.hasMissingTitle).length;
    const hasActiveTab = isCurrentWindow && groupTabs.some((t) => t.active);

    groups.push({
      id: group.id,
      title,
      displayTitle: title || 'Grupo sin nombre',
      color,
      colorHex: GROUP_COLORS[color],
      collapsed: Boolean(group.collapsed),
      windowId: group.windowId,
      isCurrentWindow,
      hasActiveTab,
      tabs: groupTabs,
      missingTitleCount,
      minIndex: groupTabs[0].index,
    });
  }

  groups.sort((a, b) => {
    if (a.isCurrentWindow !== b.isCurrentWindow) {
      return a.isCurrentWindow ? -1 : 1;
    }
    if (a.windowId !== b.windowId) {
      return (a.windowId ?? 0) - (b.windowId ?? 0);
    }
    return a.minIndex - b.minIndex;
  });

  return { groups, otherWindowsGroupCount };
}

export function makeDownloadFilename(groupTitle) {
  const clean = normalizeWhitespace(groupTitle)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);

  return `${clean || 'grupo-pestanas'}.txt`;
}
