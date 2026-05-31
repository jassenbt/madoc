import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DbService, Contact, ContactKpis, ContactTrendPoint, Document } from '../../../../core/services/db.service';
import { ToastService } from '../../../../core/services/toast.service';

@Component({
  selector: 'app-contact-detail',
  imports: [CommonModule, RouterLink],
  templateUrl: './contact-detail.html',
  styleUrl: './contact-detail.css',
})
export class ContactDetail implements OnInit {
  contactId!: number;
  contact: Contact | null = null;
  kpis: ContactKpis | null = null;
  loading: boolean = true;

  // Type & Theme detection
  contactType: 'client' | 'supplier' = 'client';
  pageTitle: string = 'Fiche Client';
  backUrl: string = '/sales/customers';

  // SVG Chart settings
  chartWidth = 800;
  chartHeight = 300;
  chartPadding = 40;
  linePath: string = '';
  areaPath: string = '';
  chartPoints: Array<{ x: number; y: number; yBar: number; date: string; amount: number; cumulative: number; formattedDate: string }> = [];
  hoveredPoint: any = null;
  middlePointIndex: number = 0;

  // List of all invoices/quotes belonging to this contact
  contactDocuments: Document[] = [];

  constructor(
    private route: ActivatedRoute,
    private dbService: DbService,
    private toastService: ToastService
  ) {}

  async ngOnInit() {
    this.route.paramMap.subscribe(async (params) => {
      const idParam = params.get('id');
      if (idParam) {
        this.contactId = parseInt(idParam, 10);
        
        // Detect client vs supplier based on the route path
        const pathSegments = this.route.snapshot.pathFromRoot
          .map(segment => segment.url.map(s => s.path).join('/'))
          .filter(p => p !== '')
          .join('/');

        if (pathSegments.includes('suppliers')) {
          this.contactType = 'supplier';
          this.pageTitle = 'Fiche Fournisseur';
          this.backUrl = '/purchases/suppliers';
        } else {
          this.contactType = 'client';
          this.pageTitle = 'Fiche Client';
          this.backUrl = '/sales/customers';
        }

        await this.loadAllData();
      }
    });
  }

  async loadAllData() {
    this.loading = true;
    try {
      // 1. Fetch catalog contacts and find this specific contact
      const contacts = await this.dbService.getContacts();
      this.contact = contacts.find((c) => c.id === this.contactId) || null;

      if (!this.contact) {
        this.toastService.error("Fiche de contact introuvable.");
        this.loading = false;
        return;
      }

      // 2. Fetch KPIs from the Rust SQLite backend
      this.kpis = await this.dbService.getContactKpis(this.contactId);

      // 3. Generate SVG chart paths
      if (this.kpis && this.kpis.billing_trend.length > 0) {
        this.generateChartPaths(this.kpis.billing_trend);
      } else {
        this.linePath = '';
        this.areaPath = '';
        this.chartPoints = [];
      }

      // 4. Fetch actual recent invoice documents belonging to this contact
      await this.loadContactDocuments();

    } catch (error) {
      console.error('Failed to load contact detail data:', error);
      this.toastService.error("Erreur lors de la récupération des données de facturation.");
    } finally {
      this.loading = false;
    }
  }

  async loadContactDocuments() {
    try {
      // Fetch all documents
      const docs = await this.dbService.getDocuments();
      
      // Filter by our contact ID
      this.contactDocuments = docs
        .filter(d => d.contact_id === this.contactId)
        .sort((a, b) => new Date(b.issue_date).getTime() - new Date(a.issue_date).getTime());
    } catch (e) {
      console.error('Failed to load matching documents for contact:', e);
    }
  }

  generateChartPaths(trend: ContactTrendPoint[]) {
    // Sort trend chronologically
    const sortedTrend = [...trend].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    // Find max daily amount for bar chart scaling
    const dailyAmounts = sortedTrend.map(p => p.amount);
    const maxDailyAmt = Math.max(...dailyAmounts, 100);
    const rangeDaily = maxDailyAmt || 100;

    // Calculate cumulative values and find max cumulative for line chart scaling
    let runningCumulative = 0;
    const trendWithCumulative = sortedTrend.map((p) => {
      runningCumulative += p.amount;
      return {
        ...p,
        cumulative: runningCumulative
      };
    });

    const cumulAmounts = trendWithCumulative.map(p => p.cumulative);
    const maxCumulAmt = Math.max(...cumulAmounts, 100);
    const minCumulAmt = Math.min(...cumulAmounts, 0);
    const rangeCumul = maxCumulAmt - minCumulAmt || 100;

    const width = this.chartWidth;
    const height = this.chartHeight;
    const padding = this.chartPadding;

    const usableWidth = width - 2 * padding;
    const usableHeight = height - 2 * padding;

    this.chartPoints = trendWithCumulative.map((p, index) => {
      // Calculate X coordinate
      const x = padding + (trendWithCumulative.length > 1 
        ? (index / (trendWithCumulative.length - 1)) * usableWidth 
        : usableWidth / 2);

      // Line Y coordinate (Cumulative Amount)
      const y = height - padding - ((p.cumulative - minCumulAmt) / rangeCumul) * usableHeight;

      // Bar Y coordinate (Daily Amount) - scaled to take up at most 55% of the chart height
      const barHeight = (p.amount / rangeDaily) * (usableHeight * 0.55);
      const yBar = height - padding - barHeight;

      // Format date beautifully
      const formattedDate = this.formatFrenchDate(p.date);

      return {
        x,
        y,
        yBar,
        date: p.date,
        amount: p.amount,
        cumulative: p.cumulative,
        formattedDate
      };
    });

    // Create the SVG smooth path using Cubic Bezier curves
    if (this.chartPoints.length > 0) {
      // Line Path using smooth cubic bezier control points
      let line = `M ${this.chartPoints[0].x} ${this.chartPoints[0].y}`;
      for (let i = 0; i < this.chartPoints.length - 1; i++) {
        const p0 = this.chartPoints[i];
        const p1 = this.chartPoints[i + 1];
        const cp1x = p0.x + (p1.x - p0.x) * 0.35;
        const cp1y = p0.y;
        const cp2x = p1.x - (p1.x - p0.x) * 0.35;
        const cp2y = p1.y;
        line += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p1.x} ${p1.y}`;
      }
      this.linePath = line;

      // Closed Area Path
      const bottomY = height - padding;
      const firstX = this.chartPoints[0].x;
      const lastX = this.chartPoints[this.chartPoints.length - 1].x;
      
      this.areaPath = `${line} L ${lastX} ${bottomY} L ${firstX} ${bottomY} Z`;
      this.middlePointIndex = Math.floor(this.chartPoints.length / 2);
    }
  }

  showTooltip(point: any) {
    this.hoveredPoint = point;
  }

  hideTooltip() {
    this.hoveredPoint = null;
  }

  formatFrenchDate(dateStr: string): string {
    if (!dateStr) return '';
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return dateStr;
      
      const months = [
        'janv.', 'févr.', 'mars', 'avril', 'mai', 'juin', 
        'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'
      ];
      return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
    } catch {
      return dateStr;
    }
  }

  getDocumentTypeName(type: string): string {
    switch (type) {
      case 'quote': return 'Devis';
      case 'invoice': return 'Facture';
      case 'bl': return 'Bon de Livraison';
      case 'purchase_order': return 'Bon de Commande Achat';
      case 'receipt': return 'Reçu';
      case 'bill': return 'Facture d\'Achat';
      case 'bc': return 'Bon de Commande Client';
      default: return type.toUpperCase();
    }
  }
}
