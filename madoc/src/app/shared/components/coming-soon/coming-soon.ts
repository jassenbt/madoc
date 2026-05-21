import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, RouterModule } from '@angular/router';

@Component({
  selector: 'app-coming-soon',
  imports: [CommonModule, RouterModule],
  templateUrl: './coming-soon.html',
  styleUrl: './coming-soon.css',
})
export class ComingSoon implements OnInit {
  featureName: string = '';

  constructor(private route: ActivatedRoute) {}

  ngOnInit() {
    this.route.url.subscribe(url => {
      const path = url.map(s => s.path).join('/');
      this.featureName = this.formatFeatureName(path);
    });
  }

  formatFeatureName(path: string): string {
    if (path.includes('purchases/orders')) return 'Bons de Commande Achat (Purchase Orders)';
    if (path.includes('purchases/receipts')) return 'Bons de Réception Achat (BR)';
    if (path.includes('sales/orders')) return 'Bons de Commande Vente (BC)';
    if (path.includes('inventory/movements')) return 'Mouvements de Stock';
    return 'Fonctionnalité';
  }
}
