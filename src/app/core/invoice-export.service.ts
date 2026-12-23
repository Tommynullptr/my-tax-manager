import { Injectable } from '@angular/core';
import { Invoice } from './models';

@Injectable({ providedIn: 'root' })
export class InvoiceExportService {
  async downloadExcel(invoice: Invoice): Promise<void> {
    const XLSX = await import('xlsx');
    const sheetRows: (string | number | null)[][] = [
      ['FATTURA'],
      [],
      ['EMITTENTE', invoice.issuer.name],
      ['Indirizzo', invoice.issuer.address],
      ['Località', this.location(invoice.issuer)],
      ['Partita IVA', invoice.issuer.vatNumber],
      ['Codice fiscale', invoice.issuer.taxCode],
      [],
      ['CLIENTE', invoice.client.name],
      ['Indirizzo', invoice.client.address],
      ['Località', this.location(invoice.client)],
      ['Partita IVA', invoice.client.vatNumber],
      ['Codice fiscale', invoice.client.taxCode],
      [],
      ['DATA', this.dateLabel(invoice.date), 'NUMERO', invoice.number],
      [],
      ['DESCRIZIONE PRESTAZIONI', 'IMPORTO'],
      ...invoice.lines.map((line) => [line.description, this.money(line.amount)]),
      [],
      ['TOTALE', this.total(invoice)],
      [],
      ['NOTE', invoice.notes],
      ['IBAN', invoice.issuer.iban],
      ['INFORMAZIONI', invoice.footer],
    ];
    const sheet = XLSX.utils.aoa_to_sheet(sheetRows);
    sheet['!cols'] = [{ wch: 62 }, { wch: 22 }, { wch: 14 }, { wch: 20 }];
    sheet['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 3 } }];
    for (let row = 17; row < 17 + invoice.lines.length; row++) {
      const cell = sheet[XLSX.utils.encode_cell({ r: row, c: 1 })];
      if (cell) cell.z = '#,##0.00 [$€-it-IT]';
    }
    const totalCell = sheet[XLSX.utils.encode_cell({ r: 18 + invoice.lines.length, c: 1 })];
    if (totalCell) totalCell.z = '#,##0.00 [$€-it-IT]';

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, 'Fattura');
    XLSX.writeFile(workbook, this.fileName(invoice));
  }

  private total(invoice: Invoice): number {
    return (
      invoice.lines.reduce((sum, line) => sum + Math.round(this.money(line.amount) * 100), 0) / 100
    );
  }

  private money(value: number | null): number {
    return Math.round((Number(value) + Number.EPSILON) * 100) / 100 || 0;
  }

  private dateLabel(value: string): string {
    if (!value) return '';
    return new Intl.DateTimeFormat('it-IT', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }).format(new Date(`${value}T12:00:00`));
  }

  private location(place: Invoice['issuer'] | Invoice['client']): string {
    return [place.postalCode, place.city, place.province ? `(${place.province})` : '']
      .filter(Boolean)
      .join(' ');
  }

  private fileName(invoice: Invoice): string {
    const number = invoice.number.replace(/[^\w.-]+/g, '_');
    return `Fattura_${number}_${invoice.date}.xlsx`;
  }
}
