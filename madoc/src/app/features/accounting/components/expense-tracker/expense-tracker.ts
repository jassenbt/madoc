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

interface DonutSlice {
  key: string;
  label: string;
  percentage: number;
  amount: number;
  color: string;
  icon: string;
  strokeDashArray: string;
  strokeDashOffset: number;
}

interface TrendChartPoint {
  label: string;
  amount: number;
  x: number;
  y: number;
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

  // Budget State
  budgets: Record<string, number> = {};
  tempBudgets: Record<string, number> = {};
  showBudgetPanel = false;

  // Donut Chart State
  donutSlices: DonutSlice[] = [];
  hoveredSlice: DonutSlice | null = null;

  // Trend Chart State
  trendPoints: TrendChartPoint[] = [];
  trendLinePath = '';
  trendAreaPath = '';
  hoveredTrendPoint: TrendChartPoint | null = null;
  chartMaxAmount = 1000;

  // Sorting State
  sortBy = 'date';
  sortDesc = true;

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
    this.loadBudgets();
    await this.loadData();
  }

  loadBudgets() {
    const stored = localStorage.getItem('madoc_expense_budgets');
    if (stored) {
      try {
        this.budgets = JSON.parse(stored);
      } catch (e) {
        console.error('Error parsing budgets, using defaults', e);
        this.initDefaultBudgets();
      }
    } else {
      this.initDefaultBudgets();
    }
  }

  initDefaultBudgets() {
    this.budgets = {
      rent: 5000,
      utilities: 1500,
      salary: 15000,
      tax: 3000,
      transport: 2000,
      marketing: 2500,
      insurance: 1000,
      it: 2000,
      other: 1500
    };
    localStorage.setItem('madoc_expense_budgets', JSON.stringify(this.budgets));
  }

  openBudgetPanel() {
    this.tempBudgets = { ...this.budgets };
    this.showBudgetPanel = true;
  }

  closeBudgetPanel() {
    this.showBudgetPanel = false;
  }

  saveBudgets() {
    this.budgets = { ...this.tempBudgets };
    localStorage.setItem('madoc_expense_budgets', JSON.stringify(this.budgets));
    this.showBudgetPanel = false;
    this.toastService.success('Budgets mis à jour.');
    this.applyFilters(); // trigger updates
  }

  getBudgetUsagePercent(key: string): number {
    const total = this.getCategoryTotal(key);
    const budget = this.budgets[key] || 1;
    return Math.min((total / budget) * 100, 100);
  }

  getBudgetWarningClass(key: string): string {
    const total = this.getCategoryTotal(key);
    const budget = this.budgets[key] || 1;
    const pct = (total / budget) * 100;
    if (pct >= 100) return 'budget-danger';
    if (pct >= 80) return 'budget-warning';
    return 'budget-success';
  }

  selectFormCategory(key: string) {
    this.form.category = key;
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
        e.category.toLowerCase().includes(q) ||
        (e.notes && e.notes.toLowerCase().includes(q))
      );
    }
    if (this.dateFrom) result = result.filter(e => e.date >= this.dateFrom);
    if (this.dateTo)   result = result.filter(e => e.date <= this.dateTo);
    if (this.categoryFilter) result = result.filter(e => e.category === this.categoryFilter);

    // Apply Sorting
    result.sort((a, b) => {
      let comparison = 0;
      if (this.sortBy === 'date') {
        comparison = a.date.localeCompare(b.date);
      } else if (this.sortBy === 'amount') {
        comparison = a.amount - b.amount;
      }
      return this.sortDesc ? -comparison : comparison;
    });

    this.filteredExpenses = result;

    this.calculateDonutChart();
    this.calculateTrendChart();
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

  applyDatePreset(preset: 'this_month' | 'last_month' | 'last_3_months' | 'this_year' | 'all') {
    const today = new Date();
    const formatDate = (date: Date) => date.toISOString().substring(0, 10);

    switch (preset) {
      case 'this_month': {
        const start = new Date(today.getFullYear(), today.getMonth(), 1);
        this.dateFrom = formatDate(start);
        this.dateTo = formatDate(today);
        break;
      }
      case 'last_month': {
        const start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
        const end = new Date(today.getFullYear(), today.getMonth(), 0);
        this.dateFrom = formatDate(start);
        this.dateTo = formatDate(end);
        break;
      }
      case 'last_3_months': {
        const start = new Date(today.getFullYear(), today.getMonth() - 3, 1);
        this.dateFrom = formatDate(start);
        this.dateTo = formatDate(today);
        break;
      }
      case 'this_year': {
        const start = new Date(today.getFullYear(), 0, 1);
        const end = new Date(today.getFullYear(), 11, 31);
        this.dateFrom = formatDate(start);
        this.dateTo = formatDate(end);
        break;
      }
      case 'all':
      default: {
        this.dateFrom = '';
        this.dateTo = '';
        break;
      }
    }
    this.applyDateFilter();
  }

  toggleSort(field: string) {
    if (this.sortBy === field) {
      this.sortDesc = !this.sortDesc;
    } else {
      this.sortBy = field;
      this.sortDesc = true;
    }
    this.applyFilters();
  }

  // ─── SVG Chart Calculations ─────────────────────
  calculateDonutChart() {
    const total = this.filteredTotal;
    if (total <= 0) {
      this.donutSlices = [];
      return;
    }

    const slices: DonutSlice[] = [];
    let cumulativePercent = 0;

    for (const cat of this.categories) {
      const amt = this.getCategoryTotal(cat.key);
      if (amt > 0) {
        const pct = (amt / total) * 100;
        slices.push({
          key: cat.key,
          label: cat.label,
          percentage: pct,
          amount: amt,
          color: cat.color,
          icon: cat.icon,
          strokeDashArray: `${pct} ${100 - pct}`,
          strokeDashOffset: 100 - cumulativePercent
        });
        cumulativePercent += pct;
      }
    }
    this.donutSlices = slices;
  }

  calculateTrendChart() {
    // Determine the 6-month period relative to today (or dateTo if set)
    const referenceDate = this.dateTo ? new Date(this.dateTo) : new Date();
    const months: { year: number; month: number; label: string; key: string }[] = [];
    const monthNames = ['Janv', 'Févr', 'Mars', 'Avril', 'Mai', 'Juin', 'Juil', 'Août', 'Sept', 'Oct', 'Nov', 'Déc'];

    for (let i = 5; i >= 0; i--) {
      const d = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - i, 1);
      const y = d.getFullYear();
      const m = d.getMonth();
      const key = `${y}-${String(m + 1).padStart(2, '0')}`;
      const label = `${monthNames[m]} ${String(y).substring(2)}`;
      months.push({ year: y, month: m, label, key });
    }

    const points: TrendChartPoint[] = [];
    const totals: number[] = [];

    for (const m of months) {
      // Calculate trend relative to current filters (except date range, to see seasonal changes, or with date filters if desired)
      // Standard practice: base on filtered list but respect category filters, or just base on overall expenses for historical context.
      // Since filtering the trend is useful, we filter it by category/search constraints but NOT date constraints, so trend shows history!
      let subExpenses = [...this.expenses];
      if (this.searchTerm.trim()) {
        const q = this.searchTerm.toLowerCase();
        subExpenses = subExpenses.filter(e =>
          e.description.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q) ||
          (e.notes && e.notes.toLowerCase().includes(q))
        );
      }
      if (this.categoryFilter) {
        subExpenses = subExpenses.filter(e => e.category === this.categoryFilter);
      }

      const amt = subExpenses
        .filter(e => e.date.startsWith(m.key))
        .reduce((sum, e) => sum + e.amount, 0);

      totals.push(amt);
      points.push({
        label: m.label,
        amount: amt,
        x: 0,
        y: 0
      });
    }

    const maxAmt = Math.max(...totals, 1000);
    this.chartMaxAmount = maxAmt;

    const width = 500;
    const height = 150;
    const paddingLeft = 45;
    const paddingRight = 20;
    const paddingTop = 20;
    const paddingBottom = 25;

    const chartWidth = width - paddingLeft - paddingRight;
    const chartHeight = height - paddingTop - paddingBottom;

    points.forEach((pt, idx) => {
      pt.x = paddingLeft + (idx / 5) * chartWidth;
      pt.y = height - paddingBottom - (pt.amount / maxAmt) * chartHeight;
    });

    this.trendPoints = points;

    if (points.length > 0) {
      this.trendLinePath = `M ${points[0].x} ${points[0].y} ` + 
        points.slice(1).map(p => `L ${p.x} ${p.y}`).join(' ');

      const yBase = height - paddingBottom;
      this.trendAreaPath = `${this.trendLinePath} L ${points[points.length - 1].x} ${yBase} L ${points[0].x} ${yBase} Z`;
    } else {
      this.trendLinePath = '';
      this.trendAreaPath = '';
    }
  }

  hoverSlice(slice: DonutSlice) {
    this.hoveredSlice = slice;
  }

  clearHover() {
    this.hoveredSlice = null;
  }

  filterCategory(key: string) {
    this.categoryFilter = (this.categoryFilter === key) ? '' : key;
    this.applyFilters();
  }

  hoverTrendPoint(pt: TrendChartPoint) {
    this.hoveredTrendPoint = pt;
  }

  clearTrendHover() {
    this.hoveredTrendPoint = null;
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
