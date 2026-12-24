const s = (body, o = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${o}>${body}</svg>`;
export const I = {
  back: s('<path d="M14.5 5 7.5 12l7 7"/>'),
  x: s('<path d="M6 6l12 12M18 6 6 18"/>'),
  gear: s('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.4"/><circle cx="9" cy="17" r="2.4"/>'),
  cloud: s('<path d="M7 19h10a4.500 4.500 0 0 0 .6-8.960A6 6 0 0 0 6.200 9.500 4.800 4.800 0 0 0 7 19z"/><path d="m9 13.500 2.200 2.200 4-4"/>'),
  gift: s('<path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13"/><path d="M12 7C9 7 7 5.700 7.500 4S11 3 12 7c1-4 4-4.700 4.500-3S15 7 12 7z"/>'),
  coin: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="10" fill="#a86a00"/><circle cx="12" cy="11.500" r="10" fill="#ffc92e"/><circle cx="12" cy="11.500" r="6.800" fill="none" stroke="#c98a07" stroke-width="1.800"/><path d="M9 8.500h6v6H9z" fill="#c98a07"/></svg>',
  undo: s('<path d="M8 5 4 9l4 4"/><path d="M4 9h10a5.500 5.500 0 0 1 0 11H9"/>'),
  hint: s('<path d="M9 18h6M10 21h4"/><path d="M12 3a6.500 6.500 0 0 0-4 11.600V16h8v-1.400A6.500 6.500 0 0 0 12 3z" fill="#ffc92e"/>'),
  shuffle: s('<path d="M3 7h4l9 10h5M3 17h4l2.300-2.500M13.500 9.700 16 7h5"/><path d="M18.500 4.500 21 7l-2.500 2.500M18.500 14.500 21 17l-2.500 2.500"/>'),
  extra: s('<path d="M5 4h7M6 4v3.500C4.500 8.500 4 9.500 4 11v7a3 3 0 0 0 3 3h3a3 3 0 0 0 3-3v-7c0-1.500-.5-2.500-2-3.500V4"/><path d="M18 8v7M14.800 11.500h6.400" stroke="#df4a2a" stroke-width="3"/>'),
  hammer: s('<path d="M13 11 4.500 19.500l1.800 1.800L15 13"/><path d="m11 6 3.500-3.500 7 7L18 13z" fill="#df4a2a"/>'),
  swap: s('<path d="M4 9h14l-3.500-4M20 15H6l3.500 4"/>'),
  freeze: s('<path d="M12 2.500v19M3.800 7.300l16.400 9.400M20.200 7.300 3.800 16.700"/><path d="m9.500 4 2.500 2.200L14.500 4M9.500 20l2.500-2.200 2.500 2.200"/>', 'style="color:#1478c8"'),
  star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 1.800 3.200 6.600 7.200 1-5.200 5 1.200 7.200L12 18.200l-6.400 3.400 1.200-7.200-5.200-5 7.200-1z" fill="currentColor" stroke="#1b120c" stroke-width="1.400" stroke-linejoin="round"/></svg>',
  chest: '<svg viewBox="0 0 24 24" aria-hidden="true" stroke="#1b120c" stroke-width="1.500" stroke-linejoin="round"><path d="M3 11h18v9H3z" fill="#df4a2a"/><path d="M3 11V9a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v2z" fill="#ff7a4d"/><path d="M10 9.500h4V14h-4z" fill="#ffc92e"/></svg>',
  redo: s('<path d="M19 12a7 7 0 1 1-2.100-5L19 9"/><path d="M19 4v5h-5"/>'),
};
