// Keep portfolio navigation and native mail handlers in their usual context.
export const opensNewTab = (href: string) => /^(?:https?:)?\/\//i.test(href) || /\.pdf(?:[?#]|$)/i.test(href);
export const linkAttrs = (href: string) => opensNewTab(href) ? ' target="_blank" rel="noopener noreferrer"' : '';
