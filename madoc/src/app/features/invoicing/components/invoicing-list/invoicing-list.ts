import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DbService, Document, DocumentDetails, Contact } from '../../../../core/services/db.service';
import { ToastService } from '../../../../core/services/toast.service';

@Component({
  selector: 'app-invoicing-list',
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './invoicing-list.html',
  styleUrl: './invoicing-list.css',
})
export class InvoicingList implements OnInit {
  documents: Document[] = [];
  filteredDocuments: Document[] = [];
  docType: 'quote' | 'invoice' | 'bl' | 'purchase_order' | 'receipt' | 'bill' = 'invoice';

  searchTerm: string = '';
  statusFilter: string = 'all';

  // KPI Calculations
  totalAmount = 0;
  totalPaid = 0;
  totalPending = 0;
  totalOverdue = 0;
  totalDraft = 0;
  totalAccepted = 0;
  totalDeclined = 0;
  totalDelivered = 0;

  // Print Preview state
  showPrintModal = false;
  selectedDocDetails: DocumentDetails | null = null;
  selectedContact: Contact | null = null;
  printSubtotal = 0;
  printTax = 0;

  companySettings = {
    name: 'MADOC Enterprise SARL',
    taxId: 'IF-987654',
    ice: 'ICE-112233445566',
    email: 'contact@madoc.ma',
    phone: '+212 522-123456',
    address: 'Boulevard Anfa, Résidence Fleurs, Casablanca, Maroc',
    logoText: 'ME'
  };

  printSettings = {
    template: 'modern',
    accentColor: 'indigo'
  };

  // Dynamic Headings
  pageTitle: string = 'Factures de Vente';
  pageSubtitle: string = 'Gérez la facturation de vos clients et suivez les règlements.';
  newLink: string = '/sales/invoices/new';
  newButtonText: string = '+ Nouvelle Facture';

  constructor(
    private dbService: DbService, 
    private route: ActivatedRoute,
    private toastService: ToastService
  ) {}

  async ngOnInit() {
    this.route.url.subscribe(async url => {
      // Find active path from parent/child segments
      const fullUrl = this.route.snapshot.pathFromRoot
        .map(segment => segment.url.map(s => s.path).join('/'))
        .filter(p => p !== '')
        .join('/');

      if (fullUrl.includes('quotes')) {
        this.docType = 'quote';
        this.pageTitle = 'Devis de Vente';
        this.pageSubtitle = 'Gérez vos devis clients, propositions et estimations tarifaires.';
        this.newLink = '/sales/quotes/new';
        this.newButtonText = '+ Nouveau Devis';
      } else if (fullUrl.includes('deliveries')) {
        this.docType = 'bl';
        this.pageTitle = 'Bons de Livraison (BL)';
        this.pageSubtitle = 'Suivez les sorties de stock et les livraisons aux clients.';
        this.newLink = '/sales/deliveries/new';
        this.newButtonText = '+ Nouveau BL';
      } else if (fullUrl.includes('purchases/orders')) {
        this.docType = 'purchase_order';
        this.pageTitle = 'Commandes Fournisseurs';
        this.pageSubtitle = 'Gérez les bons de commande envoyés à vos fournisseurs.';
        this.newLink = '/purchases/orders/new';
        this.newButtonText = '+ Nouvelle Commande';
      } else if (fullUrl.includes('purchases/receipts')) {
        this.docType = 'receipt';
        this.pageTitle = 'Bons de Réception (BR)';
        this.pageSubtitle = 'Suivez les réceptions de marchandises de vos fournisseurs.';
        this.newLink = '/purchases/receipts/new';
        this.newButtonText = '+ Nouveau BR';
      } else if (fullUrl.includes('purchases/bills')) {
        this.docType = 'bill';
        this.pageTitle = 'Factures d\'Achat';
        this.pageSubtitle = 'Gérez les factures de vos fournisseurs et suivez les règlements.';
        this.newLink = '/purchases/bills/new';
        this.newButtonText = '+ Nouvelle Facture d\'Achat';
      } else {
        this.docType = 'invoice';
        this.pageTitle = 'Factures de Vente';
        this.pageSubtitle = 'Gérez la facturation de vos clients et suivez les règlements.';
        this.newLink = '/sales/invoices/new';
        this.newButtonText = '+ Nouvelle Facture';
      }
      
      await this.loadDocuments();
    });
  }

  async loadDocuments() {
    try {
      this.documents = await this.dbService.getDocuments(this.docType);
      
      // Post-process overdue status dynamically for invoices and sanitize statuses for other types
      const todayStr = new Date().toISOString().substring(0, 10);
      for (const doc of this.documents) {
        if (this.docType === 'invoice' || this.docType === 'bill') {
          if (doc.status === 'pending' && doc.due_date && doc.due_date < todayStr) {
            doc.status = 'overdue';
          } else if (doc.status === 'accepted' || doc.status === 'declined' || doc.status === 'delivered') {
            doc.status = 'pending';
          }
        } else if (this.docType === 'quote' || this.docType === 'purchase_order') {
          if (doc.status === 'overdue' || doc.status === 'paid' || doc.status === 'delivered') {
            doc.status = 'pending';
          }
        } else if (this.docType === 'bl' || this.docType === 'receipt') {
          if (doc.status === 'overdue' || doc.status === 'paid' || doc.status === 'accepted' || doc.status === 'declined') {
            doc.status = 'pending';
          }
        }
      }

      this.calculateSummaryStats();
      this.filterDocuments();
    } catch (e) {
      console.error(`Failed to load ${this.docType} from SQLite:`, e);
      this.toastService.error(`Erreur de chargement des documents : ${e}`);
    }
  }

