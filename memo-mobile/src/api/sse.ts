// Lecture d'un flux « text/event-stream » morceau par morceau (le découpage réseau est arbitraire).
import type { EvenementFlux } from './types';

export function createSseParser(onEvent: (event: EvenementFlux) => void) {
  let buffer = '';
  return (chunk: string) => {
    buffer = (buffer + chunk).replace(/\r\n/g, '\n');
    let end = buffer.indexOf('\n\n');
    while (end >= 0) {
      const block = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      let type = '';
      const data: string[] = [];
      for (const line of block.split('\n')) {
        if (line.startsWith('event:')) type = line.slice(6).trim();
        else if (line.startsWith('data:')) data.push(line.slice(5).trimStart());
      }
      if (type && data.length) {
        onEvent({ type, donnees: JSON.parse(data.join('\n')) } as EvenementFlux);
      }
      end = buffer.indexOf('\n\n');
    }
  };
}
