import { randomInt } from 'node:crypto';

// Without characters that look alike.
const CHARACTERS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const TRIES = 5;

/** Such as GWQ-7K4M-2XQP. It cannot be guessed from another one, but knowing it gives no access. */
export function newReference(prefix) {
  const part = () =>
    Array.from({ length: 4 }, () => CHARACTERS[randomInt(CHARACTERS.length)]).join('');
  return [prefix, part(), part()].join('-');
}

/** save() must choose a new reference each time. It is repeated in the unlikely case that one is taken. */
export async function withNewReference(save) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await save();
    } catch (error) {
      if (error.code !== 'P2002' || attempt === TRIES) throw error;
    }
  }
}
