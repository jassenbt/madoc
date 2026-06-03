import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DbService as CoreDbService, Contact, Item, Account, JournalEntry } from '../../core/services/db.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-documents',
  imports: [CommonModule, FormsModule],
  templateUrl: './documents.html',
  styleUrl: './documents.css',
})
export class Documents implements OnInit {
  // SQLite loaded lists
  contacts: any[] = [];
  items: any[] = [];
  accounts: any[] = [];
  journalEntries: any[] = [];
  documents: any[] = [];

  // Tab State
  activeMainTab: 'dashboard' | 'sqlite' = 'dashboard';
  activeTab: 'contacts' | 'items' | 'accounts' | 'journal' = 'contacts';

  // KPI Metrics
  kpis = {
    totalRevenue: 0,      // Sales
    totalPurchases: 0,    // Purchases
    margin: 0,            // Margin (Net)
    receivables: 0,       // Outstanding sales
    payables: 0,          // Outstanding purchases
    itemsCount: 0,
    contactsCount: 0
  };

  // Recent transactions
  recentDocuments: any[] = [];

  // Chart State
  chartData: any[] = [];
  salesPath: string = '';
  purchasesPath: string = '';
  salesAreaPath: string = '';
  purchasesAreaPath: string = '';
  chartPoints: any[] = [];
  yGridLines: any[] = [];
  hoveredIndex: number | null = null;

  // New Dashboard States
  topClients: any[] = [];
  topSuppliers: any[] = [];
  docTypeCounts: any[] = [];
  backupStatus = {
    gdriveConnected: false,
    gdriveEmail: '',
    autoBackupEnabled: false,
    autoBackupInterval: 'daily',
    lastBackup: 'Jamais'
  };

  // Forms Binding Models
  newContact = { name: '', type: 'client' as 'client'|'supplier', tax_id: '', email: '', address: '' };
  newItem = { sku: '', description: '', price: 0, tax_rate_id: '20', type: 'good' as 'good'|'service', unit: '' };
  newAccount = { code: '', name: '', type: 'asset' as any };

  constructor(
    private db: CoreDbService,
    private toastService: ToastService
  ) {}

  async ngOnInit() {
    await this.refreshAll();
  }

  async refreshAll() {
    try {
      this.contacts = await this.db.getContacts();
      this.items = await this.db.getItems();
      this.accounts = await this.db.getAccounts();
      this.journalEntries = await this.db.getJournalEntries();
      this.documents = await this.db.getDocuments();

      this.loadBackupStatus();
      this.calculateKpis();
    } catch (e) {
      console.error('Failed to load SQLite databases:', e);
      this.toastService.error('Erreur lors du chargement des données : ' + e);
    }
  }

  loadBackupStatus() {
    this.backupStatus.gdriveConnected = localStorage.getItem('madoc_gdrive_connected') === 'true';
    this.backupStatus.gdriveEmail = localStorage.getItem('madoc_gdrive_email') || '';
    this.backupStatus.autoBackupEnabled = localStorage.getItem('madoc_backup_auto_enabled') === 'true';
    this.backupStatus.autoBackupInterval = localStorage.getItem('madoc_backup_auto_interval') || 'daily';
    const lastTime = localStorage.getItem('madoc_backup_last_time');
    this.backupStatus.lastBackup = lastTime ? new Date(lastTime).toLocaleDateString() : 'Jamais';
  }

