const shapes = {
  characters: 'M12 2l7 3v6l-3 5H8l-3-5V5l7-3ZM8 9h8M3 22v-3l5-3m8 0 5 3v3',
  skills:
    'M10 6l-4 5m8-5 4 5M6 14l4 4m8-4-4 4M12 1l3 3-3 3-3-3Zm0 16 3 3-3 3-3-3ZM5 9l3 3-3 3-3-3Zm14 0 3 3-3 3-3-3Z',
  equipment: 'M4 13 15 2h6v6L10 19M3 11l10 10M8 16l-6 6M17 7 9 15',
  script: 'M6 4h15v5h-3v11H5a3 3 0 0 1-3-3v-2h12v2a3 3 0 1 0 6 0M6 15V4M10 8h4m-4 3h4',
  merchant: 'M3 8l2-5h14l2 5v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0ZM5 14v7h14v-7M9 10V6m6 4V6',
  recruits: 'M8 12a5 5 0 1 0 0-10 5 5 0 1 0 0 10Zm-7 9a7 7 0 0 1 14 0m3-12v8m-4-4h8',
  gem: 'M12 1 20 9 12 23 4 9ZM4 9h16M9 9l3-8 3 8-3 14Z',
  defense: 'M12 2 3 5v5q1 8 9 12 8-4 9-12V5ZM12 6v11',
  hp: 'M12 21 3 12C-2 5 8-1 12 6c4-7 14-1 9 6Z',
  time: 'M12 22a9 9 0 1 0 0-18 9 9 0 1 0 0 18ZM9 1h6m-3 7v5l4 2',
  rank: 'M3 14l3 6h12l3-6M2 5l6 6 4-9 4 9 6-6-3 11H5Z',
  arrow: 'M9 5l7 7-7 7',
  star: 'M12 2q2 9 10 10-8 1-10 10Q10 13 2 12 10 11 12 2Z',
};

export function sign(name: keyof typeof shapes) {
  const part = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  part.setAttribute('class', 'fg-icon');
  part.setAttribute('viewBox', '0 0 24 24');
  part.setAttribute('aria-hidden', 'true');
  part.innerHTML = '<path d="' + shapes[name] + '"/>';
  return part;
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', label = '') {
  const part = document.createElement(tag);
  part.className = cls;
  if (label) part.textContent = label;
  return part;
}

export function button(name: string, label: string, onclick: () => void) {
  const part = el('button', name, label);
  part.type = 'button';
  part.onclick = onclick;
  return part;
}
