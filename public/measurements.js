// In Urdu prose the browser may visually reverse “12–16” or put the unit first.
// Isolate each mixed numeric run while keeping the underlying text unchanged.
export function setMedicalText(element, value) {
  const text = String(value);
  if (!/\p{Nd}/u.test(text) || (!/\p{Script=Arabic}/u.test(text) && /[a-z]/i.test(text))) {
    element.textContent = text;
    return;
  }
  const runs = /(?:[<>≤≥≈±+~−-][ \t]*)?[\p{N}A-Za-zμµ°](?:[\p{N}A-Za-zμµ°×−–—+.,٫٬:/^%٪ \t\u00a0-]*[\p{N}A-Za-zμµ°%٪])?/gu;
  const fragment = document.createDocumentFragment();
  let next = 0;
  for (const match of text.matchAll(runs)) {
    if (!/\p{Nd}/u.test(match[0])) continue;
    fragment.append(text.slice(next,match.index));
    const isolated = document.createElement('bdi');
    isolated.dir = 'ltr';
    isolated.className = 'measurement';
    isolated.textContent = match[0];
    fragment.append(isolated);
    next = match.index + match[0].length;
  }
  fragment.append(text.slice(next));
  element.replaceChildren(fragment);
}
