/** Content access. src/generated/content.json is produced by `npm run content`. */
import data from './generated/content.json';
import type { Content, Item, Filter } from './types';

export const content = data as unknown as Content;
export const items: Item[] = content.items;
export const byId = (id: string) => items.find((i) => i.id === id);
export const itemsFor = (f: Filter) => (f === 'all' ? items : items.filter((i) => i.type === f));
export const featuredId = () => (items.find((i) => i.featured) ?? items[0])?.id;