  calculateSummaryStats() {
    this.totalAmount = 0;
    this.totalPaid = 0;
    this.totalPending = 0;
    this.totalOverdue = 0;
    this.totalDraft = 0;
    this.totalAccepted = 0;
    this.totalDeclined = 0;
    this.totalDelivered = 0;

    for (const doc of this.documents) {
      this.totalAmount += doc.total_amount || 0;
      if (doc.status === 'paid') {
        this.totalPaid += doc.total_amount || 0;
      } else if (doc.status === 'pending') {
        this.totalPending += doc.total_amount || 0;
      } else if (doc.status === 'overdue') {
        this.totalOverdue += doc.total_amount || 0;
      } else if (doc.status === 'draft') {
        this.totalDraft += doc.total_amount || 0;
      } else if (doc.status === 'accepted') {
        this.totalAccepted += doc.total_amount || 0;
      } else if (doc.status === 'declined') {
        this.totalDeclined += doc.total_amount || 0;
      } else if (doc.status === 'delivered') {
        this.totalDelivered += doc.total_amount || 0;
      }
    }
  }

  filterDocuments() {
    this.filteredDocuments = this.documents.filter(doc => {
      const docNum = this.getDocNumberPrefix() + doc.id;
      const clientName = doc.contact_name || '';
      
      const matchesSearch = !this.searchTerm ||
        clientName.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        doc.id?.toString().includes(this.searchTerm) ||
        docNum.toLowerCase().includes(this.searchTerm.toLowerCase());

      const matchesStatus = this.statusFilter === 'all' || doc.status === this.statusFilter;

      return matchesSearch && matchesStatus;
    });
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

  getDocNumberPrefix(): string {
    switch (this.docType) {
      case 'quote': return 'DEV-2026-0';
      case 'bl': return 'BL-2026-0';
      case 'purchase_order': return 'BC-ACH-2026-0';
      case 'receipt': return 'BR-2026-0';
      case 'bill': return 'FAC-ACH-2026-0';
      default: return 'FAC-2026-0';
    }
  }

  async deleteDocument(id: number) {
    const term = this.docType === 'quote' ? 'ce devis' : 
                 this.docType === 'bl' ? 'ce bon de livraison' : 
                 this.docType === 'purchase_order' ? 'ce bon de commande' : 
                 this.docType === 'receipt' ? 'ce bon de réception' : 
                 this.docType === 'bill' ? 'cette facture d\'achat' : 'cette facture';
    if (confirm(`Voulez-vous vraiment supprimer ${term} ?`)) {
      try {
        await this.dbService.deleteDocument(id);
        this.toastService.success('Document supprimé avec succès.');
        await this.loadDocuments();
      } catch (e) {
        this.toastService.error('Erreur lors de la suppression: ' + e);
      }
    }
  }

  async markAsPaid(id: number) {
    try {
      await this.dbService.updateDocumentStatus(id, 'paid');
      this.toastService.success('Document marqué comme réglé/payé.');
      await this.loadDocuments();
    } catch (e) {
      this.toastService.error('Erreur lors du règlement: ' + e);
    }
  }

  async printDocument(id: number) {
    try {
      const details = await this.dbService.getDocumentDetails(id);
      this.selectedDocDetails = details;

      // Calculate subtotals
      let subtotal = 0;
      let tax = 0;
      for (const line of details.lines) {
        const base = line.quantity * line.unit_price - (line.discount || 0);
        subtotal += base;
        tax += line.tax_amount || 0;
      }
      this.printSubtotal = subtotal;
      this.printTax = tax;

      // Load client details
      const contacts = await this.dbService.getContacts();
      this.selectedContact = contacts.find(c => c.id === details.document.contact_id) || null;

      // Load company profile & print styling
      const savedCompany = localStorage.getItem('madoc_company_settings');
      if (savedCompany) {
        this.companySettings = JSON.parse(savedCompany);
      }
      const savedPrint = localStorage.getItem('madoc_print_settings');
      if (savedPrint) {
        this.printSettings = JSON.parse(savedPrint);
      }

      this.showPrintModal = true;
    } catch (e) {
      this.toastService.error('Erreur lors de la préparation de l\'impression: ' + e);
    }
  }

  closePrintModal() {
    this.showPrintModal = false;
    this.selectedDocDetails = null;
    this.selectedContact = null;
  }

  triggerPrint() {
    window.print();
  }
}
