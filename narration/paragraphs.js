// Keep punctuation and dialogue together wherever the service length limit permits.
export function paragraphs(value) {
  const tokens = String(value || '').normalize('NFC').replace(/\*\*/g,'').match(/\S+\s*/gu) || [];
  const parts = [];
  let block = '';
  for (const token of tokens) {
    if (block && block.length + token.length > 1400) {
      parts.push(block.trim()); block = '';
    }
    block += token;
    if (block.length >= 350 && /[.!?…][”»"']?\s*$|\n\s*$/u.test(token)) {
      parts.push(block.trim()); block = '';
    }
  }
  if (block.trim()) parts.push(block.trim());
  return parts;
}
