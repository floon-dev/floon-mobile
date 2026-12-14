// What the user goes by when they join someone's shared session: asked
// once, kept on the phone, and shown to the people they work with.

import { load, save } from './storage';

const KEY = 'person-name';

/** The most of a name floon shows. */
export const LONGEST_PERSON_NAME = 40;

/** The name kept, if the user gave one. */
export async function personName(): Promise<string | undefined> {
  return (await load(KEY))?.trim() || undefined;
}

/** Keeps `name` as what the user goes by. */
export async function keepPersonName(name: string): Promise<void> {
  await save(KEY, name.trim().slice(0, LONGEST_PERSON_NAME));
}
