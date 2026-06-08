import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { invoke } from '@tauri-apps/api/core';
import { DbService, JournalEntry, JournalLine, Account } from '../../../../core/services/db.service';
import { ToastService } from '../../../../core/services/toast.service';

interface NewEntryLine {
  account_id: number;
  debit_amount: number;
  credit_amount: number;
}

@Component({
  selector: 'app-general-ledger',
  imports: [CommonModule, FormsModule],
  templateUrl: './general-ledger.html',
  styleUrl: './general-ledger.css',
})
export class GeneralLedger implements OnInit {
  entries: JournalEntry[] = [];
  filteredEntries: JournalEntry[] = [];
  accounts: Account[] = [];

  searchTerm = '';
  dateFrom = '';
  dateTo = '';
  accountFilter = 0;

  expandedEntryId: number | null = null;

  // KPIs
  totalDebit = 0;
  totalCredit = 0;
  isBalanced = false;

  // New Entry Modal
  showNewEntryModal = false;
  newEntryDate = new Date().toISOString().substring(0, 10);
  newEntryDescription = '';
  newEntryLines: NewEntryLine[] = [
    { account_id: 0, debit_amount: 0, credit_amount: 0 },
    { account_id: 0, debit_amount: 0, credit_amount: 0 },
  ];

  get newEntryTotalDebit(): number {
    return this.newEntryLines.reduce((s, l) => s + (Number(l.debit_amount) || 0), 0);
  }

  get newEntryTotalCredit(): number {
    return this.newEntryLines.reduce((s, l) => s + (Number(l.credit_amount) || 0), 0);
  }

  get newEntryIsBalanced(): boolean {
    return Math.abs(this.newEntryTotalDebit - this.newEntryTotalCredit) < 0.001
      && this.newEntryTotalDebit > 0;
  }

  constructor(private dbService: DbService, private toastService: ToastService) {}

  async ngOnInit() {
    await this.loadData();
  }

  async loadData() {
    try {
      [this.entries, this.accounts] = await Promise.all([
        this.dbService.getJournalEntries(),
        this.dbService.getAccounts(),
      ]);
      this.calculateKpis();
      this.applyFilters();
    } catch (e) {
      this.toastService.error('Erreur de chargement du grand livre : ' + e);
    }
  }

  calculateKpis() {
    this.totalDebit = 0;
    this.totalCredit = 0;
    for (const entry of this.entries) {
      for (const line of (entry.lines ?? [])) {
        this.totalDebit += line.debit_amount;
        this.totalCredit += line.credit_amount;
      }
    }
    this.isBalanced = Math.abs(this.totalDebit - this.totalCredit) < 0.001;
  }

  applyFilters() {
    let result = [...this.entries];

    if (this.searchTerm.trim()) {
      const q = this.searchTerm.toLowerCase();
      result = result.filter(e =>
        (e.description ?? '').toLowerCase().includes(q) ||
        (e.date ?? '').includes(q)
      );
    }

    if (this.dateFrom) {
      result = result.filter(e => e.date >= this.dateFrom);
    }
    if (this.dateTo) {
      result = result.filter(e => e.date <= this.dateTo);
    }

    if (this.accountFilter > 0) {
      result = result.filter(e =>
        (e.lines ?? []).some(l => l.account_id === Number(this.accountFilter))
      );
    }

    this.filteredEntries = result;
  }

  toggleEntry(id: number | undefined) {
    if (!id) return;
    this.expandedEntryId = this.expandedEntryId === id ? null : id;
  }

  clearFilters() {
    this.searchTerm = '';
    this.dateFrom = '';
    this.dateTo = '';
    this.accountFilter = 0;
    this.applyFilters();
  }

  getAccountName(accountId: number): string {
    return this.accounts.find(a => a.id === accountId)?.name ?? '—';
  }

  getAccountCode(accountId: number): string {
    return this.accounts.find(a => a.id === accountId)?.code ?? '';
  }

