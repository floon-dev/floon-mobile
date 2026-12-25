// What the owner sees of the sessions they share: who is in each, who
// asks for what, and the invite open. Worked out from the workspace and
// what floon tells of sharing; pure, so tested in Node.

import {
  type Ask,
  type Invite,
  type PaneId,
  panesOf,
  type PersonId,
  type Project,
  type Share,
  type Workspace,
} from '@/protocol';

import type { Sharing } from './state';

/** Someone a session is shared with, as the owner sees them. */
export interface Guest {
  person: PersonId;
  name: string;
  online: boolean;
  writes: boolean;
}

/** What the owner sees of a session they share, or could. */
export interface SharedPane {
  guests: Guest[];
  /** The invite open to join it, if one. */
  invite?: Invite;
  /** Whether anyone is in it, or an invite is open. */
  shared: boolean;
  /** Whether its guests may open the project's web app; absent while it has none that is on, or it is not shared. */
  webApp?: boolean;
}

/** An ask waiting for the owner, with what it is about in words. */
export type AskShown = Ask & {
  machine: string;
  /** What the session is called. */
  label: string;
  /** Who asks: as they named themselves to join, or as the workspace knows them. */
  who: string;
};

/** The project `pane` is in, and the pane's share if it has one. */
function placeOf(workspace: Workspace | undefined, pane: PaneId): { project: Project; share?: Share } | undefined {
  for (const project of workspace?.projects ?? []) {
    for (const tab of project.tabs) {
      const found = panesOf(tab).find((each) => each.id === pane);
      if (found) return { project, ...(found.share ? { share: found.share } : {}) };
    }
  }
  return undefined;
}

/** The share of `pane` in `workspace`, if it has one. */
export function shareOf(workspace: Workspace | undefined, pane: PaneId): Share | undefined {
  return placeOf(workspace, pane)?.share;
}

/** What a person is called in `workspace`. */
export function nameOf(workspace: Workspace | undefined, person: PersonId): string {
  return workspace?.people?.find((each) => each.id === person)?.name ?? 'Someone';
}

/** Who is in the session in `pane`, and the invite open to it. */
export function sharedPane(workspace: Workspace | undefined, sharing: Sharing | undefined, pane: PaneId): SharedPane {
  const place = placeOf(workspace, pane);
  const share = place?.share;
  const online = new Set(sharing?.presence.online ?? []);
  const guests = (share?.guests ?? []).map((person) => ({
    person,
    name: nameOf(workspace, person),
    online: online.has(person),
    writes: share?.writer === person,
  }));
  const invite = sharing?.invites.find((each) => each.pane === pane);
  const webApp = share && place.project.preview?.enabled ? { webApp: share.web_app ?? false } : {};
  return { guests, ...(invite ? { invite } : {}), shared: guests.length > 0 || invite !== undefined, ...webApp };
}

/** The asks waiting on `machine`, in words, each with the label of its session from `labels`. */
export function asksShown(
  machine: string,
  workspace: Workspace | undefined,
  sharing: Sharing | undefined,
  labels: (pane: PaneId) => string,
): AskShown[] {
  return (sharing?.asks ?? []).map((ask) => ({
    ...ask,
    machine,
    label: labels(ask.pane),
    who: ask.kind === 'join' ? ask.name : nameOf(workspace, ask.person),
  }));
}
