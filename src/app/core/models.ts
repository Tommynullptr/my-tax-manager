export interface IssuerProfile {
  name: string;
  address: string;
  postalCode: string;
  city: string;
  province: string;
  vatNumber: string;
  taxCode: string;
  iban: string;
}

export interface Client {
  id: string;
  name: string;
  address: string;
  postalCode: string;
  city: string;
  province: string;
  vatNumber: string;
  taxCode: string;
}

export interface InvoiceLine {
  id: string;
  description: string;
  amount: number | null;
}

export interface TextSnippet {
  id: string;
  label: string;
  text: string;
}

export interface Invoice {
  id: string;
  number: string;
  date: string;
  issuer: IssuerProfile;
  client: Client;
  lines: InvoiceLine[];
  notes: string;
  footer: string;
  updatedAt: string;
}

export interface LocalData {
  issuer: IssuerProfile;
  clients: Client[];
  invoices: Invoice[];
  noteSnippets: TextSnippet[];
  footerSnippets: TextSnippet[];
}

export const EMPTY_ISSUER: IssuerProfile = {
  name: '',
  address: '',
  postalCode: '',
  city: '',
  province: '',
  vatNumber: '',
  taxCode: '',
  iban: '',
};

export function newId(): string {
  return (
    globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`
  );
}
