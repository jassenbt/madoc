import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { invoke } from '@tauri-apps/api/core';
import { DbService, Account, JournalEntry } from '../../../../core/services/db.service';
import { ToastService } from '../../../../core/services/toast.service';

export interface TrialBalanceLine {
  account: Account;
  totalDebit: number;
  totalCredit: number;
  netBalance: number; // debit - credit
}

export interface TrialBalanceGroup {
  type: 'asset' | 'liability' | 'revenue' | 'expense';
  label: string;
  labelFr: string;
  lines: TrialBalanceLine[];
  subtotalDebit: number;
  subtotalCredit: number;
  subtotalNet: number;
}

@Component({
  selector: 'app-trial-balance',
  imports: [CommonModule, FormsModule],
  templateUrl: './trial-balance.html',
  styleUrl: './trial-balance.css',
})
export class TrialBalance implements OnInit {
  accounts: Account[] = [];
  entries: JournalEntry[] = [];

  groups: TrialBalanceGroup[] = [];

  totalDebit = 0;
  totalCredit = 0;
  totalNet = 0;
  isBalanced = false;

  dateFrom = '';
  dateTo = '';

  loading = true;

  readonly GROUP_META: { type: TrialBalanceGroup['type']; labelFr: string }[] = [
    { type: 'asset',     labelFr: 'Actif (Comptes de bilan — Actif)' },
    { type: 'liability', labelFr: 'Passif (Comptes de bilan — Passif)' },
    { type: 'revenue',   labelFr: 'Produits (Comptes de résultat)' },
    { type: 'expense',   labelFr: 'Charges (Comptes de résultat)' },
  ];

  constructor(private dbService: DbService, private toastService: ToastService) {}

  async ngOnInit() {
    await this.loadData();
  }

  async loadData() {
    this.loading = true;
    try {
      [this.accounts, this.entries] = await Promise.all([
        this.dbService.getAccounts(),
        this.dbService.getJournalEntries(),
      ]);
      this.computeTrialBalance();
    } catch (e) {
      this.toastService.error('Erreur de chargement de la balance : ' + e);
    } finally {
      this.loading = false;
    }
  }

  computeTrialBalance() {
    // Aggregate debit/credit per account from journal lines
    const totals = new Map<number, { debit: number; credit: number }>();

    for (const account of this.accounts) {
      totals.set(account.id!, { debit: 0, credit: 0 });
    }

    for (const entry of this.entries) {
      // Apply date filters if set
      if (this.dateFrom && entry.date < this.dateFrom) continue;
      if (this.dateTo   && entry.date > this.dateTo)   continue;

      for (const line of (entry.lines ?? [])) {
        const acc = totals.get(line.account_id);
        if (acc) {
          acc.debit  += line.debit_amount;
          acc.credit += line.credit_amount;
        }
      }
    }

    // Build groups
    this.groups = this.GROUP_META.map(meta => {
      const accountsInGroup = this.accounts.filter(a => a.type === meta.type);
      const lines: TrialBalanceLine[] = accountsInGroup.map(acc => {
        const t = totals.get(acc.id!) ?? { debit: 0, credit: 0 };
        return {
          account: acc,
          totalDebit: t.debit,
          totalCredit: t.credit,
          netBalance: t.debit - t.credit,
        };
      });

      const subtotalDebit  = lines.reduce((s, l) => s + l.totalDebit,  0);
      const subtotalCredit = lines.reduce((s, l) => s + l.totalCredit, 0);
      const subtotalNet    = lines.reduce((s, l) => s + l.netBalance,  0);

      return {
        type: meta.type,
        label: meta.type,
        labelFr: meta.labelFr,
        lines,
        subtotalDebit,
        subtotalCredit,
        subtotalNet,
      };
    });

    // Grand totals
    this.totalDebit  = this.groups.reduce((s, g) => s + g.subtotalDebit,  0);
    this.totalCredit = this.groups.reduce((s, g) => s + g.subtotalCredit, 0);
    this.totalNet    = this.totalDebit - this.totalCredit;
    this.isBalanced  = Math.abs(this.totalNet) < 0.001;
  }

  applyDateFilter() {
    this.computeTrialBalance();
  }

  clearFilters() {
    this.dateFrom = '';
    this.dateTo = '';
    this.computeTrialBalance();
  }

  hasActivity(line: TrialBalanceLine): boolean {
    return line.totalDebit > 0 || line.totalCredit > 0;
  }

  exportCsv() {
    const rows: string[] = [
      'Type de compte,Code,Nom du compte,Total Débit (MAD),Total Crédit (MAD),Solde Net (MAD)'
    ];
    for (const group of this.groups) {
      for (const line of group.lines) {
        if (!this.hasActivity(line)) continue;
        rows.push([
          group.labelFr,
          line.account.code,
          `"${line.account.name.replace(/"/g, '""')}"`,
          line.totalDebit.toFixed(2),
          line.totalCredit.toFixed(2),
          line.netBalance.toFixed(2),
        ].join(','));
      }
      rows.push([
        `"SOUS-TOTAL — ${group.labelFr}"`,
        '', '',
        group.subtotalDebit.toFixed(2),
        group.subtotalCredit.toFixed(2),
        group.subtotalNet.toFixed(2),
      ].join(','));
      rows.push('');
    }
    rows.push([
      '"TOTAL GÉNÉRAL"', '', '',
      this.totalDebit.toFixed(2),
      this.totalCredit.toFixed(2),
      this.totalNet.toFixed(2),
    ].join(','));

    const csvContent = rows.join('\n');
    const bytes = new TextEncoder().encode(csvContent);
    const bytesArray = Array.from(bytes);
    const filename = `balance-generale-${new Date().toISOString().substring(0, 10)}.csv`;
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
