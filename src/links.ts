// Links that leave the site open in a new tab: other websites, the résumé PDF and email (mailto:).
// Moving around the portfolio itself (root-relative paths, the gallery's data-nav links) stays in the tab.
export const opensNewTab = (href: string) =>
  /^(?:https?:)?\/\//i.test(href) || /^mailto:/i.test(href) || /\.pdf(?:[?#]|$)/i.test(href);
export const linkAttrs = (href: string) => opensNewTab(href) ? ' target="_blank" rel="noopener noreferrer"' : '';

/**
 * A safety net for links added anywhere else (Markdown in content, future components): any click on a
 * link that leaves the site gets a new tab, even if its markup forgot target="_blank".
 */
export function openOutsideLinksInNewTabs(): void {
  document.addEventListener(
    'click',
    (e) => {
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || a.target) return;
      if (!opensNewTab(a.getAttribute('href') ?? '')) return;
      a.target = '_blank';
      a.relList.add('noopener', 'noreferrer');
    },
    true, // before the default action (and before any handler that might route it)
  );
}
