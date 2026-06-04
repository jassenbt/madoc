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
  unit?: string;
}

export interface SalesTrendPoint {
  date: string;
  revenue: number;
  quantity: number;
}

export interface ItemKpis {
  total_revenue: number;
  total_quantity_sold: number;
  last_sale_date: string | null;
  last_sale_amount: number;
  last_sale_customer: string | null;
  sales_trend: SalesTrendPoint[];
}

export interface ContactTrendPoint {
  date: string;
  amount: number;
}

export interface ContactKpis {
  total_billed: number;
  total_unpaid: number;
  document_count: number;
  quote_count: number;
  last_doc_date: string | null;
  last_doc_amount: number;
  last_doc_type: string | null;
  billing_trend: ContactTrendPoint[];
}

export interface Document {
  id?: number;
  type: 'quote' | 'invoice' | 'bl' | 'purchase_order' | 'receipt' | 'bill' | 'bc';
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
  doc_number?: string; // Generated & persisted by backend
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
  unit?: string;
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

export interface VatPeriodEntry {
  month: string;
  tva_collected: number;
  tva_deductible: number;
  tva_net: number;
}

export interface VatReport {
  period_from?: string;
  period_to?: string;
  tva_collected: number;
  tva_deductible: number;
  tva_net: number;
  monthly_breakdown: VatPeriodEntry[];
  invoice_count: number;
  bill_count: number;
}

export interface Expense {
  id?: number;
  date: string;
  description: string;
  category: string;
  amount: number;
  notes?: string;
}

export interface ProfitLossReport {
  total_revenue: number;
  total_cogs: number;
  total_expenses: number;
  gross_profit: number;
  net_profit: number;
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

  async getItemKpis(id: number): Promise<ItemKpis> {
    return invoke<ItemKpis>('db_get_item_kpis', { id });
  }

  async getContactKpis(id: number): Promise<ContactKpis> {
    return invoke<ContactKpis>('db_get_contact_kpis', { id });
  }

  // --- Documents ---
  async getDocuments(docType?: 'quote' | 'invoice' | 'bl' | 'purchase_order' | 'receipt' | 'bill' | 'bc'): Promise<Document[]> {
    return invoke<Document[]>('db_get_documents', { docType: docType });
  }

  async getDocumentDetails(id: number): Promise<DocumentDetails> {
    return invoke<DocumentDetails>('db_get_document_details', { id });
  }

  async createDocument(document: Document, lines: DocumentLine[]): Promise<Document> {
    return invoke<Document>('db_create_document', { document, lines });
  }

  async updateDocument(document: Document, lines: DocumentLine[]): Promise<void> {
    return invoke<void>('db_update_document', { document, lines });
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

  // --- VAT Report ---
  async getVatReport(from?: string, to?: string): Promise<VatReport> {
    return invoke<VatReport>('db_get_vat_report', { from: from ?? null, to: to ?? null });
  }

  // --- Expenses ---
  async getExpenses(): Promise<Expense[]> {
    return invoke<Expense[]>('db_get_expenses');
  }

  async createExpense(expense: Expense): Promise<Expense> {
    return invoke<Expense>('db_create_expense', { expense });
  }

  async updateExpense(expense: Expense): Promise<void> {
    return invoke<void>('db_update_expense', { expense });
  }

  async deleteExpense(id: number): Promise<void> {
    return invoke<void>('db_delete_expense', { id });
  }

  async getProfitLossReport(from?: string, to?: string): Promise<ProfitLossReport> {
    return invoke<ProfitLossReport>('db_get_profit_loss_report', { from: from ?? null, to: to ?? null });
  }

  // --- Database Sync & Backup ---
  async exportDatabase(): Promise<number[]> {
    return invoke<number[]>('db_export_database');
  }

  async importDatabase(bytes: number[]): Promise<void> {
    return invoke<void>('db_import_database', { bytes });
  }

  async saveBackupFile(path: string, bytes: number[]): Promise<void> {
    return invoke<void>('db_save_backup_file', { path, bytes });
  }

  async readBackupFile(path: string): Promise<number[]> {
    return invoke<number[]>('db_read_backup_file', { path });
  }

  async saveAutoBackup(bytes: number[], filename: string, maxBackups: number, customPath?: string): Promise<string> {
    return invoke<string>('db_save_auto_backup', { bytes, filename, maxBackups, customPath });
  }

  async listAutoBackups(customPath?: string): Promise<any[]> {
    return invoke<any[]>('db_list_auto_backups', { customPath });
  }

  async deleteBackupFile(path: string): Promise<void> {
    return invoke<void>('db_delete_backup_file', { path });
  }
}


