import { Injectable } from '@angular/core';
import { invoke } from '@tauri-apps/api/core';

export interface Contact {
  id?: number;
  name: string;
  type: 'client' | 'supplier';
  tax_id?: string;
  email?: string;
  address?: string;
  ice?: string;
}

export interface Item {
  id?: number;
  sku: string;
  description?: string;
  price: number;
  tax_rate_id?: string;
  type: 'good' | 'service';
}

export interface Document {
  id?: number;
  type: 'quote' | 'invoice' | 'bl' | 'purchase_order' | 'receipt' | 'bill';
  contact_id: number;
  contact_name?: string;
  issue_date: string;
  due_date?: string;
  status: string;
  total_amount: number;
  is_avoir?: number;
  corrected_invoice_ref?: string;
  devis_ref?: string;
  bc_ref?: string;
  bl_ref?: string;
}

export interface DocumentLine {
  id?: number;
  document_id?: number;
  item_id: number;
  item_sku?: string;
  item_description?: string;
  description?: string;
  quantity: number;
  unit_price: number;
  discount: number;
  tax_amount: number;
}

export interface DocumentDetails {
  document: Document;
  lines: DocumentLine[];
}

export interface Account {
  id?: number;
  code: string;
  name: string;
  type: 'asset' | 'liability' | 'revenue' | 'expense';
}

export interface JournalEntry {
  id?: number;
  date: string;
  description?: string;
  reference_document_id?: number;
  lines?: JournalLine[];
}

export interface JournalLine {
  id?: number;
  journal_entry_id?: number;
  account_id: number;
  account_code?: string;
  account_name?: string;
  debit_amount: number;
  credit_amount: number;
}

@Injectable({
  providedIn: 'root',
})
export class DbService {
  constructor() {}

  // --- Contacts ---
  async getContacts(): Promise<Contact[]> {
    return invoke<Contact[]>('db_get_contacts');
  }

  async createContact(contact: Contact): Promise<Contact> {
    return invoke<Contact>('db_create_contact', { contact });
  }

  async updateContact(contact: Contact): Promise<void> {
    return invoke<void>('db_update_contact', { contact });
  }

  async deleteContact(id: number): Promise<void> {
    return invoke<void>('db_delete_contact', { id });
  }

  // --- Items ---
  async getItems(): Promise<Item[]> {
    return invoke<Item[]>('db_get_items');
  }

  async createItem(item: Item): Promise<Item> {
    return invoke<Item>('db_create_item', { item });
  }

  async updateItem(item: Item): Promise<void> {
    return invoke<void>('db_update_item', { item });
  }

  async deleteItem(id: number): Promise<void> {
    return invoke<void>('db_delete_item', { id });
  }

  // --- Documents ---
  async getDocuments(docType?: 'quote' | 'invoice' | 'bl' | 'purchase_order' | 'receipt' | 'bill'): Promise<Document[]> {
    return invoke<Document[]>('db_get_documents', { doc_type: docType });
  }

  async getDocumentDetails(id: number): Promise<DocumentDetails> {
    return invoke<DocumentDetails>('db_get_document_details', { id });
  }

  async createDocument(document: Document, lines: DocumentLine[]): Promise<Document> {
    return invoke<Document>('db_create_document', { document, lines });
  }

  async updateDocumentStatus(id: number, status: string): Promise<void> {
    return invoke<void>('db_update_document_status', { id, status });
  }

  async deleteDocument(id: number): Promise<void> {
    return invoke<void>('db_delete_document', { id });
  }

  // --- Accounts ---
  async getAccounts(): Promise<Account[]> {
    return invoke<Account[]>('db_get_accounts');
  }

  async createAccount(account: Account): Promise<Account> {
    return invoke<Account>('db_create_account', { account });
  }

  // --- Journal Entries ---
  async getJournalEntries(): Promise<JournalEntry[]> {
    return invoke<JournalEntry[]>('db_get_journal_entries');
  }

  async createJournalEntry(entry: JournalEntry, lines: JournalLine[]): Promise<JournalEntry> {
    return invoke<JournalEntry>('db_create_journal_entry', { entry, lines });
  }
}
