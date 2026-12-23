import { Component, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LocalDataService } from './core/local-data.service';
import { InvoiceExportService } from './core/invoice-export.service';
import {
  Client,
  EMPTY_ISSUER,
  Invoice,
  IssuerProfile,
  LocalData,
  newId,
  TextSnippet,
} from './core/models';

type Section = 'overview' | 'invoices' | 'clients' | 'settings' | 'editor';

@Component({
  imports: [FormsModule],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  protected readonly section = signal<Section>('overview');
  protected get invoices() {
    return this.store.invoices;
  }

  protected get clients() {
    return this.store.clients;
  }

  protected get issuer() {
    return this.store.issuer;
  }
  protected get noteSnippets() {
    return this.store.noteSnippets;
  }

  protected get footerSnippets() {
    return this.store.footerSnippets;
  }
  protected readonly totalInvoiced = computed(() =>
    this.invoices().reduce((sum, invoice) => sum + this.invoiceTotal(invoice), 0),
  );

  protected draft: Invoice = this.blankInvoice();
  protected selectedClientId = '';
  protected selectedNoteSnippetId = '';
  protected selectedFooterSnippetId = '';
  protected showNewClient = false;
  private readonly noticeState = signal('');
  private noticeTimer: ReturnType<typeof setTimeout> | undefined;
  protected issuerDraft: IssuerProfile = { ...EMPTY_ISSUER };
  protected clientDraft: Client = this.blankClient();

  protected get notice(): string {
    return this.noticeState();
  }

  protected set notice(message: string) {
    this.noticeState.set(message);
    if (this.noticeTimer !== undefined) clearTimeout(this.noticeTimer);
    this.noticeTimer = message
      ? setTimeout(() => {
          this.noticeState.set('');
          this.noticeTimer = undefined;
        }, 5000)
      : undefined;
  }

  constructor(
    private readonly store: LocalDataService,
    private readonly invoiceExporter: InvoiceExportService,
  ) {
    this.issuerDraft = { ...this.issuer() };
  }

  protected navigate(section: Section): void {
    this.notice = '';
    this.section.set(section);
    if (section === 'settings') this.issuerDraft = { ...this.issuer() };
  }

  protected startNewInvoice(): void {
    this.draft = this.blankInvoice();
    this.draft.number = String(this.nextInvoiceNumber());
    this.draft.issuer = { ...this.issuer() };
    this.selectedClientId = '';
    this.selectedNoteSnippetId = '';
    this.selectedFooterSnippetId = '';
    this.showNewClient = false;
    this.notice = '';
    this.section.set('editor');
  }

  protected editInvoice(invoice: Invoice): void {
    this.draft = structuredClone(invoice);
    this.selectedNoteSnippetId = '';
    this.selectedFooterSnippetId = '';
    this.selectedClientId =
      this.clients().find((client) => client.id === invoice.client.id)?.id ?? '';
    this.notice = '';
    this.section.set('editor');
  }

  protected addLine(): void {
    this.draft.lines = [...this.draft.lines, { id: newId(), description: '', amount: null }];
  }

  protected removeLine(id: string): void {
    if (this.draft.lines.length > 1) {
      this.draft.lines = this.draft.lines.filter((line) => line.id !== id);
    }
  }

  protected get draftTotal(): number {
    return (
      this.draft.lines.reduce((sum, line) => sum + Math.round(this.money(line.amount) * 100), 0) /
      100
    );
  }

  protected isSavedDraft(): boolean {
    return this.invoices().some((invoice) => invoice.id === this.draft.id);
  }

  protected onClientSelected(id: string): void {
    this.selectedClientId = id;
    const client = this.clients().find((item) => item.id === id);
    if (client) this.draft.client = { ...client };
  }

  protected onSnippetSelected(kind: 'note' | 'footer', id: string): void {
    const snippets = kind === 'note' ? this.noteSnippets() : this.footerSnippets();
    const snippet = snippets.find((item) => item.id === id);
    if (kind === 'note') {
      this.selectedNoteSnippetId = id;
      if (snippet) this.draft.notes = snippet.text;
    } else {
      this.selectedFooterSnippetId = id;
      if (snippet) this.draft.footer = snippet.text;
    }
  }

  protected saveSnippet(kind: 'note' | 'footer'): void {
    const text = kind === 'note' ? this.draft.notes.trim() : this.draft.footer.trim();
    if (!text) {
      this.notice = 'Inserisci un testo prima di salvarlo tra quelli riutilizzabili.';
      return;
    }
    const label = window.prompt('Nome per questo testo riutilizzabile:')?.trim();
    if (!label) return;
    const snippet: TextSnippet = { id: newId(), label, text };
    this.store.saveSnippet(kind, snippet);
    if (kind === 'note') this.selectedNoteSnippetId = snippet.id;
    else this.selectedFooterSnippetId = snippet.id;
    this.notice = 'Testo salvato tra quelli riutilizzabili.';
  }

  protected deleteSnippet(kind: 'note' | 'footer'): void {
    const id = kind === 'note' ? this.selectedNoteSnippetId : this.selectedFooterSnippetId;
    if (!id || !window.confirm('Vuoi rimuovere questo testo riutilizzabile?')) return;
    this.store.deleteSnippet(kind, id);
    if (kind === 'note') this.selectedNoteSnippetId = '';
    else this.selectedFooterSnippetId = '';
    this.notice = 'Testo riutilizzabile rimosso.';
  }

  protected openClientForm(): void {
    this.clientDraft = this.blankClient();
    this.showNewClient = true;
  }

  protected saveClientFromInvoice(): void {
    if (!this.clientDraft.name.trim()) return;
    if (!this.clientDraft.id) this.clientDraft.id = newId();
    this.store.saveClient(this.clientDraft);
    this.draft.client = { ...this.clientDraft };
    this.selectedClientId = this.clientDraft.id;
    this.showNewClient = false;
    this.notice = 'Cliente aggiunto alla rubrica.';
  }

  protected saveInvoice(): void {
    if (
      !this.draft.number.trim() ||
      !this.draft.date ||
      !this.draft.issuer.name.trim() ||
      !this.draft.client.name.trim()
    ) {
      this.notice = 'Completa il nome dell’emittente, il cliente, il numero e la data.';
      return;
    }
    if (
      this.draft.lines.some(
        (line) =>
          !line.description.trim() ||
          line.amount === null ||
          !Number.isFinite(Number(line.amount)) ||
          this.money(line.amount) < 0,
      )
    ) {
      this.notice = 'Completa la descrizione e inserisci un importo valido per ogni riga.';
      return;
    }
    this.draft.issuer = { ...this.issuer() };
    this.draft.updatedAt = new Date().toISOString();
    this.store.saveInvoice(this.draft);
    this.notice = `Fattura ${this.draft.number} salvata in questo browser.`;
    this.section.set('invoices');
  }

  protected saveIssuer(): void {
    this.store.saveIssuer(this.issuerDraft);
    this.draft.issuer = { ...this.issuerDraft };
    this.notice = 'Dati del mittente salvati in questo browser.';
  }

  protected addClient(): void {
    if (!this.clientDraft.name.trim()) {
      this.notice = 'Inserisci almeno il nome del cliente.';
      return;
    }
    this.clientDraft.id ||= newId();
    this.store.saveClient(this.clientDraft);
    this.clientDraft = this.blankClient();
    this.notice = 'Cliente aggiunto alla rubrica.';
  }

  protected editClient(client: Client): void {
    this.clientDraft = { ...client };
    this.section.set('clients');
    this.notice = 'Modifica i dati e salva il cliente.';
    setTimeout(() => document.getElementById('client-name')?.focus(), 0);
  }

  protected removeClient(client: Client): void {
    this.store.deleteClient(client.id);
    this.notice =
      'Cliente rimosso dalla rubrica. Le fatture già salvate conservano i dati originali.';
  }

  protected downloadExcel(invoice: Invoice): void {
    void this.invoiceExporter.downloadExcel(invoice).catch(() => {
      this.notice = 'Non è stato possibile generare il file Excel.';
    });
  }

  protected printInvoice(): void {
    setTimeout(() => window.print(), 50);
  }

  protected exportBackup(): void {
    const blob = new Blob([JSON.stringify(this.store.exportBackup(), null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `backup-mytaxmanager-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    this.notice = 'Backup scaricato sul dispositivo.';
  }

  protected importBackup(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (
      !window.confirm('Il ripristino sostituirà i dati salvati in questo browser. Vuoi continuare?')
    ) {
      input.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as LocalData;
        if (!Array.isArray(parsed.clients) || !Array.isArray(parsed.invoices) || !parsed.issuer) {
          throw new Error('Formato non valido');
        }
        this.store.importBackup(parsed);
        this.selectedNoteSnippetId = '';
        this.selectedFooterSnippetId = '';
        this.issuerDraft = { ...this.issuer() };
        this.notice = 'Backup ripristinato nel browser.';
      } catch {
        this.notice = 'Il file selezionato non è un backup MyTaxManager valido.';
      } finally {
        input.value = '';
      }
    };
    reader.readAsText(file);
  }

  protected invoiceTotal(invoice: Invoice): number {
    return (
      invoice.lines.reduce((sum, line) => sum + Math.round(this.money(line.amount) * 100), 0) / 100
    );
  }

  protected currency(value: number): string {
    return new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(value);
  }

  protected dateLabel(value: string): string {
    if (!value) return '';
    return new Intl.DateTimeFormat('it-IT', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }).format(new Date(`${value}T12:00:00`));
  }

  protected location(place: Pick<IssuerProfile, 'postalCode' | 'city' | 'province'>): string {
    return [place.postalCode, place.city, place.province ? `(${place.province})` : '']
      .filter(Boolean)
      .join(' ');
  }

  protected trackById(_index: number, item: { id: string }): string {
    return item.id;
  }

  private money(value: number | null): number {
    return Math.round((Number(value) + Number.EPSILON) * 100) / 100 || 0;
  }

  private nextInvoiceNumber(): number {
    const max = this.invoices().reduce((current, invoice) => {
      const value = Number.parseInt(invoice.number, 10);
      return Number.isFinite(value) ? Math.max(current, value) : current;
    }, 0);
    return max + 1;
  }

  private blankInvoice(): Invoice {
    return {
      id: newId(),
      number: '',
      date: this.localDate(),
      issuer: { ...EMPTY_ISSUER },
      client: this.blankClient(),
      lines: [{ id: newId(), description: '', amount: null }],
      notes: '',
      footer: '',
      updatedAt: new Date().toISOString(),
    };
  }

  private blankClient(): Client {
    return {
      id: '',
      name: '',
      address: '',
      postalCode: '',
      city: '',
      province: '',
      vatNumber: '',
      taxCode: '',
    };
  }

  private localDate(): string {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${now.getFullYear()}-${month}-${day}`;
  }
}
