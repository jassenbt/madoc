import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DbService, Item, ItemKpis, SalesTrendPoint } from '../../../../core/services/db.service';
import { ToastService } from '../../../../core/services/toast.service';

@Component({
  selector: 'app-product-detail',
  imports: [CommonModule, RouterLink],
  templateUrl: './product-detail.html',
  styleUrl: './product-detail.css',
})
export class ProductDetail implements OnInit {
  productId!: number;
  item: Item | null = null;
  kpis: ItemKpis | null = null;
  loading: boolean = true;

  // SVG Chart settings
  chartWidth = 800;
  chartHeight = 300;
  chartPadding = 40;
  linePath: string = '';
  areaPath: string = '';
  chartPoints: Array<{ x: number; y: number; yBar: number; date: string; revenue: number; quantity: number; formattedDate: string }> = [];
  hoveredPoint: any = null;

  // List of invoices containing the item
  itemInvoices: any[] = [];
  middlePointIndex: number = 0;

  constructor(
    private route: ActivatedRoute,
    private dbService: DbService,
    private toastService: ToastService
  ) { }

  async ngOnInit() {
    this.route.paramMap.subscribe(async (params) => {
      const idParam = params.get('id');
      if (idParam) {
        this.productId = parseInt(idParam, 10);
        await this.loadAllData();
      }
    });
  }

  async loadAllData() {
    this.loading = true;
    try {
      // 1. Fetch catalog items and find this specific item
      const items = await this.dbService.getItems();
      this.item = items.find((i) => i.id === this.productId) || null;

      if (!this.item) {
        this.toastService.error("Article introuvable dans le catalogue.");
        this.loading = false;
        return;
      }

      // 2. Fetch KPIs from the Rust SQLite backend
      this.kpis = await this.dbService.getItemKpis(this.productId);

      // 3. Generate SVG chart paths
      if (this.kpis && this.kpis.sales_trend.length > 0) {
        this.generateChartPaths(this.kpis.sales_trend);
      } else {
        this.linePath = '';
        this.areaPath = '';
        this.chartPoints = [];
      }

      // 4. Fetch actual recent invoice documents containing this item
      await this.loadItemInvoices();

    } catch (error) {
      console.error('Failed to load item detail data:', error);
      this.toastService.error("Erreur lors de la récupération des données.");
    } finally {
      this.loading = false;
    }
  }

  async loadItemInvoices() {
    this.itemInvoices = [];
    try {
      // Fetch all invoice documents
      const docs = await this.dbService.getDocuments('invoice');

      // For each invoice, fetch details and check if it contains this item
      const invoicePromises = docs.map(async (doc) => {
        if (doc.id) {
          const details = await this.dbService.getDocumentDetails(doc.id);
          const itemLines = details.lines.filter(l => l.item_id === this.productId);
          if (itemLines.length > 0) {
            // Calculate total line revenue for this item
            const lineRev = itemLines.reduce((acc, l) => acc + ((l.quantity * l.unit_price) - l.discount), 0);
            const lineQty = itemLines.reduce((acc, l) => acc + l.quantity, 0);
            return {
              id: doc.id,
              issue_date: doc.issue_date,
              contact_name: doc.contact_name,
              status: doc.status,
              is_avoir: doc.is_avoir,
              quantity: lineQty,
              amount: lineRev,
              unit: itemLines[0].unit || 'U'
            };
          }
        }
        return null;
      });

      const results = await Promise.all(invoicePromises);
      this.itemInvoices = results
        .filter((r): r is any => r !== null)
        .sort((a, b) => new Date(b.issue_date).getTime() - new Date(a.issue_date).getTime());
    } catch (e) {
      console.error('Failed to load matching invoices for item:', e);
    }
  }

  generateChartPaths(trend: SalesTrendPoint[]) {
    // Sort trend chronologically
    const sortedTrend = [...trend].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    // Find min and max revenue to scale the Y-axis
    const revenues = sortedTrend.map((p) => p.revenue);
    const maxRev = Math.max(...revenues, 100); // fallback minimum max
    const minRev = Math.min(...revenues, 0);

    const rangeRev = maxRev - minRev || 100;

    // Find max quantity to scale the secondary axis
    const quantities = sortedTrend.map((p) => p.quantity);
    const maxQty = Math.max(...quantities, 10);
    const rangeQty = maxQty || 10;

    const width = this.chartWidth;
    const height = this.chartHeight;
    const padding = this.chartPadding;

    const usableWidth = width - 2 * padding;
    const usableHeight = height - 2 * padding;

    this.chartPoints = sortedTrend.map((p, index) => {
      // Calculate X coordinate
      const x = padding + (sortedTrend.length > 1 
        ? (index / (sortedTrend.length - 1)) * usableWidth 
        : usableWidth / 2);

      // Line Y coordinate (Revenue)
      const y = height - padding - ((p.revenue - minRev) / rangeRev) * usableHeight;

      // Bar Y coordinate (Quantity) - scaled to take up at most 55% of the chart height to sit beautifully in the background
      const barHeight = (p.quantity / rangeQty) * (usableHeight * 0.55);
      const yBar = height - padding - barHeight;

      // Format date beautifully
      const formattedDate = this.formatFrenchDate(p.date);

      return {
        x,
        y,
        yBar,
        date: p.date,
        revenue: p.revenue,
        quantity: p.quantity,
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
}
