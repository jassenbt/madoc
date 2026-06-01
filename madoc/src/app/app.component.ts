import { CommonModule } from "@angular/common";
import { Component, OnInit } from "@angular/core";
import { RouterOutlet } from "@angular/router";
import { invoke } from "@tauri-apps/api/core";
import { DashboardLayout } from "./layout/dashboard-layout/dashboard-layout";
import { BackupSchedulerService } from "./core/services/backup-scheduler.service";
import { LicenceService } from "./core/services/licence.service";
import { ActivationScreen } from "./core/components/activation-screen/activation-screen";

@Component({
  selector: "app-root",
  imports: [RouterOutlet, CommonModule, DashboardLayout, ActivationScreen],
  templateUrl: "./app.component.html",
  styleUrl: "./app.component.css",
})
export class AppComponent implements OnInit {
  isChecking: boolean = true;
  isLicenseValid: boolean = false;

  constructor(
    private backupScheduler: BackupSchedulerService,
    private licenceService: LicenceService
  ) { }

  async ngOnInit() {
    try {
      this.isLicenseValid = await this.licenceService.checkStartupActivation();
      if (this.isLicenseValid) {
        this.backupScheduler.initScheduler();
      }
    } catch (e) {
      console.error("Startup license check failed:", e);
      this.isLicenseValid = false;
    } finally {
      this.isChecking = false;
    }
  }

  onLicenseActivated() {
    this.isLicenseValid = true;
    this.backupScheduler.initScheduler();
  }

  // Key Performance Indicators
  kpiMetrics = [
    { title: 'Monthly Revenue', value: '124,500 MAD', trend: '+12%', isPositive: true },
    { title: 'Outstanding Receivables', value: '18,200 MAD', trend: '-2%', isPositive: true },
    { title: 'Low Stock Alerts', value: '14 Items', trend: '+3', isPositive: false },
    { title: 'Generated Docs', value: '1,284', trend: '+18%', isPositive: true }
  ];

  // Recent Activity Feed
  recentInvoices = [
    { id: 'INV-2026-041', client: 'Atlas Commerce SARL', amount: '12,000 MAD', status: 'Paid', date: 'May 18, 2026' },
    { id: 'INV-2026-042', client: 'Global Logistics', amount: '4,500 MAD', status: 'Pending', date: 'May 19, 2026' },
    { id: 'INV-2026-043', client: 'Tech Solutions', amount: '8,900 MAD', status: 'Overdue', date: 'May 10, 2026' },
    { id: 'INV-2026-044', client: 'Meknes Distribution', amount: '15,300 MAD', status: 'Draft', date: 'May 20, 2026' }
  ];
}

