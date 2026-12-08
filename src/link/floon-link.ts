// The link to a paired floon through its relay: whenever the relay says
// floon is online, a handshake opens an encrypted channel, which then
// carries the protocol's messages as JSON.

import { fromBase64, fromUtf8, utf8 } from './bytes';
import type { ServerMessage } from '@/protocol';

import type { Connect } from './link';
import { Channel, Handshake, Kind, type Random } from './noise';
import { type Identity, relayAt } from './relay';

/** Who the app is, told floon in every handshake. */
export interface DeviceHello {
  name: string;
  platform: string;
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
    const start = () => {
      if (!floon) return;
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
        try {
          if (body[0] === Kind.accept && handshake) {
            channel = handshake.finish(body.subarray(1)).channel;
            handshake = null;
          } else if (body[0] === Kind.data && channel) {
            const plain = channel.open(body.subarray(1));
            if (!plain) return;
            message = JSON.parse(fromUtf8(plain)) as ServerMessage;
          } else {
            return;
          }
        } catch {
          // Not floon's, or out of step: start over.
          return start();
        }
        // What the app does with it is not the channel's concern.
        if (message) events.message(message);
        else events.state('open');
      },
    });
    events.state('connecting');
    return {
      send(message) {
        if (!channel) return;
        for (const frame of channel.seal(utf8(JSON.stringify(message)))) relay.send(address.key, frame);
      },
      close() {
        detach();
        events.state('offline');
      },
    };
  };
}
