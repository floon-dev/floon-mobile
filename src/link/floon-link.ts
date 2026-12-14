// The link to a paired floon through its relay: whenever the relay says
// floon is online, a handshake opens an encrypted channel, which then
// carries the protocol's messages as JSON, and the tunnel's (`tunnel.ts`),
// which start with a byte no JSON does.

import type { ServerMessage } from '@/protocol';

import { fromBase64, fromUtf8, utf8 } from './bytes';
import type { Connect } from './link';
import { Channel, Handshake, Kind, type Random } from './noise';
import { type Identity, relayAt } from './relay';
import { MARK } from './tunnel';

/** Who the app is, told floon in every handshake. */
export interface DeviceHello {
  name: string;
  platform: string;
  /** What its user goes by, when joining someone's shared session. */
  person?: string;
}

/** Where a paired floon is. */
export interface FloonAddress {
  /** floon's key, as text. */
  key: string;
  relay: string;
}

/** Connects to the paired floon at `address`. */
export function floonLink(address: FloonAddress, identity: Identity, hello: DeviceHello, random: Random): Connect {
  return (events) => {
    const relay = relayAt(address.relay, identity);
    const floon = fromBase64(address.key);
    let handshake: Handshake | null = null;
    let channel: Channel | null = null;
    // Closed, it sends nothing more: its channel's keys are floon's no
    // longer once another link took its place, and what it sealed with
    // them would end the session that did.
    let closed = false;
    const start = () => {
      if (!floon || closed) return;
      channel = null;
      handshake = new Handshake({ secret: identity.secret, floon, payload: utf8(JSON.stringify(hello)), random });
      relay.send(address.key, handshake.first);
      events.state('connecting');
    };
    const detach = relay.attach(address.key, {
      online: start,
      offline() {
        handshake = null;
        channel = null;
        events.state('offline');
      },
      frame(body) {
        let message: ServerMessage | null = null;
        let tunnel: Uint8Array | null = null;
        try {
          if (body[0] === Kind.accept && handshake) {
            channel = handshake.finish(body.subarray(1)).channel;
            handshake = null;
          } else if (body[0] === Kind.data && channel) {
            const plain = channel.open(body.subarray(1));
            if (!plain) return;
            if (plain[0] === MARK) {
              tunnel = plain;
            } else {
              message = JSON.parse(fromUtf8(plain)) as ServerMessage;
              if (typeof message !== 'object' || message === null) return;
            }
          } else {
            return;
          }
        } catch {
          // Not floon's, or out of step: start over.
          return start();
        }
        // What the app does with it is not the channel's concern.
        if (!message && !tunnel) return events.state('open');
        try {
          if (tunnel) events.tunnel(tunnel);
          else if (message) events.message(message);
        } catch (error) {
          // A message the app does not understand is passed over, not fatal.
          console.warn('A message from floon was not understood:', error);
        }
      },
    });
    events.state('connecting');
    return {
      send(message) {
        if (!channel) return;
        for (const frame of channel.seal(utf8(JSON.stringify(message)))) relay.send(address.key, frame);
      },
      sendTunnel(message) {
        if (!channel) return;
        for (const frame of channel.seal(message)) relay.send(address.key, frame);
      },
      close() {
        closed = true;
        handshake = null;
        channel = null;
        detach();
        events.state('offline');
      },
    };
  };
}
