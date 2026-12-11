import { BankFileExporterRegistry } from './bank-file-exporter';

describe('BankFileExporterRegistry', () => {
  const registry = new BankFileExporterRegistry();
  const sampleBatch = {
    batchCode: 'PB-2026-12-01',
    currency: 'LKR',
    paymentDateIso: '2026-12-25',
    items: [
      {
        payslipNumber: 'PR-2026-12-E001',
        employeeCode: 'E001',
        employeeName: 'Niro Perera',
        bankName: 'Commercial Bank',
        bankBranch: '001',
        accountHolderName: 'Niro Perera',
        maskedBankAccount: '****1234',
        routingOrSwiftCode: '7056',
        amount: 125000.5,
      },
    ],
  };

  it('exports CSV, SLIPS, and SEPA pain.001 formats', () => {
    const csv = registry.get('CSV')!.export(sampleBatch);
    expect(csv.filename).toBe('PB-2026-12-01.csv');
    expect(csv.content).toContain('PR-2026-12-E001');
    expect(csv.content).toContain('125000.50');

    const slips = registry.get('SLIPS')!.export(sampleBatch);
    expect(slips.filename).toBe('PB-2026-12-01-slips.txt');
    expect(slips.content).toContain('23|7056|001|Niro Perera|****1234|12500050|');

    const sepa = registry.get('SEPA')!.export(sampleBatch);
    expect(sepa.filename).toBe('PB-2026-12-01-sepa.xml');
    expect(sepa.content).toContain('<CtrlSum>125000.50</CtrlSum>');
    expect(sepa.content).toContain('<EndToEndId>PR-2026-12-E001</EndToEndId>');
  });
});
