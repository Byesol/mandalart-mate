// Browser preview used during development only.
import type {Collection} from './model.ts';

const key = 'mandalart-rn-preview';
export async function readCollection(): Promise<unknown> { return JSON.parse(localStorage.getItem(key) ?? 'null'); }
export async function writeCollection(collection: Collection) { localStorage.setItem(key, JSON.stringify(collection)); }
