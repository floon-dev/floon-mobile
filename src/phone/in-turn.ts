// Changes to what the phone keeps, one after the other: each reads what
// the one before it wrote, so that none undoes another. Pure, so that it
// is tested in Node.

/** Something that does `act` once what was given it before is done, failed or not; what `act` gives. */
export type InTurn = <T>(act: () => Promise<T>) => Promise<T>;

/** A turn of its own: what is given it runs one at a time, in the order given. */
export function inTurn(): InTurn {
  let last: Promise<unknown> = Promise.resolve();
  return (act) => {
    const done = last.then(act, act);
    // One that fails does not stop those after it.
    last = done.catch(() => undefined);
    return done;
  };
}
