// The files chosen to go with the next prompt: picked within floon's
// limits, taken away one by one, and made ready to send. Kept for their
// agent, as what is written is, while another conversation shows.

import { useEffect, useState } from 'react';
import { Alert, Platform } from 'react-native';

import {
  checkTogether,
  chooseFiles,
  choosePhotos,
  type Draft,
  megabytes,
  prepare,
  takePhoto,
  tooLarge,
  tooMuchTogether,
} from '@/phone/attachments';
import type { AgentAddress } from '@/phone/last-agent';
import { filesUnsentTo, keepUnsentFiles } from '@/phone/unsent';
import type { Attachment, AttachmentLimits } from '@/protocol';
import { tell } from '@/ui/kit/tell';

import type { Source } from './attach-sheet';

/** How long a sheet takes to close on iOS, which opens no picker until it has. */
const SHEET_CLOSES_WITHIN = 350;

export function useDrafts(to: AgentAddress, limits: AttachmentLimits | undefined) {
  const [drafts, setDrafts] = useState<Draft[]>(() => filesUnsentTo(to));
  const { machine, pane } = to;
  useEffect(() => keepUnsentFiles({ machine, pane }, drafts), [machine, pane, drafts]);

  /** Picks files from `source`, as many as still fit; says what does not. */
  const pick = async (source: Source) => {
    if (!limits) return;
    const room = limits.files - drafts.length;
    if (room <= 0) return Alert.alert(`At most ${limits.files} files go with a prompt`);
    if (Platform.OS === 'ios') await new Promise((done) => setTimeout(done, SHEET_CLOSES_WITHIN));
    try {
      const picked =
        source === 'camera'
          ? await takePhoto()
          : source === 'photos'
            ? await choosePhotos(room)
            : await chooseFiles(room);
      const large = tooLarge(picked, limits);
      if (large.length > 0) {
        Alert.alert(
          large.length === 1 ? `${large[0].name} is too large` : 'Some files are too large',
          `Files go up to ${megabytes(limits.bytes)}.`,
        );
      }
      const fitting = picked.filter((draft) => !large.includes(draft));
      if (fitting.length > 0 && limits.total != null && tooMuchTogether([...drafts, ...fitting], limits)) {
        return Alert.alert('Too large together', `The files of a prompt go up to ${megabytes(limits.total)} together.`);
      }
      if (fitting.length > 0) setDrafts((current) => [...current, ...fitting].slice(0, limits.files));
    } catch (error) {
      tell('Could not add it', error);
    }
  };

  /** Takes the file `id` away. */
  const remove = (id: string) => setDrafts((current) => current.filter((each) => each.id !== id));

  /** The files as they are sent; throws if they cannot be. */
  const prepareAll = async (): Promise<Attachment[]> => {
    if (drafts.length === 0) return [];
    // Connected again to a floon that takes none.
    if (!limits) throw new Error('This machine takes no files now. Remove them to send the prompt.');
    const attachments = await Promise.all(drafts.map((draft) => prepare(draft, limits)));
    checkTogether(attachments, limits);
    return attachments;
  };

  return { drafts, pick, remove, prepareAll, clear: () => setDrafts([]) };
}
