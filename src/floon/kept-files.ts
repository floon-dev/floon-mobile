// Files that came with prompts, and images tools returned to agents, as
// the app shows them: fetched from floon once, when first shown, and kept
// in the app's cache, which the system may empty. floon keeps the files a
// week, and the images as long as the session's record.

import { Directory, File, Paths } from 'expo-file-system';

import type { PaneId } from '@/protocol';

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

/** Where an image a tool returned is, as the agent saw it. */
export interface ToolImageAddress {
  pane: PaneId;
  session: string;
  tool: string;
  index: number;
}

/** What the phone names an image of each type. */
const EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
};

/** The image a tool returned on `machine`, on the phone, fetched if it is not yet. */
export function toolImage(machine: string, image: ToolImageAddress): Promise<File> {
  const key = `${machine}\n${image.session}\n${image.tool}\n${image.index}`;
  let file = fetching.get(key);
  if (!file) {
    file = fetchImage(machine, image).finally(() => fetching.delete(key));
    fetching.set(key, file);
  }
  return file;
}

async function fetchImage(machine: string, { pane, session, tool, index }: ToolImageAddress): Promise<File> {
  // Named by what floon sends, each part made safe as a file's name.
  const directory = new Directory(Paths.cache, 'images', encodeURIComponent(machine), encodeURIComponent(session));
  const stem = `${encodeURIComponent(tool)}-${index}`;
  if (directory.exists) {
    const found = directory.list().find((each) => each instanceof File && each.name.startsWith(`${stem}.`));
    if (found instanceof File) return found;
  }
  const image = await openConnection(machine).call('agent.read_image', { pane, session, tool, index });
  const extension = EXTENSIONS[image.media_type];
  if (!extension) throw new Error('Not an image the phone shows.');
  directory.create({ intermediates: true, idempotent: true });
  const file = new File(directory, `${stem}.${extension}`);
  // Written whole elsewhere first: an image half written is never shown.
  const part = new File(directory, `${stem}.part`);
  await part.write(image.data, { encoding: 'base64' });
  await part.move(file);
  return file;
}

async function fetchFile(machine: string, id: string): Promise<File> {
  const [folder, name] = id.split('/');
  if (!KEPT.test(id) || name === '.' || name === '..') throw new Error('Not a file floon keeps.');
  const directory = new Directory(Paths.cache, 'kept', encodeURIComponent(machine), folder);
  const file = new File(directory, name);
  if (file.exists) return file;
  const { data } = await openConnection(machine).call('agent.read_attachment', { file: id });
  directory.create({ intermediates: true, idempotent: true });
  // Written whole elsewhere first: a file half written is never shown.
  const part = new File(directory, `${name}.part`);
  await part.write(data, { encoding: 'base64' });
  await part.move(file);
  return file;
}
