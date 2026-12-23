import { Injectable, signal } from '@angular/core';
import {
  Client,
  EMPTY_ISSUER,
  Invoice,
  IssuerProfile,
  LocalData,
  newId,
  TextSnippet,
} from './models';

const STORAGE_KEY = 'my-tax-manager.data.v1';

function emptyData(): LocalData {
  return {
    issuer: { ...EMPTY_ISSUER },
    clients: [],
    invoices: [],
    noteSnippets: [],
    footerSnippets: [],
  };
}

type SnippetKind = 'note' | 'footer';

@Injectable({ providedIn: 'root' })
export class LocalDataService {
  private readonly data = signal<LocalData>(this.readData());

  readonly issuer = signal(this.data().issuer);
  readonly clients = signal(this.data().clients);
  readonly invoices = signal(this.data().invoices);
  readonly noteSnippets = signal(this.data().noteSnippets ?? []);
  readonly footerSnippets = signal(this.data().footerSnippets ?? []);

  saveIssuer(issuer: IssuerProfile): void {
    this.persist({ ...this.data(), issuer: { ...issuer } });
  }

  saveClient(client: Client): void {
    const clients = this.data().clients;
    const next = clients.some((item) => item.id === client.id)
      ? clients.map((item) => (item.id === client.id ? { ...client } : item))
      : [...clients, { ...client }];
    this.persist({ ...this.data(), clients: next });
  }

  deleteClient(id: string): void {
    this.persist({
      ...this.data(),
      clients: this.data().clients.filter((client) => client.id !== id),
    });
  }

  saveInvoice(invoice: Invoice): void {
    const invoices = this.data().invoices;
    const next = invoices.some((item) => item.id === invoice.id)
      ? invoices.map((item) => (item.id === invoice.id ? structuredClone(invoice) : item))
      : [structuredClone(invoice), ...invoices];
    this.persist({ ...this.data(), invoices: next });
  }

  saveSnippet(kind: SnippetKind, snippet: TextSnippet): void {
    const key = kind === 'note' ? 'noteSnippets' : 'footerSnippets';
    const next = [...this.data()[key].filter((item) => item.id !== snippet.id), { ...snippet }];
    this.persist({ ...this.data(), [key]: next });
  }

  deleteSnippet(kind: SnippetKind, id: string): void {
    const key = kind === 'note' ? 'noteSnippets' : 'footerSnippets';
    this.persist({ ...this.data(), [key]: this.data()[key].filter((item) => item.id !== id) });
  }

  exportBackup(): LocalData {
    return structuredClone(this.data());
  }

  importBackup(data: LocalData): void {
    const previousDefaultFooter = (
      data.issuer as IssuerProfile & { defaultFooter?: string }
    ).defaultFooter?.trim();
    const footerSnippets = Array.isArray(data.footerSnippets) ? [...data.footerSnippets] : [];
    if (previousDefaultFooter && !footerSnippets.some((item) => item.text === previousDefaultFooter)) {
      footerSnippets.push({
        id: newId(),
        label: 'Footer precedente',
        text: previousDefaultFooter,
      });
    }
    const { defaultFooter: _removed, ...issuer } = data.issuer as IssuerProfile & {
      defaultFooter?: string;
    };
    this.persist({
      issuer: { ...EMPTY_ISSUER, ...issuer },
      clients: Array.isArray(data.clients) ? data.clients : [],
      invoices: Array.isArray(data.invoices) ? data.invoices : [],
      noteSnippets: Array.isArray(data.noteSnippets) ? data.noteSnippets : [],
      footerSnippets,
    });
  }

  private readData(): LocalData {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return emptyData();
      const savedData = JSON.parse(saved) as Partial<LocalData> & {
        issuer?: IssuerProfile & { defaultFooter?: string };
      };
      const savedIssuer = (savedData.issuer ?? EMPTY_ISSUER) as IssuerProfile & {
        defaultFooter?: string;
      };
      const { defaultFooter: previousDefaultFooter, ...issuer } = savedIssuer;
      const footerSnippets = Array.isArray(savedData.footerSnippets)
        ? [...savedData.footerSnippets]
        : [];
      if (
        previousDefaultFooter?.trim() &&
        !footerSnippets.some((item) => item.text === previousDefaultFooter.trim())
      ) {
        footerSnippets.push({
          id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-legacy-footer`,
          label: 'Footer precedente',
          text: previousDefaultFooter.trim(),
        });
      }
      return {
        ...emptyData(),
        ...savedData,
        issuer: { ...EMPTY_ISSUER, ...issuer },
        clients: Array.isArray(savedData.clients) ? savedData.clients : [],
        invoices: Array.isArray(savedData.invoices) ? savedData.invoices : [],
        noteSnippets: Array.isArray(savedData.noteSnippets) ? savedData.noteSnippets : [],
        footerSnippets,
      };
    } catch {
      return emptyData();
    }
  }

  private persist(data: LocalData): void {
    this.data.set(data);
    this.issuer.set(data.issuer);
    this.clients.set(data.clients);
    this.invoices.set(data.invoices);
    this.noteSnippets.set(data.noteSnippets);
    this.footerSnippets.set(data.footerSnippets);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // The app remains usable for the current session if browser storage is unavailable.
    }
  }
}
