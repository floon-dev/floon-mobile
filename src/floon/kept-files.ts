// Files that came with prompts, as the app shows them: fetched from floon
// once, when first shown, and kept in the app's cache, which the system
// may empty; floon keeps them a week.

import { Directory, File, Paths } from 'expo-file-system';

import { openConnection } from './connections';

/** A file that came with a prompt, as a screen shows it. */
export interface KeptFile {
  /** Where it is on the phone, once fetched. */
  uri?: string;
  /** floon no longer keeps it, or could not send it. */
  failed: boolean;
}

/** What floon names a kept file: its prompt's folder and its name. */
const KEPT = /^\d+-\d+\/[^/\\]+$/;

/** Fetches in flight, so that one file is fetched once. */
const fetching = new Map<string, Promise<File>>();

/** The file `id` on `machine` on the phone, fetched if it is not yet. */
export function keptFile(machine: string, id: string): Promise<File> {
  const key = `${machine}\n${id}`;
  let file = fetching.get(key);
  if (!file) {
    file = fetchFile(machine, id).finally(() => fetching.delete(key));
    fetching.set(key, file);
  }
  return file;
}

async function fetchFile(machine: string, id: string): Promise<File> {
  const [folder, name] = id.split('/');
  if (!KEPT.test(id) || name === '.' || name === '..') throw new Error('Not a file floon keeps.');
  const directory = new Directory(Paths.cache, 'kept', encodeURIComponent(machine), folder);
  const file = new File(directory, name);
  if (file.exists) return file;
  const data = await openConnection(machine).readAttachment(id);
  directory.create({ intermediates: true, idempotent: true });
  // Written whole elsewhere first: a file half written is never shown.
  const part = new File(directory, `${name}.part`);
  await part.write(data, { encoding: 'base64' });
  await part.move(file);
  return file;
}
