export interface PdfRenderOptions {
  title?: string;
  headerText?: string;
  footerText?: string;
}

export interface PdfRenderer {
  renderHtmlToPdf(html: string, options?: PdfRenderOptions): Promise<Buffer>;
}

/**
 * Zero-dependency deterministic PDF 1.4 generator that converts rendered HTML
 * into clean, readable multi-page A4 PDF documents using standard Type1 Helvetica.
 * Can be swapped for Playwright/Chromium behind the `PdfRenderer` interface later.
 */
export class BasicPdfRenderer implements PdfRenderer {
  private htmlToLines(html: string): string[] {
    const withBreaks = html
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<(h[1-6]|p|div|li|tr|br\s*\/?)[^>]*>/gi, '\n')
      .replace(/<\/(h[1-6]|p|div|li|tr|table)>/gi, '\n')
      .replace(/<td[^>]*>/gi, '  ')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");

    const rawLines = withBreaks
      .split(/\r?\n/)
      .map((l) => l.replace(/\s+/g, ' ').trim());

    const wrapped: string[] = [];
    const maxLen = 88;
    for (const line of rawLines) {
      if (!line) {
        if (wrapped.length > 0 && wrapped[wrapped.length - 1] !== '') {
          wrapped.push('');
        }
        continue;
      }
      let remaining = line;
      while (remaining.length > maxLen) {
        let cut = remaining.lastIndexOf(' ', maxLen);
        if (cut <= 0) cut = maxLen;
        wrapped.push(remaining.slice(0, cut));
        remaining = remaining.slice(cut).trimStart();
      }
      if (remaining) wrapped.push(remaining);
    }
    return wrapped;
  }

  private escapePdfText(text: string): string {
    return text
      .replace(/[^\x20-\x7E]/g, '?')
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');
  }

  async renderHtmlToPdf(html: string, options?: PdfRenderOptions): Promise<Buffer> {
    const lines = this.htmlToLines(html);
    if (options?.headerText) {
      lines.unshift(options.headerText, '--------------------------------------------------------------------------------');
    }
    if (options?.footerText) {
      lines.push('', '--------------------------------------------------------------------------------', options.footerText);
    }

    const linesPerPage = 48;
    const pages: string[][] = [];
    for (let i = 0; i < lines.length; i += linesPerPage) {
      pages.push(lines.slice(i, i + linesPerPage));
    }
    if (pages.length === 0) pages.push(['(Empty Document)']);

    // Build PDF objects: 1=Catalog, 2=Pages, 3=Font, then per-page [PageObj, ContentObj]
    const objects: string[] = [];
    const pageObjectIds: number[] = [];

    // Placeholders for 1, 2, 3
    objects.push('');
    objects.push('');
    objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');

    for (const pageLines of pages) {
      const pageObjId = objects.length + 1;
      const contentObjId = objects.length + 2;
      pageObjectIds.push(pageObjId);

      const streamLines = [
        'BT',
        '/F1 10 Tf',
        '50 780 Td',
        '14 TL',
      ];
      for (let i = 0; i < pageLines.length; i++) {
        const escaped = this.escapePdfText(pageLines[i]);
        if (i === 0) {
          streamLines.push(`(${escaped}) Tj`);
        } else {
          streamLines.push(`T* (${escaped}) Tj`);
        }
      }
      streamLines.push('ET');
      const streamContent = streamLines.join('\n');

      objects.push(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentObjId} 0 R >>`,
      );
      objects.push(
        `<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}\nendstream`,
      );
    }

    objects[0] = '<< /Type /Catalog /Pages 2 0 R >>';
    objects[1] = `<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjectIds.length} >>`;

    const chunks: string[] = ['%PDF-1.4\n'];
    const offsets: number[] = [0];
    let byteOffset = Buffer.byteLength(chunks[0], 'utf8');

    for (let i = 0; i < objects.length; i++) {
      const objStr = `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
      offsets.push(byteOffset);
      chunks.push(objStr);
      byteOffset += Buffer.byteLength(objStr, 'utf8');
    }

    const xrefOffset = byteOffset;
    const xrefLines = [
      `xref`,
      `0 ${objects.length + 1}`,
      `0000000000 65535 f `,
      ...offsets.slice(1).map((off) => `${String(off).padStart(10, '0')} 00000 n `),
      `trailer`,
      `<< /Size ${objects.length + 1} /Root 1 0 R >>`,
      `startxref`,
      `${xrefOffset}`,
      `%%EOF\n`,
    ];
    chunks.push(xrefLines.join('\n'));

    return Buffer.from(chunks.join(''), 'utf8');
  }
}
