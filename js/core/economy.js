// What clearing a level pays, and what boosters cost.
export const PAY = [ { base: 15, fast: 15, tidy: 10 }, { base: 30, fast: 40, tidy: 20 }, { base: 50, fast: 75, tidy: 30 } ];
export const ITEMS = {
  undo:    { name: 'Undo', price: 10, text: 'Take back your last move. You get 3 free in every level.' },
  hint:    { name: 'Hint', price: 35, text: 'Shows the next good move.' },
  shuffle: { name: 'Shuffle', price: 60, text: 'Remixes everything still in play into a layout that can be won.' },
  extra:   { name: 'Extra', price: 90, text: 'Adds one more empty jar or bolt. Up to 2 per level.' },
  hammer:  { name: 'Hammer', price: 80, text: 'Smashes one block in Slide Out, or a 3 by 3 area in Block Fit.' },
  swap:    { name: 'Swap', price: 40, text: 'Trades your tray for three new shapes that fit.' },
  freeze:  { name: 'Freeze', price: 25, text: 'Stops the speed bonus from dropping for the rest of the level.' },
};
export const PACK = 5, packPrice = id => ITEMS[id].price * 4;
export const BUNDLE = 260;
// Full bonus for the first 40% of the target time, then it drains to zero at 160%.
export function fastBonus(tier, secs, t) {
  const k = Math.max(0, Math.min(1, (secs * 1.6 - t) / (secs * 1.2)));
  return Math.round(PAY[tier].fast * k);
}
export const tidyLimit = par => Math.ceil(par * 1.3) + 1;
