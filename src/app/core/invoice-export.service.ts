import { Injectable } from '@angular/core';
import { Invoice } from './models';

@Injectable({ providedIn: 'root' })
export class InvoiceExportService {
  async downloadExcel(invoice: Invoice): Promise<void> {
    const workbook = await this.buildWorkbook(invoice);
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([new Uint8Array(buffer)], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = this.fileName(invoice);
    link.click();
    URL.revokeObjectURL(url);
  }

  private async buildWorkbook(invoice: Invoice): Promise<import('exceljs').Workbook> {
    const ExcelJS = (await import('exceljs')).default;
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Fattura', {
      pageSetup: {
        paperSize: 9,
        orientation: 'portrait',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
        horizontalDpi: 300,
        verticalDpi: 300,
        margins: { left: 0.3, right: 0.3, top: 0.45, bottom: 0.45, header: 0.2, footer: 0.2 },
      },
    });

    worksheet.columns = [
      { width: 13 },
      { width: 16 },
      { width: 16 },
      { width: 12 },
      { width: 22 },
      { width: 10 },
      { width: 20 },
    ];
    worksheet.views = [{ showGridLines: false }];

    const palette = {
      text: 'FF242B35',
      muted: 'FF667085',
      border: 'FFB8C0CC',
      lightBorder: 'FFD9DEE7',
      section: 'FFF1F3F6',
    };
    const thinBorder = {
      top: { style: 'thin' as const, color: { argb: palette.lightBorder } },
      left: { style: 'thin' as const, color: { argb: palette.lightBorder } },
      bottom: { style: 'thin' as const, color: { argb: palette.lightBorder } },
      right: { style: 'thin' as const, color: { argb: palette.lightBorder } },
    };
    const sectionFill = {
      type: 'pattern' as const,
      pattern: 'solid' as const,
      fgColor: { argb: palette.section },
    };

    const setRange = (
      range: string,
      value: string | number,
      style: {
        font?: { bold?: boolean; size?: number; color?: string };
        alignment?: {
          horizontal?: 'left' | 'center' | 'right';
          vertical?: 'top' | 'middle';
          wrapText?: boolean;
        };
        border?: Partial<
          Record<
            'top' | 'left' | 'bottom' | 'right',
            { style: 'thin' | 'double'; color: { argb: string } }
          >
        >;
        fill?: { type: 'pattern'; pattern: 'solid'; fgColor: { argb: string } };
        numFmt?: string;
      } = {},
    ): void => {
      const [startAddress, endAddress = startAddress] = range.split(':');
      if (startAddress !== endAddress) worksheet.mergeCells(range);
      const start = worksheet.getCell(startAddress);
      start.value = value;
      start.font = {
        name: 'Calibri',
        size: style.font?.size ?? 10,
        bold: style.font?.bold ?? false,
        color: { argb: style.font?.color ?? palette.text },
      };
      start.alignment = { vertical: 'middle', wrapText: true, ...style.alignment };
      if (style.border) start.border = style.border;
      if (style.fill) start.fill = style.fill;
      if (style.numFmt) start.numFmt = style.numFmt;
      return;
    };

    const labelStyle = {
      font: { size: 9, color: palette.muted },
      alignment: { vertical: 'middle' as const },
    };
    const partyValueStyle = {
      font: { size: 10 },
      alignment: { vertical: 'middle' as const, wrapText: true },
    };
    const sectionStyle = {
      font: { size: 10, bold: true },
      alignment: { horizontal: 'left' as const, vertical: 'middle' as const },
      border: thinBorder,
      fill: sectionFill,
    };

    setRange('A1:G1', 'FATTURA', {
      font: { size: 28, bold: true },
      alignment: { horizontal: 'left', vertical: 'middle' },
    });
    worksheet.getRow(1).height = 42;
    worksheet.getRow(2).height = 12;

    setRange('A3:C3', invoice.issuer.name, {
      font: { size: 14, bold: true },
      alignment: { vertical: 'middle', wrapText: true },
    });
    setRange('E3:G3', 'CLIENTE', sectionStyle);
    worksheet.getRow(3).height = 28;

    const issuerFields: Array<[number, string, string]> = [
      [4, 'Indirizzo', invoice.issuer.address],
      [5, 'Località', this.location(invoice.issuer)],
      [6, 'Partita IVA', invoice.issuer.vatNumber],
      [7, 'Codice fiscale', invoice.issuer.taxCode],
      [8, 'IBAN', invoice.issuer.iban],
    ];
    const clientFields: Array<[number, string, string]> = [
      [4, 'Ragione sociale', invoice.client.name],
      [5, 'Indirizzo', invoice.client.address],
      [6, 'Località', this.location(invoice.client)],
      [7, 'Partita IVA', invoice.client.vatNumber],
      [8, 'Codice fiscale', invoice.client.taxCode],
    ];
    for (const [row, label, value] of issuerFields) {
      setRange(`A${row}:A${row}`, label, labelStyle);
      setRange(`B${row}:C${row}`, value, partyValueStyle);
    }
    for (const [row, label, value] of clientFields) {
      setRange(`E${row}:E${row}`, label, labelStyle);
      setRange(`F${row}:G${row}`, value, partyValueStyle);
    }

