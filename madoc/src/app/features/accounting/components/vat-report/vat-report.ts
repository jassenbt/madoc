import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { invoke } from '@tauri-apps/api/core';
import { DbService, VatReport as VatReportData, VatPeriodEntry } from '../../../../core/services/db.service';
import { ToastService } from '../../../../core/services/toast.service';

type QuickPeriod = 'all' | 'current-month' | 'last-month' | 'current-quarter' | 'current-year';

@Component({
  selector: 'app-vat-report',
  imports: [CommonModule, FormsModule],
  templateUrl: './vat-report.html',
  styleUrl: './vat-report.css',
})
export class VatReport implements OnInit {
  report: VatReportData | null = null;
  loading = false;
  Math = Math;

  dateFrom = '';
  dateTo = '';
  activePeriod: QuickPeriod = 'all';

  constructor(private dbService: DbService, private toastService: ToastService) {}

  async ngOnInit() {
    await this.loadReport();
  }

  async loadReport() {
    this.loading = true;
    try {
      this.report = await this.dbService.getVatReport(
        this.dateFrom || undefined,
        this.dateTo || undefined
      );
    } catch (e) {
      this.toastService.error('Erreur de chargement de la TVA : ' + e);
    } finally {
      this.loading = false;
    }
  }

  async applyQuickPeriod(period: QuickPeriod) {
    this.activePeriod = period;
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth(); // 0-indexed

    if (period === 'all') {
      this.dateFrom = '';
      this.dateTo = '';
    } else if (period === 'current-month') {
      this.dateFrom = `${y}-${String(m + 1).padStart(2, '0')}-01`;
      this.dateTo = this.lastDayOf(y, m);
    } else if (period === 'last-month') {
      const lm = m === 0 ? 11 : m - 1;
      const ly = m === 0 ? y - 1 : y;
      this.dateFrom = `${ly}-${String(lm + 1).padStart(2, '0')}-01`;
      this.dateTo = this.lastDayOf(ly, lm);
    } else if (period === 'current-quarter') {
      const q = Math.floor(m / 3);
      const qStart = q * 3;
      this.dateFrom = `${y}-${String(qStart + 1).padStart(2, '0')}-01`;
      this.dateTo = this.lastDayOf(y, qStart + 2);
    } else if (period === 'current-year') {
      this.dateFrom = `${y}-01-01`;
      this.dateTo = `${y}-12-31`;
    }

    await this.loadReport();
  }

  private lastDayOf(year: number, month: number): string {
    // month is 0-indexed
    const last = new Date(year, month + 1, 0);
    return `${last.getFullYear()}-${String(last.getMonth() + 1).padStart(2, '0')}-${String(last.getDate()).padStart(2, '0')}`;
  }

  async applyCustomFilter() {
    this.activePeriod = 'all';
    await this.loadReport();
  }

  get netStatus(): 'owed' | 'credit' | 'zero' {
    if (!this.report) return 'zero';
    if (this.report.tva_net > 0.001) return 'owed';
    if (this.report.tva_net < -0.001) return 'credit';
    return 'zero';
  }

  get maxMonthlyValue(): number {
    if (!this.report?.monthly_breakdown.length) return 1;
    return Math.max(...this.report.monthly_breakdown.map(m => Math.max(m.tva_collected, m.tva_deductible)));
  }

  barWidth(value: number): string {
    const max = this.maxMonthlyValue;
    return max > 0 ? `${Math.round((value / max) * 100)}%` : '0%';
  }

  formatMonth(yearMonth: string): string {
    const [y, m] = yearMonth.split('-');
    const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
    return `${months[parseInt(m, 10) - 1]} ${y}`;
  }

  exportCsv() {
    if (!this.report) return;
    const rows = ['Mois,TVA Collectée (MAD),TVA Déductible (MAD),TVA Nette (MAD)'];
    for (const e of this.report.monthly_breakdown) {
      rows.push([
        this.formatMonth(e.month),
        e.tva_collected.toFixed(2),
        e.tva_deductible.toFixed(2),
        e.tva_net.toFixed(2),
      ].join(','));
    }
    rows.push('');
    rows.push([
      'TOTAL',
      this.report.tva_collected.toFixed(2),
      this.report.tva_deductible.toFixed(2),
      this.report.tva_net.toFixed(2),
    ].join(','));

    const csvContent = rows.join('\n');
    const bytes = new TextEncoder().encode(csvContent);
    const bytesArray = Array.from(bytes);
    const filename = `rapport-tva-${new Date().toISOString().substring(0, 10)}.csv`;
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
