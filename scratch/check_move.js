import { Chess } from '../packages/core/node_modules/chess.js/dist/chess.js';
const chess = new Chess('k7/4P3/8/8/8/8/8/4K3 w - - 0 1');
try {
  chess.move('e7e8q');
  console.log("Success with e7e8q");
} catch(e) {
  console.log("Failed with e7e8q", e.message);
}
