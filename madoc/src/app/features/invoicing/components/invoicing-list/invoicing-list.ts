import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-invoicing-list',
  imports: [CommonModule,RouterModule],
  templateUrl: './invoicing-list.html',
  styleUrl: './invoicing-list.css',
})
export class InvoicingList {
factures = [
    { id: 'FAC-2026-001', client: 'Atlas Commerce SARL', date: '18/05/2026', due: '18/06/2026', amount: 14400, statusDisplay: 'Payée', statusClass: 'paid' },
    { id: 'FAC-2026-002', client: 'Global Logistics', date: '19/05/2026', due: '19/06/2026', amount: 5400, statusDisplay: 'En attente', statusClass: 'pending' },
    { id: 'FAC-2026-003', client: 'Tech Solutions', date: '10/05/2026', due: '25/05/2026', amount: 10680, statusDisplay: 'En retard', statusClass: 'overdue' },
    { id: 'FAC-2026-004', client: 'Meknes Distribution', date: '20/05/2026', due: '20/06/2026', amount: 8900, statusDisplay: 'Brouillon', statusClass: 'draft' }
  ];
}
