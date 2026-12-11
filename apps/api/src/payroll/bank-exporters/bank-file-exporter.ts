export interface BankBatchExportItem {
  payslipNumber: string;
  employeeCode: string | null;
  employeeName: string;
  bankName: string | null;
  bankBranch: string | null;
  accountHolderName: string | null;
  maskedBankAccount: string | null;
  routingOrSwiftCode: string | null;
  amount: number;
}

export interface BankBatchExportInput {
  batchCode: string;
  currency: string;
  paymentDateIso: string;
  items: BankBatchExportItem[];
}

export interface BankFileExportOutput {
  format: string;
  filename: string;
  mimeType: string;
  content: string;
}

export interface BankFileExporter {
  readonly formatKey: string;
  export(batch: BankBatchExportInput): BankFileExportOutput;
}

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class GenericCsvBankExporter implements BankFileExporter {
  readonly formatKey = 'CSV';

  export(batch: BankBatchExportInput): BankFileExportOutput {
    const header = [
      'PayslipNumber',
      'EmployeeCode',
      'EmployeeName',
      'BankName',
      'BankBranch',
      'AccountHolder',
      'MaskedAccount',
      `Amount${batch.currency}`,
    ].join(',');

    const rows = batch.items.map((item) =>
      [
        item.payslipNumber,
        item.employeeCode ?? '',
        csvCell(item.employeeName),
        csvCell(item.bankName ?? ''),
        csvCell(item.bankBranch ?? ''),
        csvCell(item.accountHolderName ?? item.employeeName),
        item.maskedBankAccount ?? '',
        item.amount.toFixed(2),
      ].join(','),
    );

    return {
      format: this.formatKey,
      filename: `${batch.batchCode}.csv`,
      mimeType: 'text/csv',
      content: [header, ...rows].join('\n'),
    };
  }
}

/**
 * Sri Lanka Interbank Payment System (SLIPS) tabular transfer export.
 */
export class SlipsBankExporter implements BankFileExporter {
  readonly formatKey = 'SLIPS';

  export(batch: BankBatchExportInput): BankFileExportOutput {
    const header = [
      'TXN_CODE',
      'BANK_CODE',
      'BRANCH_CODE',
      'BENEFICIARY_NAME',
      'ACCOUNT_NO',
      'AMOUNT_CENTS',
      'PARTICULARS',
      'VALUE_DATE',
    ].join('|');

    const rows = batch.items.map((item) => {
      const cents = Math.round(item.amount * 100);
      return [
        '23', // Salary credit
        (item.routingOrSwiftCode ?? '0000').slice(0, 4),
        (item.bankBranch ?? '000').slice(0, 3),
        (item.accountHolderName ?? item.employeeName).slice(0, 40),
        item.maskedBankAccount ?? '',
        String(cents),
        item.payslipNumber.slice(0, 15),
        batch.paymentDateIso.replace(/-/g, ''),
      ].join('|');
    });

    return {
      format: this.formatKey,
      filename: `${batch.batchCode}-slips.txt`,
      mimeType: 'text/plain',
      content: [header, ...rows].join('\n'),
    };
  }
}

/**
 * SEPA ISO 20022 pain.001.001.03 XML Credit Transfer export.
 */
export class SepaPain001BankExporter implements BankFileExporter {
  readonly formatKey = 'SEPA';

  export(batch: BankBatchExportInput): BankFileExportOutput {
    const total = batch.items.reduce((sum, i) => sum + i.amount, 0).toFixed(2);
    const txs = batch.items
      .map(
        (item) => `      <CdtTrfTxInf>
        <PmtId><EndToEndId>${xmlEscape(item.payslipNumber)}</EndToEndId></PmtId>
        <Amt><InstdAmt Ccy="${xmlEscape(batch.currency)}">${item.amount.toFixed(2)}</InstdAmt></Amt>
        <CdtrAgt><FinInstnId><BIC>${xmlEscape(item.routingOrSwiftCode ?? 'NOTPROVIDED')}</BIC></FinInstnId></CdtrAgt>
        <Cdtr><Nm>${xmlEscape(item.accountHolderName ?? item.employeeName)}</Nm></Cdtr>
        <CdtrAcct><Id><IBAN>${xmlEscape(item.maskedBankAccount ?? 'NOTPROVIDED')}</IBAN></Id></CdtrAcct>
      </CdtTrfTxInf>`,
      )
      .join('\n');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pain.001.001.03">
  <CstmrCdtTrfInitn>
    <GrpHdr>
      <MsgId>${xmlEscape(batch.batchCode)}</MsgId>
      <CreDtTm>${new Date().toISOString()}</CreDtTm>
      <NbOfTxs>${batch.items.length}</NbOfTxs>
      <CtrlSum>${total}</CtrlSum>
    </GrpHdr>
    <PmtInf>
      <PmtInfId>${xmlEscape(batch.batchCode)}</PmtInfId>
      <PmtMtd>TRF</PmtMtd>
      <ReqdExctnDt>${xmlEscape(batch.paymentDateIso)}</ReqdExctnDt>
${txs}
    </PmtInf>
  </CstmrCdtTrfInitn>
</Document>`;

    return {
      format: this.formatKey,
      filename: `${batch.batchCode}-sepa.xml`,
      mimeType: 'application/xml',
      content: xml,
    };
  }
}

export class BankFileExporterRegistry {
  private readonly exporters = new Map<string, BankFileExporter>();

  constructor() {
    this.register(new GenericCsvBankExporter());
    this.register(new SlipsBankExporter());
    this.register(new SepaPain001BankExporter());
  }

  register(exporter: BankFileExporter): void {
    this.exporters.set(exporter.formatKey.toUpperCase(), exporter);
  }

  get(format: string): BankFileExporter | undefined {
    return this.exporters.get(format.toUpperCase());
  }

  listFormats(): string[] {
    return Array.from(this.exporters.keys());
  }
}
