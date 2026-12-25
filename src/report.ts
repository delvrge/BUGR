export type Block =
  | { kind: 'heading' | 'paragraph'; text: string }
  | { kind: 'ordered' | 'bulleted'; items: string[] };

const SECTION = /^(title|steps to reproduce|expected result|actual result|question)\s*:\s*(.*)$/i;

// Drops the Markdown marks a model may add inside a line.
const clean = (text: string) => text.replace(/\*\*|__|`/g, '').trim();

export function parseReport(source: string): Block[] {
  const blocks: Block[] = [];

  for (const raw of source.split('\n')) {
    const line = raw.trim();
    if (!line || /^([-*_])\1{2,}$/.test(line)) continue;

    const marked = line.match(/^#{1,6}\s+(.*)$/) ?? line.match(/^\*\*([^*]+)\*\*:?$/);
    const section = clean(marked?.[1] ?? line).match(SECTION);
    if (section) {
      blocks.push({ kind: 'heading', text: section[1] });
      if (section[2]) blocks.push({ kind: 'paragraph', text: section[2] });
      continue;
    }
    if (marked) {
      blocks.push({ kind: 'heading', text: clean(marked[1]).replace(/:$/, '') });
      continue;
    }

    const ordered = line.match(/^\d+[.)]\s+(.*)$/);
    const bulleted = line.match(/^[-*•]\s+(.*)$/);
    const item = ordered ?? bulleted;
    if (item) {
      const kind = ordered ? 'ordered' : 'bulleted';
      const last = blocks.at(-1);
      if (last && 'items' in last && last.kind === kind) last.items.push(clean(item[1]));
      else blocks.push({ kind, items: [clean(item[1])] });
      continue;
    }

    blocks.push({ kind: 'paragraph', text: clean(line) });
  }
  return blocks;
}

// Text for the clipboard: the report alone, without the follow-up question or Markdown marks.
export function reportText(blocks: Block[]): string {
  const end = blocks.findIndex((block) => block.kind === 'heading' && /^question$/i.test(block.text));
  return (end < 0 ? blocks : blocks.slice(0, end))
    .map((block) => {
      if (!('items' in block)) return block.kind === 'heading' ? `\n${block.text}:` : block.text;
      return block.items.map((item, i) => `${block.kind === 'ordered' ? `${i + 1}.` : '-'} ${item}`).join('\n');
    })
    .join('\n')
    .trim();
}

// Builds DOM nodes with textContent only, so model output is never read as HTML.
export function renderReport(blocks: Block[]): Node[] {
  return blocks.map((block) => {
    if ('items' in block) {
      const list = document.createElement(block.kind === 'ordered' ? 'ol' : 'ul');
      for (const item of block.items) {
        list.appendChild(document.createElement('li')).textContent = item;
      }
      return list;
    }
    const node = document.createElement(block.kind === 'heading' ? 'h2' : 'p');
    node.textContent = block.text;
    return node;
  });
}