    worksheet.getRow(9).height = 10;
    setRange('A10:A10', 'DATA', { font: { size: 9, bold: true, color: palette.muted } });
    setRange('B10:C10', this.dateLabel(invoice.date), {
      font: { size: 12, bold: true },
      alignment: { vertical: 'middle' },
    });
    setRange('E10:E10', 'NUMERO', { font: { size: 9, bold: true, color: palette.muted } });
    setRange('F10:G10', invoice.number, {
      font: { size: 12, bold: true },
      alignment: { vertical: 'middle' },
    });
    worksheet.getRow(10).height = 26;

    worksheet.getRow(11).height = 10;
    worksheet.getRow(12).height = 10;
    setRange('A13:D13', 'DESCRIZIONE PRESTAZIONI', sectionStyle);
    setRange('E13:G13', 'IMPORTO', {
      ...sectionStyle,
      alignment: { horizontal: 'right', vertical: 'middle' },
    });
    worksheet.getRow(13).height = 24;

    const firstLineRow = 14;
    const visibleLineCount = Math.max(invoice.lines.length, 6);
    for (let index = 0; index < visibleLineCount; index++) {
      const row = firstLineRow + index;
      const line = invoice.lines[index];
      const description = line?.description ?? '';
      const lineAmount = line ? this.money(line.amount) : '';
      setRange(`A${row}:D${row}`, description, {
        alignment: { vertical: 'middle', wrapText: true },
        border: thinBorder,
      });
      setRange(`E${row}:G${row}`, lineAmount, {
        alignment: { horizontal: 'right', vertical: 'middle' },
        border: thinBorder,
        numFmt: '#,##0.00 [$€-it-IT]',
      });
      worksheet.getRow(row).height = Math.max(22, this.estimatedHeight(description, 58));
    }

    const totalRow = firstLineRow + visibleLineCount;
    setRange(`A${totalRow}:D${totalRow}`, 'TOTALE', {
      font: { size: 11, bold: true },
      alignment: { horizontal: 'right', vertical: 'middle' },
      border: {
        top: { style: 'double', color: { argb: palette.border } },
        bottom: { style: 'thin', color: { argb: palette.border } },
      },
    });
    setRange(`E${totalRow}:G${totalRow}`, this.total(invoice), {
      font: { size: 12, bold: true },
      alignment: { horizontal: 'right', vertical: 'middle' },
      border: {
        top: { style: 'double', color: { argb: palette.border } },
        bottom: { style: 'thin', color: { argb: palette.border } },
      },
      numFmt: '#,##0.00 [$€-it-IT]',
    });
    worksheet.getRow(totalRow).height = 28;

    let nextRow = totalRow + 2;
    if (invoice.notes.trim()) {
      setRange(`A${nextRow}:G${nextRow}`, 'NOTE', sectionStyle);
      worksheet.getRow(nextRow).height = 22;
      nextRow++;
      setRange(`A${nextRow}:G${nextRow}`, invoice.notes, {
        alignment: { vertical: 'top', wrapText: true },
        border: thinBorder,
      });
      worksheet.getRow(nextRow).height = this.estimatedHeight(invoice.notes, 92);
      nextRow += 2;
    }
    if (invoice.footer.trim()) {
      setRange(`A${nextRow}:G${nextRow}`, 'INFORMAZIONI AGGIUNTIVE', sectionStyle);
      worksheet.getRow(nextRow).height = 22;
      nextRow++;
      setRange(`A${nextRow}:G${nextRow}`, invoice.footer, {
        alignment: { vertical: 'top', wrapText: true },
        border: thinBorder,
      });
      worksheet.getRow(nextRow).height = this.estimatedHeight(invoice.footer, 92);
      nextRow++;
    }

    worksheet.pageSetup.printArea = `A1:G${nextRow}`;
    return workbook;
  }

  private total(invoice: Invoice): number {
    return (
      invoice.lines.reduce((sum, line) => sum + Math.round(this.money(line.amount) * 100), 0) / 100
    );
  }

  private money(value: number | null): number {
    return Math.round((Number(value) + Number.EPSILON) * 100) / 100 || 0;
  }

  private estimatedHeight(value: string, charactersPerLine: number): number {
    const lineCount = value
      .split('\n')
      .reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / charactersPerLine)), 0);
    return Math.max(22, lineCount * 16);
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