  calculateKpis() {
    let rev = 0;
    let purch = 0;
    let rec = 0;
    let pay = 0;

    for (const doc of this.documents) {
      if (doc.type === 'invoice') {
        rev += doc.total_amount || 0;
        if (doc.status === 'pending' || doc.status === 'overdue') {
          rec += doc.total_amount || 0;
        }
      } else if (doc.type === 'bill') {
        purch += doc.total_amount || 0;
        if (doc.status === 'pending' || doc.status === 'overdue') {
          pay += doc.total_amount || 0;
        }
      }
    }

    this.kpis.totalRevenue = rev;
    this.kpis.totalPurchases = purch;
    this.kpis.margin = rev - purch;
    this.kpis.receivables = rec;
    this.kpis.payables = pay;
    this.kpis.itemsCount = this.items.length;
    this.kpis.contactsCount = this.contacts.length;

    // Group documents by client/supplier for tops
    const clientMap: Record<string, { amount: number; count: number }> = {};
    const supplierMap: Record<string, { amount: number; count: number }> = {};
    const typeCountMap: Record<string, number> = {
      quote: 0,
      bc: 0,
      bl: 0,
      invoice: 0,
      purchase_order: 0,
      receipt: 0,
      bill: 0
    };

    for (const doc of this.documents) {
      if (typeCountMap[doc.type] !== undefined) {
        typeCountMap[doc.type]++;
      }

      if (!doc.contact_name) continue;

      if (doc.type === 'invoice') {
        if (!clientMap[doc.contact_name]) clientMap[doc.contact_name] = { amount: 0, count: 0 };
        clientMap[doc.contact_name].amount += doc.total_amount || 0;
        clientMap[doc.contact_name].count++;
      } else if (doc.type === 'bill') {
        if (!supplierMap[doc.contact_name]) supplierMap[doc.contact_name] = { amount: 0, count: 0 };
        supplierMap[doc.contact_name].amount += doc.total_amount || 0;
        supplierMap[doc.contact_name].count++;
      }
    }

    this.topClients = Object.entries(clientMap)
      .map(([name, data]) => ({ name, amount: data.amount, count: data.count }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 3);

    this.topSuppliers = Object.entries(supplierMap)
      .map(([name, data]) => ({ name, amount: data.amount, count: data.count }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 3);

    const docTypeLabels: Record<string, { label: string; color: string }> = {
      quote: { label: 'Devis', color: '#6366f1' },
      bc: { label: 'Commandes Client', color: '#3b82f6' },
      bl: { label: 'Bons de Livraison', color: '#10b981' },
      invoice: { label: 'Factures de Vente', color: '#02343F' },
      purchase_order: { label: 'Commandes Fournisseur', color: '#f59e0b' },
      receipt: { label: 'Bons de Réception', color: '#ec4899' },
      bill: { label: 'Factures d\'Achat', color: '#ef4444' }
    };

    this.docTypeCounts = Object.entries(typeCountMap).map(([type, count]) => ({
      type,
      count,
      label: docTypeLabels[type]?.label || type,
      color: docTypeLabels[type]?.color || '#cbd5e1'
    }));

    // Load recent transactions (top 5 sorted by id DESC)
    this.recentDocuments = [...this.documents]
      .sort((a, b) => (b.id || 0) - (a.id || 0))
      .slice(0, 5);

    // Generate Chart Paths
    this.generateCharts();
  }

  generateCharts() {
    const monthsShort = ['Janv', 'Févr', 'Mars', 'Avril', 'Mai', 'Juin', 'Juil', 'Août', 'Sept', 'Oct', 'Nov', 'Déc'];
    const last6Months: { key: string; label: string; sales: number; purchases: number }[] = [];
    
    const today = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
      const year = d.getFullYear();
      const monthNum = d.getMonth();
      const key = `${year}-${String(monthNum + 1).padStart(2, '0')}`;
      const label = `${monthsShort[monthNum]}`;
      last6Months.push({ key, label, sales: 0, purchases: 0 });
    }

    for (const doc of this.documents) {
      if (!doc.issue_date) continue;
      const monthKey = doc.issue_date.substring(0, 7);
      const monthData = last6Months.find(m => m.key === monthKey);
      if (monthData) {
        if (doc.type === 'invoice') {
          monthData.sales += doc.total_amount || 0;
        } else if (doc.type === 'bill') {
          monthData.purchases += doc.total_amount || 0;
        }
      }
    }

    this.chartData = last6Months;

    // Find max value to scale chart (default min scale height at 10,000)
    const maxVal = Math.max(...last6Months.map(m => Math.max(m.sales, m.purchases)), 10000) * 1.15;

    // Generate grid lines (y labels)
    this.yGridLines = [];
    const step = maxVal / 4;
    for (let i = 0; i <= 4; i++) {
      const val = step * i;
      const y = 180 - (val / maxVal) * 140;
      let label = '';
      if (val >= 1000000) {
        label = (val / 1000000).toFixed(1) + 'M';
      } else if (val >= 1000) {
        label = (val / 1000).toFixed(0) + 'k';
      } else {
        label = val.toFixed(0);
      }
      this.yGridLines.push({ y, label });
    }

    // Map to coordinates (SVG dimensions: width 550, height 220. Active area x: 60 to 520, y: 40 to 180)
    this.chartPoints = last6Months.map((m, index) => {
      const x = 60 + index * 92;
      const salesY = 180 - (m.sales / maxVal) * 140;
      const purchasesY = 180 - (m.purchases / maxVal) * 140;
      return {
        x,
        salesY,
        purchasesY,
        salesVal: m.sales,
        purchasesVal: m.purchases,
        label: m.label
      };
    });

    // Build SVG paths
    if (this.chartPoints.length > 0) {
      // Sales path
      this.salesPath = `M ${this.chartPoints[0].x} ${this.chartPoints[0].salesY} ` +
        this.chartPoints.slice(1).map(p => `L ${p.x} ${p.salesY}`).join(' ');
        
      this.salesAreaPath = `${this.salesPath} L ${this.chartPoints[this.chartPoints.length - 1].x} 180 L ${this.chartPoints[0].x} 180 Z`;

      // Purchases path
      this.purchasesPath = `M ${this.chartPoints[0].x} ${this.chartPoints[0].purchasesY} ` +
        this.chartPoints.slice(1).map(p => `L ${p.x} ${p.purchasesY}`).join(' ');

      this.purchasesAreaPath = `${this.purchasesPath} L ${this.chartPoints[this.chartPoints.length - 1].x} 180 L ${this.chartPoints[0].x} 180 Z`;
    }
  }

  setMainTab(tab: 'dashboard' | 'sqlite') {
    this.activeMainTab = tab;
  }

  setTab(tab: 'contacts' | 'items' | 'accounts' | 'journal') {
    this.activeTab = tab;
  }

  getDocNumberPrefix(type: string): string {
    switch (type) {
      case 'quote': return 'DEV-2026-0';
      case 'bl': return 'BL-2026-0';
      case 'bc': return 'BC-2026-0';
      case 'purchase_order': return 'BC-ACH-2026-0';
      case 'receipt': return 'BR-2026-0';
      case 'bill': return 'FAC-ACH-2026-0';
      default: return 'FAC-2026-0';
    }
  }

  getDocTypeDisplay(type: string): string {
    switch (type) {
      case 'quote': return 'Devis client';
      case 'invoice': return 'Facture de vente';
      case 'bl': return 'Bon de livraison';
      case 'bc': return 'Bon de commande client';
      case 'purchase_order': return 'Commande fournisseur';
      case 'receipt': return 'Bon de réception';
      case 'bill': return 'Facture d\'achat';
      default: return type;
    }
  }

  getStatusDisplay(status: string): string {
    switch (status) {
      case 'paid': return 'Payée';
      case 'pending': return 'En attente';
      case 'overdue': return 'En retard';
      case 'draft': return 'Brouillon';
      case 'accepted': return 'Accepté';
      case 'declined': return 'Refusé';
      case 'delivered': return 'Livré';
      default: return status;
    }
  }

  // --- CRUD Actions ---

  async addContact() {
    if (!this.newContact.name) {
      this.toastService.warning('Veuillez entrer un nom.');
      return;
    }
    try {
      await this.db.createContact(this.newContact);
      this.newContact = { name: '', type: 'client', tax_id: '', email: '', address: '' };
      await this.refreshAll();
      this.toastService.success('Contact enregistré avec succès !');
    } catch (e) {
      this.toastService.error('Erreur: ' + e);
    }
  }

  async deleteContact(id: number) {
    if (confirm('Supprimer ce contact ?')) {
      try {
        await this.db.deleteContact(id);
        await this.refreshAll();
        this.toastService.success('Contact supprimé avec succès.');
      } catch (e) {
        this.toastService.error('Erreur (liée à des factures existantes ?): ' + e);
      }
    }
  }

  async addItem() {
    if (!this.newItem.sku || !this.newItem.description) {
      this.toastService.warning('Veuillez entrer un SKU et une désignation.');
      return;
    }
    try {
      await this.db.createItem(this.newItem);
      this.newItem = { sku: '', description: '', price: 0, tax_rate_id: '20', type: 'good', unit: '' };
      await this.refreshAll();
      this.toastService.success('Article ajouté au catalogue !');
    } catch (e) {
      this.toastService.error('Erreur: ' + e);
    }
  }

  async deleteItem(id: number) {
    if (confirm('Supprimer cet article ?')) {
      try {
        await this.db.deleteItem(id);
        await this.refreshAll();
        this.toastService.success('Article supprimé avec succès.');
      } catch (e) {
        this.toastService.error('Erreur (lié à des factures existantes ?): ' + e);
      }
    }
  }

  async addAccount() {
    if (!this.newAccount.code || !this.newAccount.name) {
      this.toastService.warning('Veuillez spécifier le code et le libellé du compte.');
      return;
    }
    try {
      await this.db.createAccount(this.newAccount);
      this.newAccount = { code: '', name: '', type: 'asset' };
      await this.refreshAll();
      this.toastService.success('Compte ajouté au Plan Comptable !');
    } catch (e) {
      this.toastService.error('Erreur: ' + e);
    }
  }

  getAccountTypeDisplay(type: string): string {
    switch (type?.toLowerCase()) {
      case 'asset': return 'Actif';
      case 'liability': return 'Passif';
      case 'revenue': return 'Produit';
      case 'expense': return 'Charge';
      default: return type;
    }
  }
}
