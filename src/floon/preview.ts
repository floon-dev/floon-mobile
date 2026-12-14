// A project's web app, as the app's browser opens it through floon: which
// hosts go to floon, and what to allow. floon decides what is reached;
// the app only routes the hosts there.

import type { PaneId, Preview, ProjectId, SharedWebApp } from '@/protocol';

import type { FloonState } from './state';

/** The revision of floon's protocol that carries web apps (`preview`, the tunnel). */
export const OPENS_WEB_APPS = 6;

/**
 * Hosts that are floon's computer whatever the project: they go to floon
 * too, which refuses what the project does not allow and says so, rather
 * than the phone reaching for itself.
 */
const LOCAL_HOSTS = ['localhost', '*.localhost', '127.0.0.1', '[::1]'];

/** `project`'s web app on a floon that opens it, while it is on. */
export function previewOf(state: Pick<FloonState, 'workspace' | 'revision'>, project: ProjectId): Preview | undefined {
  if ((state.revision ?? 0) < OPENS_WEB_APPS) return undefined;
  const preview = state.workspace?.projects.find((each) => each.id === project)?.preview;
  return preview?.enabled ? preview : undefined;
}

/** The web app the owner shares with the guests of `pane`, while it is on. */
export function sharedWebAppOf(state: Pick<FloonState, 'shared'>, pane: PaneId): SharedWebApp | undefined {
  return state.shared?.find((session) => session.pane === pane)?.web_app ?? undefined;
}

/** The host of an address such as `http://shop.localhost:8000/admin`: `shop.localhost`; an IPv6 one in brackets. */
export function hostOf(address: string): string {
  const rest = address.includes('://') ? address.slice(address.indexOf('://') + 3) : address;
  const authority = rest.split(/[/?#]/)[0] ?? '';
  if (authority.startsWith('[')) return authority.slice(0, authority.indexOf(']') + 1).toLowerCase();
  return authority.split(':')[0]!.toLowerCase();
}

/** The hosts the browser reaches through floon for `preview`. */
export function routedHosts(preview: Pick<Preview, 'address' | 'also'>): string[] {
  const hosts = [preview.address, ...(preview.also ?? [])].map(hostOf);
  return [...new Set([...hosts, ...LOCAL_HOSTS])];
}

/** The origins `preview`'s pages reached for that it does not allow (yet). */
export function refusedOrigins(preview: Preview, refused: readonly string[] | undefined): string[] {
  const allowed = new Set(preview.also ?? []);
  return (refused ?? []).filter((origin) => !allowed.has(origin));
}
