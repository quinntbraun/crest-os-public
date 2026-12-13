import PDFDocument from 'pdfkit';
import { create as fontKit } from 'fontkit';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { Books } from './store.ts';
import type { Coverage } from './coverage.ts';
import type { Delivery } from './files.ts';
import { requireHandoff as check } from './model.ts';

const ink = '#191C20',
  muted = '#48515B',
  accent = '#77521D';
const logo = fileURLToPath(new URL('../../../public/brand/crest-app-180.png', import.meta.url));
export const palette = { ink, muted, accent, light: '#F3F4F6', gold: '#F1D391', cream: '#FFF5E3' };
export async function printContext(books: Books, summary: Coverage, generatedAt: string) {
  const fonts = await Promise.all(
    ['Regular', 'SemiBold'].map((v) =>
      readFile(new URL('../../../public/fonts/CrestReportSans-' + v + '.ttf', import.meta.url)),
    ),
  );
  const regular = fonts[0]!,
    bold = fonts[1]!;
  const main = fontKit(regular),
    heavy = fontKit(bold);
  check('hasGlyphForCodePoint' in main && 'hasGlyphForCodePoint' in heavy);
  const safe = new Map<number, boolean>();
  const supported = (value: string) => {
    for (const c of value) {
      const cp = c.codePointAt(0)!;
      if (!safe.has(cp)) safe.set(cp, main.hasGlyphForCodePoint(cp) && heavy.hasGlyphForCodePoint(cp));
      if (!safe.get(cp)) return false;
    }
    return true;
  };
  const { from, through, asOf } = books.dates;
  const { root } = books;
  const { cutover, locked, periods } = summary.coverage;
  const scope = from + ' to ' + through + '   /   As of ' + asOf;
  const warning =
    (cutover ? 'Opening ' + cutover : 'No opening journal') +
    '   ·   ' +
    locked +
    '/' +
    periods +
    ' periods locked   ·   Coverage and reconciliation require review.';
  return {
    regular,
    bold,
    supported,
    scope,
    warning,
    generatedAt,
    business: summary.business,
    zone: root.timezone,
    observedAt: root.observedAt,
    exportId: root.exportJobId,
  };
}
export type PrintContext = Awaited<ReturnType<typeof printContext>>;

export async function writePdf(
  delivery: Delivery,
  context: PrintContext,
  path: string,
  title: string,
  landscape: boolean,
  draw: (report: ReturnType<typeof pageWriter>) => void | Promise<void>,
) {
  let pageCount = 0;
  await delivery.stream(path, async (stream) => {
    const doc = new PDFDocument({
      font: fileURLToPath(new URL('../../../public/fonts/CrestReportSans-Regular.ttf', import.meta.url)),
      size: 'LETTER',
      layout: landscape ? 'landscape' : 'portrait',
      margin: 0,
      autoFirstPage: false,
      info: {
        Title: title,
        Author: 'Crest Detailing',
        Creator: 'Crest OS',
        CreationDate: new Date(context.generatedAt),
      },
    });
    doc.registerFont('normal', context.regular);
    doc.registerFont('heavy', context.bold);
    doc.once('error', (err) => stream.destroy(err));
    doc.pipe(stream);
    try {
      const writer = pageWriter(doc, title, context);
      await draw(writer);
      pageCount = writer.pages();
      check(pageCount > 0);
      doc.end();
    } catch (error) {
      doc.destroy();
      throw error;
    }
  });
  return { path, title, pages: pageCount };
}
function pageWriter(doc: PDFKit.PDFDocument, title: string, context: PrintContext) {
  let pages = 0;
  const rectangle = (x: number, y: number, w: number, h: number, color: string) =>
    doc.rect(x, y, w, h).fill(color);
  type Align = 'left' | 'right';
  function label(
    raw: string,
    x: number,
    y: number,
    width: number,
    size = 10,
    color = ink,
    bold = false,
    align: Align = 'left',
    required = false,
  ) {
    let text = raw.replace(/\s+/g, ' ').trim();
    if (!context.supported(text)) {
      check(!required, 'HANDOFF_PRINT_GLYPH');
      text = '[see CSV]';
    }
    doc.font(bold ? 'heavy' : 'normal').fontSize(size);
    if (doc.widthOfString(text) > width) {
      if (required) {
        const small = ((width - 0.2) * size) / doc.widthOfString(text);
        check(small >= 6, 'HANDOFF_PRINT_WIDTH');
        doc.fontSize(small);
      } else {
        let low = 0,
          high = Math.min(text.length, 300);
        const characters = Array.from(text.slice(0, high));
        high = characters.length;
        while (low < high) {
          const mid = Math.ceil((low + high) / 2);
          if (doc.widthOfString(characters.slice(0, mid).join('') + '…') <= width) low = mid;
          else high = mid - 1;
        }
        text = characters.slice(0, low).join('') + '…';
      }
    }
    const xpos = align === 'right' ? x + width - doc.widthOfString(text) : x;
    doc.fillColor(color).text(text, xpos, y, { lineBreak: false });
  }
  function page(subtitle: string, control: string) {
    doc.addPage();
    pages++;
    const { width: w, height: h } = doc.page;
    const inner = w - 76;
    rectangle(0, 0, w, 4, accent);
    doc.image(logo, 38, 27, { width: 37, height: 37 });
    label(context.business, 86, 25, inner - 256, 11, accent, true);
    label(title, 86, 41, inner - 256, 19, ink, true);
    label('USD   /   ' + context.zone, w - 248, 25, 210, 9, muted, true, 'right', true);
    label('Period ' + context.scope, w - 278, 42, 240, 8.8, ink, false, 'right', true);
    label(subtitle, 38, 77, inner, 10, muted, true);
    rectangle(38, 98, inner, 23, palette.cream);
    label(control, 46, 103, inner - 16, 9.5, accent, true, 'left', true);
    rectangle(38, h - 73, inner, 0.7, '#CDD0D4');
    label(
      'Invoice-issued operating books   ·   ' + context.warning,
      38,
      h - 66,
      inner,
      8,
      ink,
      true,
      'left',
      true,
    );
    label(
      'Snapshot ' + context.observedAt + '   /   Created ' + context.generatedAt,
      38,
      h - 51,
      inner - 70,
      8,
      muted,
      false,
      'left',
      true,
    );
    label(
      'Source ' + context.exportId + '   ·   Row numbers refer to the accompanying CSV files.',
      38,
      h - 38,
      inner,
      8,
      muted,
      false,
      'left',
      true,
    );
    label('Page ' + pages, w - 104, h - 52, 66, 10, ink, true, 'right', true);
    return { width: inner, bottom: h - 80 };
  }
  return { label, page, rectangle, pages: () => pages };
}
export type Page = ReturnType<typeof pageWriter>;
