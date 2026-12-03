// Use the reader's laid-out glyphs, including text inside author formatting.
export function spokenLine(root: HTMLElement, offset: number) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let index = 0, count = 0, middle = 0;
  let endNode: Node | null = null, endOffset = 0;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    for (const word of (node.textContent || '').matchAll(/\S+/gu)) {
      if (index++ < offset) continue;
      const box = document.createRange();
      box.setStart(node, word.index!);
      box.setEnd(node, word.index! + word[0].length);
      const rect = box.getBoundingClientRect();
      if (count && (middle <= rect.top || middle >= rect.bottom)) {
        return {range, count, last:false};
      }
      if (!count) {
        middle = (rect.top + rect.bottom) / 2;
        range.setStart(node,word.index!);
      }
      endNode = node; endOffset = word.index! + word[0].length;
      range.setEnd(endNode,endOffset);
      count++;
    }
  }
  return count ? {range,count,last:true} : null;
}

export function markLine(root: HTMLElement, range: Range) {
  const markers: HTMLElement[] = [];
  if (typeof Highlight !== 'undefined' && CSS.highlights) {
    CSS.highlights.set('spoken-line',new Highlight(range));
  } else {
    const parent = root.getBoundingClientRect();
    for (const rect of range.getClientRects()) {
      const mark = document.createElement('i');
      mark.className = 'spoken-line-overlay';
      mark.setAttribute('aria-hidden','true');
      Object.assign(mark.style,{left:(rect.left-parent.left)+'px',top:(rect.top-parent.top)+'px',
        width:rect.width+'px',height:rect.height+'px'});
      root.append(mark); markers.push(mark);
    }
  }
  return () => {
    if (typeof CSS !== 'undefined' && CSS.highlights) CSS.highlights.delete('spoken-line');
    markers.forEach(item=>item.remove());
  };
}

// Group complete visual lines for narration so wrapping does not interrupt a phrase.
export function spokenPassage(root: HTMLElement, offset: number) {
  const lines: {range: Range; count: number; weight: number}[] = [];
  let count = 0, last = false, weight = 0;
  const pieces: string[] = [];
  while (!last && weight < 900) {
    const line = spokenLine(root, offset + count);
    if (!line) break;
    const words = line.range.toString().trim().normalize('NFC');
    const durationWeight = Math.max(1, line.count + (words.match(/[,;:]/g)?.length || 0) * 0.5
      + (words.match(/[.!?…]/g)?.length || 0));
    lines.push({...line, weight: durationWeight});
    pieces.push(words);
    count += line.count;
    weight += words.length;
    last = line.last;
    if (/[.!?…][”’"')]*$/u.test(words)) break;
  }
  return lines.length ? {lines, text: pieces.join(' '), count, last} : null;
}