  entryTotalDebit(entry: JournalEntry): number {
    return (entry.lines ?? []).reduce((s, l) => s + l.debit_amount, 0);
  }

  entryTotalCredit(entry: JournalEntry): number {
    return (entry.lines ?? []).reduce((s, l) => s + l.credit_amount, 0);
  }

  // ─── New Entry Modal ──────────────────────────────────────────────────
  openNewEntryModal() {
    this.newEntryDate = new Date().toISOString().substring(0, 10);
    this.newEntryDescription = '';
    this.newEntryLines = [
      { account_id: 0, debit_amount: 0, credit_amount: 0 },
      { account_id: 0, debit_amount: 0, credit_amount: 0 },
    ];
    this.showNewEntryModal = true;
  }

  closeNewEntryModal() {
    this.showNewEntryModal = false;
  }

  addNewLine() {
    this.newEntryLines.push({ account_id: 0, debit_amount: 0, credit_amount: 0 });
  }

  removeLine(index: number) {
    if (this.newEntryLines.length > 2) {
      this.newEntryLines.splice(index, 1);
    }
  }

  async submitNewEntry() {
    if (!this.newEntryIsBalanced) {
      this.toastService.error('L\'écriture doit être équilibrée (Débit = Crédit).');
      return;
    }
    const invalidLine = this.newEntryLines.find(l => !l.account_id || l.account_id === 0);
    if (invalidLine) {
      this.toastService.error('Veuillez sélectionner un compte pour chaque ligne.');
      return;
    }

    const entry = {
      date: this.newEntryDate,
      description: this.newEntryDescription || undefined,
    };

    const lines: JournalLine[] = this.newEntryLines.map(l => ({
      account_id: Number(l.account_id),
      debit_amount: Number(l.debit_amount) || 0,
      credit_amount: Number(l.credit_amount) || 0,
    }));

    try {
      await this.dbService.createJournalEntry(entry, lines);
      this.toastService.success('Écriture comptable enregistrée avec succès.');
      this.closeNewEntryModal();
      await this.loadData();
    } catch (e) {
      this.toastService.error('Erreur lors de l\'enregistrement : ' + e);
    }
  }

  exportCsv() {
    const rows: string[] = [
      'Date,Description,Compte Code,Compte Nom,Débit,Crédit'
    ];
    for (const entry of this.filteredEntries) {
      for (const line of (entry.lines ?? [])) {
        rows.push([
          entry.date,
          `"${(entry.description ?? '').replace(/"/g, '""')}"`,
          line.account_code ?? '',
          `"${(line.account_name ?? '').replace(/"/g, '""')}"`,
          line.debit_amount.toFixed(2),
          line.credit_amount.toFixed(2),
        ].join(','));
      }
    }

    const csvContent = rows.join('\n');
    const bytes = new TextEncoder().encode(csvContent);
    const bytesArray = Array.from(bytes);
    const filename = `grand-livre-${new Date().toISOString().substring(0, 10)}.csv`;
    const customPath = localStorage.getItem('madoc_download_path') || undefined;

    this.toastService.success('Exportation du fichier CSV en cours...');

    invoke<string>('save_pdf_file', { bytes: bytesArray, filename, customPath })
      .then(async (filePath) => {
        const folderMsg = customPath ? 'dans le dossier sélectionné' : 'dans vos Téléchargements';
        this.toastService.success(`Fichier CSV enregistré ${folderMsg}.`);
        try {
          const { openPath } = await import('@tauri-apps/plugin-opener');
          await openPath(filePath);
          this.toastService.success('Ouverture du fichier CSV...');
        } catch (openErr) {
          console.error('Failed to open CSV after download:', openErr);
        }
      })
      .catch((err: any) => {
        console.error('Failed to save CSV:', err);
        const errMsg = err.message || err.toString() || JSON.stringify(err);
        this.toastService.error(`Erreur lors de l'enregistrement du CSV: ${errMsg}`);
      });
  }
}
