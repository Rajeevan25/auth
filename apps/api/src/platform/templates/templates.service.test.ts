import { TemplatesService } from '../templates/templates.service';
import { BasicPdfRenderer } from '../templates/pdf-renderer';

describe('TemplatesService & BasicPdfRenderer', () => {
  it('escapes HTML variables in Handlebars rendering to prevent XSS', () => {
    const svc = new TemplatesService({} as never, {} as never, {} as never);
    const out = svc.renderHtml('<p>Hello {{name}}</p>', {
      name: '<script>alert(1)</script>',
    });
    expect(out).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(out).not.toContain('<script>');
  });

  it('renders a valid PDF 1.4 buffer from HTML', async () => {
    const renderer = new BasicPdfRenderer();
    const buf = await renderer.renderHtmlToPdf('<h1>Promotion Letter</h1><p>Effective 2026-12-08</p>', {
      headerText: 'ACME Corp',
      footerText: 'Confidential',
    });
    expect(buf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(buf.toString('ascii')).toContain('%%EOF');
  });
});
