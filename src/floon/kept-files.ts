// Files that came with prompts, as the app shows them: fetched from floon
// once, when first shown, and kept in the app's cache, which the system
// may empty; floon keeps them a week.

import { Directory, File, Paths } from 'expo-file-system';

import { connection } from './connections';

/** What floon names a kept file: its prompt's folder and its name. */
const KEPT = /^\d+-\d+\/[^/\\]+$/;

/** Fetches in flight, so that one file is fetched once. */
const fetching = new Map<string, Promise<File>>();

/** The file `id` of floon `floon` on the phone, fetched if it is not yet. */
export function keptFile(floon: string, id: string): Promise<File> {
  const key = `${floon}\n${id}`;
  let file = fetching.get(key);
  if (!file) {
    file = fetchFile(floon, id).finally(() => fetching.delete(key));
    fetching.set(key, file);
  }
  return file;
}

async function fetchFile(floon: string, id: string): Promise<File> {
  const [folder, name] = id.split('/');
  if (!KEPT.test(id) || name === '.' || name === '..') throw new Error('Not a file floon keeps.');
  const directory = new Directory(Paths.cache, 'kept', encodeURIComponent(floon), folder);
  const file = new File(directory, name);
  if (file.exists) return file;
  const link = connection(floon);
  if (!link) throw new Error('floon is not connected.');
  const data = await link.readAttachment(id);
  directory.create({ intermediates: true, idempotent: true });
  // Written whole elsewhere first: a file half written is never shown.
  const part = new File(directory, `${name}.part`);
  await part.write(data, { encoding: 'base64' });
  await part.move(file);
  return file;
}
