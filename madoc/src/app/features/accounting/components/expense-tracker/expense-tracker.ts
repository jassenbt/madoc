import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { invoke } from '@tauri-apps/api/core';
import {
  DbService, Expense, ProfitLossReport
} from '../../../../core/services/db.service';
import { ToastService } from '../../../../core/services/toast.service';

interface ExpenseCategory {
  key: string;
  label: string;
  icon: string;
  color: string;
  bg: string;
  border: string;
}

@Component({
  selector: 'app-expense-tracker',
  imports: [CommonModule, FormsModule],
  templateUrl: './expense-tracker.html',
  styleUrl: './expense-tracker.css',
})
export class ExpenseTracker implements OnInit {
  expenses: Expense[] = [];
  filteredExpenses: Expense[] = [];
  plReport: ProfitLossReport | null = null;

  dateFrom = '';
  dateTo = '';
  categoryFilter = '';
  searchTerm = '';

  showPanel = false;
  editingExpense: Expense | null = null;

  // Form state
  form: Expense = this.emptyForm();

  readonly categories: ExpenseCategory[] = [
    { key: 'rent',       label: 'Loyer',         icon: '🏠', color: '#8b5cf6', bg: 'rgba(139,92,246,0.08)',  border: 'rgba(139,92,246,0.25)'  },
    { key: 'utilities',  label: 'Eau / Électricité', icon: '💡', color: '#f59e0b', bg: 'rgba(245,158,11,0.08)',  border: 'rgba(245,158,11,0.25)'  },
    { key: 'salary',     label: 'Salaires',       icon: '👥', color: '#10b981', bg: 'rgba(16,185,129,0.08)', border: 'rgba(16,185,129,0.25)'  },
    { key: 'tax',        label: 'Impôts/Taxes',   icon: '🏛️', color: '#ef4444', bg: 'rgba(239,68,68,0.08)',   border: 'rgba(239,68,68,0.25)'   },
    { key: 'transport',  label: 'Transport',      icon: '🚗', color: '#3b82f6', bg: 'rgba(59,130,246,0.08)', border: 'rgba(59,130,246,0.25)'  },
    { key: 'marketing',  label: 'Marketing',      icon: '📣', color: '#ec4899', bg: 'rgba(236,72,153,0.08)', border: 'rgba(236,72,153,0.25)'  },
    { key: 'insurance',  label: 'Assurance',      icon: '🛡️', color: '#06b6d4', bg: 'rgba(6,182,212,0.08)',  border: 'rgba(6,182,212,0.25)'   },
    { key: 'it',         label: 'Informatique',   icon: '💻', color: '#6366f1', bg: 'rgba(99,102,241,0.08)', border: 'rgba(99,102,241,0.25)'  },
    { key: 'other',      label: 'Autre',          icon: '📦', color: '#64748b', bg: 'rgba(100,116,139,0.08)',border: 'rgba(100,116,139,0.25)' },
  ];

  constructor(private dbService: DbService, private toastService: ToastService) {}

  async ngOnInit() {
    await this.loadData();
  }

  async loadData() {
    try {
      [this.expenses, this.plReport] = await Promise.all([
        this.dbService.getExpenses(),
        this.dbService.getProfitLossReport(
          this.dateFrom || undefined,
          this.dateTo || undefined
        ),
      ]);
      this.applyFilters();
    } catch (e) {
      this.toastService.error('Erreur de chargement des dépenses : ' + e);
    }
  }

  applyFilters() {
    let result = [...this.expenses];

    if (this.searchTerm.trim()) {
      const q = this.searchTerm.toLowerCase();
      result = result.filter(e =>
        e.description.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q)
      );
    }
    if (this.dateFrom) result = result.filter(e => e.date >= this.dateFrom);
    if (this.dateTo)   result = result.filter(e => e.date <= this.dateTo);
    if (this.categoryFilter) result = result.filter(e => e.category === this.categoryFilter);

    this.filteredExpenses = result;
  }

  async refreshPL() {
    this.plReport = await this.dbService.getProfitLossReport(
      this.dateFrom || undefined,
      this.dateTo || undefined
    );
  }

  async applyDateFilter() {
    this.applyFilters();
    await this.refreshPL();
  }

  clearFilters() {
    this.searchTerm = '';
    this.dateFrom = '';
    this.dateTo = '';
    this.categoryFilter = '';
    this.applyFilters();
    this.refreshPL();
  }

  // ─── Panel ──────────────────────────────────────
  openPanel(expense?: Expense) {
    if (expense) {
      this.editingExpense = expense;
      this.form = { ...expense };
    } else {
      this.editingExpense = null;
      this.form = this.emptyForm();
    }
    this.showPanel = true;
  }

  closePanel() {
    this.showPanel = false;
    this.editingExpense = null;
    this.form = this.emptyForm();
  }

  async submitForm() {
    if (!this.form.description.trim() || !this.form.date || this.form.amount <= 0) {
      this.toastService.error('Veuillez remplir tous les champs obligatoires.');
      return;
    }

    try {
      if (this.editingExpense?.id) {
        await this.dbService.updateExpense({ ...this.form, id: this.editingExpense.id });
        this.toastService.success('Dépense mise à jour.');
      } else {
        await this.dbService.createExpense(this.form);
        this.toastService.success('Dépense enregistrée.');
      }
      this.closePanel();
      await this.loadData();
    } catch (e) {
      this.toastService.error('Erreur : ' + e);
    }
  }

  async deleteExpense(exp: Expense, event: Event) {
    event.stopPropagation();
    if (!exp.id) return;
    try {
      await this.dbService.deleteExpense(exp.id);
      this.toastService.success('Dépense supprimée.');
      await this.loadData();
    } catch (e) {
      this.toastService.error('Erreur lors de la suppression : ' + e);
    }
  }

  // ─── Helpers ────────────────────────────────────
  private emptyForm(): Expense {
    return {
      date: new Date().toISOString().substring(0, 10),
      description: '',
      category: 'other',
      amount: 0,
      notes: '',
    };
  }

  getCategoryMeta(key: string): ExpenseCategory {
    return this.categories.find(c => c.key === key) ?? this.categories[this.categories.length - 1];
  }

  getCategoryTotal(key: string): number {
    return this.filteredExpenses
      .filter(e => e.category === key)
      .reduce((s, e) => s + e.amount, 0);
  }

  get filteredTotal(): number {
    return this.filteredExpenses.reduce((s, e) => s + e.amount, 0);
  }

  get profitClass(): string {
    if (!this.plReport) return '';
    if (this.plReport.net_profit > 0) return 'profit-positive';
    if (this.plReport.net_profit < 0) return 'profit-negative';
    return 'profit-zero';
  }

  exportCsv() {
    const rows = ['Date,Catégorie,Description,Montant (MAD),Notes'];
    for (const e of this.filteredExpenses) {
      rows.push([
        e.date,
        this.getCategoryMeta(e.category).label,
        `"${e.description.replace(/"/g, '""')}"`,
        e.amount.toFixed(2),
        `"${(e.notes ?? '').replace(/"/g, '""')}"`,
      ].join(','));
    }

    const csvContent = rows.join('\n');
    const bytes = new TextEncoder().encode(csvContent);
    const bytesArray = Array.from(bytes);
    const filename = `depenses-${new Date().toISOString().substring(0, 10)}.csv`;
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
