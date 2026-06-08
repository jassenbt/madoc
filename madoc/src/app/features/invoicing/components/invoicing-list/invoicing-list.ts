import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';
let vfsObj = null;
if (pdfFonts) {
  if ((pdfFonts as any).pdfMake && (pdfFonts as any).pdfMake.vfs) {
    vfsObj = (pdfFonts as any).pdfMake.vfs;
  } else if ((pdfFonts as any).default && (pdfFonts as any).default.pdfMake && (pdfFonts as any).default.pdfMake.vfs) {
    vfsObj = (pdfFonts as any).default.pdfMake.vfs;
  } else if ((pdfFonts as any).default && (pdfFonts as any).default.vfs) {
    vfsObj = (pdfFonts as any).default.vfs;
  } else if ((pdfFonts as any).vfs) {
    vfsObj = (pdfFonts as any).vfs;
  } else {
    vfsObj = (pdfFonts as any);
  }
}

if (pdfMake) {
  (pdfMake as any).vfs = vfsObj;
  if ((pdfMake as any).default) {
    (pdfMake as any).default.vfs = vfsObj;
  }

  const fontsObj = {
    Roboto: {
      normal: 'Roboto-Regular.ttf',
      bold: 'Roboto-Medium.ttf',
      italic: 'Roboto-Italic.ttf',
      bolditalic: 'Roboto-MediumItalic.ttf',
      bolditalics: 'Roboto-MediumItalic.ttf'
    }
  };
  (pdfMake as any).fonts = fontsObj;
  if ((pdfMake as any).default) {
    (pdfMake as any).default.fonts = fontsObj;
  }
}
import { ActivatedRoute, Router, RouterModule, NavigationEnd } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { invoke } from '@tauri-apps/api/core';
import { DbService, Document, DocumentDetails, Contact } from '../../../../core/services/db.service';
import { ToastService } from '../../../../core/services/toast.service';
import { ConfirmModal } from '../../../../shared/components/confirm-modal/confirm-modal';

@Component({
  selector: 'app-invoicing-list',
  imports: [CommonModule, RouterModule, FormsModule, ConfirmModal],
  templateUrl: './invoicing-list.html',
  styleUrl: './invoicing-list.css',
})
export class InvoicingList implements OnInit {
  documents: Document[] = [];
  filteredDocuments: Document[] = [];
  docType: 'quote' | 'invoice' | 'bl' | 'purchase_order' | 'receipt' | 'bill' | 'bc' = 'invoice';

  searchTerm: string = '';
  statusFilter: string = 'all';
  dateFrom: string = '';
  dateTo: string = '';

  isConfirmModalOpen = false;
  confirmModalTitle = '';
  confirmModalMessage = '';
  confirmDocIdToDelete: number | null = null;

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
    name: 'MADOC Enterprise',
    taxId: '98765432',
    ice: '112233445566778',
    email: 'contact@madoc.ma',
    phone: '+212 522-123456',
    address: 'Boulevard Anfa, Résidence Fleurs, Casablanca, Maroc',
    logoText: 'ME',
    logoUrl: '',
    legalForm: 'S.A.R.L.',
    capitalSocial: '100 000 DHS',
    rc: 'RC Casablanca 123456',
    tp: '34123456',
    rib: '007780000000000000000012'
  };

  printSettings = {
    template: 'classique',
    accentColor: 'indigo',
    letterhead: false
  };

  printOptions = {
    showLogo: true,
    showSigs: true,
    showBank: true,
    logoSize: 'md',       // 'sm' | 'md' | 'lg'
    logoAlign: 'left',    // 'left' | 'center' | 'right'
    density: 'normal',    // 'compact' | 'normal' | 'spacious'
    fontSizeScale: 'medium', // 'small' | 'medium' | 'large'
    marginSize: 'normal',    // 'compact' | 'normal' | 'wide'
    pageLayout: 'auto',      // 'auto' | 'force-single'
    showSpelledAmount: true,
    showFooter: true
  };

  // Attachment (for Factures d'Achat)
  billAttachmentPath: string = '';
  billAttachmentName: string = '';

  // Dynamic Metadata Fields
  selectedDocMetadata: any[] = [];
  selectedDocMetadataValues: { [key: string]: any } = {};

  // Dynamic Headings
  pageTitle: string = 'Factures de Vente';
  pageSubtitle: string = 'Gérez la facturation de vos clients et suivez les règlements.';
  newLink: string = '/sales/invoices/new';
  newButtonText: string = '+ Nouvelle Facture';

  bypassEditing = false;

  // Status transition modal state
  showStatusModal = false;
  statusModalDoc: Document | null = null;
  statusChangeReason = '';
  pendingStatusTarget = '';

  readonly STATUS_TRANSITIONS: Record<string, Record<string, { status: string; label: string; icon: string; variant: string }[]>> = {
    invoice: {
      draft: [
        { status: 'pending', label: 'Émettre la facture', icon: 'paper-airplane', variant: 'primary' }
      ],
      pending: [
        { status: 'paid', label: 'Régler la facture', icon: 'check-circle', variant: 'success' },
        { status: 'cancelled', label: 'Annuler (Créer Avoir)', icon: 'x-circle', variant: 'danger' }
      ],
      paid: [],
      overdue: [
        { status: 'paid', label: 'Régler la facture', icon: 'check-circle', variant: 'success' },
        { status: 'cancelled', label: 'Annuler (Créer Avoir)', icon: 'x-circle', variant: 'danger' }
      ],
      cancelled: []
    },
    bill: {
      draft: [
        { status: 'pending', label: 'Enregistrer / Valider', icon: 'check', variant: 'primary' }
      ],
      pending: [
        { status: 'paid', label: 'Marquer Payée', icon: 'check-circle', variant: 'success' },
        { status: 'cancelled', label: 'Annuler', icon: 'x-circle', variant: 'danger' }
      ],
      paid: [],
      overdue: [
        { status: 'paid', label: 'Marquer Payée', icon: 'check-circle', variant: 'success' },
        { status: 'cancelled', label: 'Annuler', icon: 'x-circle', variant: 'danger' }
      ],
      cancelled: []
    },
    quote: {
      draft: [
        { status: 'pending', label: 'Envoyer au client', icon: 'paper-airplane', variant: 'primary' }
      ],
      pending: [
        { status: 'accepted', label: 'Accepter le devis', icon: 'check-circle', variant: 'success' },
        { status: 'declined', label: 'Refuser le devis', icon: 'x-circle', variant: 'danger' }
      ],
      accepted: [
        { status: 'declined', label: 'Annuler acceptation (Refuser)', icon: 'x-circle', variant: 'warning' }
      ],
      declined: [
        { status: 'pending', label: 'Remettre en attente', icon: 'arrow-path', variant: 'secondary' }
      ]
    },
    bl: {
      draft: [
        { status: 'pending', label: 'Valider le BL', icon: 'check', variant: 'primary' }
      ],
      pending: [
        { status: 'delivered', label: 'Marquer Livré', icon: 'truck', variant: 'success' }
      ],
      delivered: []
    },
    receipt: {
      draft: [
        { status: 'pending', label: 'Valider le BR', icon: 'check', variant: 'primary' }
      ],
      pending: [
        { status: 'delivered', label: 'Marquer Réceptionné', icon: 'archive-box', variant: 'success' }
      ],
      delivered: []
    },
    bc: {
      draft: [
        { status: 'pending', label: 'Confirmer la commande', icon: 'paper-airplane', variant: 'primary' }
      ],
      pending: [
        { status: 'accepted', label: 'Valider la commande', icon: 'check-circle', variant: 'success' },
        { status: 'declined', label: 'Rejeter la commande', icon: 'x-circle', variant: 'danger' }
      ],
      accepted: [],
      declined: []
    },
    purchase_order: {
      draft: [
        { status: 'pending', label: 'Envoyer la commande', icon: 'paper-airplane', variant: 'primary' }
      ],
      pending: [
        { status: 'accepted', label: 'Accuser réception', icon: 'check-circle', variant: 'success' },
        { status: 'declined', label: 'Annuler la commande', icon: 'x-circle', variant: 'danger' }
      ],
      accepted: [],
      declined: []
    }
  };


  constructor(
    private dbService: DbService,
    private route: ActivatedRoute,
    private router: Router,
    private toastService: ToastService
  ) { }

  async ngOnInit() {
    // Initial load
    this.resolveDocTypeAndLoad(this.router.url);

    // React to subsequent route updates in case of component reuse
    this.router.events.subscribe(async event => {
      if (event instanceof NavigationEnd) {
        this.resolveDocTypeAndLoad(this.router.url);
      }
    });
  }

  async resolveDocTypeAndLoad(url: string) {
    this.bypassEditing = localStorage.getItem('madoc_bypass_editing') === 'true';

    if (url.includes('quotes')) {
      this.docType = 'quote';
      this.pageTitle = 'Devis de Vente';
      this.pageSubtitle = 'Gérez vos devis clients, propositions et estimations tarifaires.';
      this.newLink = '/sales/quotes/new';
      this.newButtonText = '+ Nouveau Devis';
    } else if (url.includes('deliveries')) {
      this.docType = 'bl';
      this.pageTitle = 'Bons de Livraison (BL)';
      this.pageSubtitle = 'Suivez les sorties de stock et les livraisons aux clients.';
      this.newLink = '/sales/deliveries/new';
      this.newButtonText = '+ Nouveau BL';
    } else if (url.includes('sales/orders')) {
      this.docType = 'bc';
      this.pageTitle = 'Bons de Commande (BC)';
      this.pageSubtitle = 'Gérez les bons de commande de vos clients.';
      this.newLink = '/sales/orders/new';
      this.newButtonText = '+ Nouveau BC';
    } else if (url.includes('purchases/orders')) {
      this.docType = 'purchase_order';
      this.pageTitle = 'Commandes Fournisseurs';
      this.pageSubtitle = 'Gérez les bons de commande envoyés à vos fournisseurs.';
      this.newLink = '/purchases/orders/new';
      this.newButtonText = '+ Nouvelle Commande';
    } else if (url.includes('purchases/receipts')) {
      this.docType = 'receipt';
      this.pageTitle = 'Bons de Réception (BR)';
      this.pageSubtitle = 'Suivez les réceptions de marchandises de vos fournisseurs.';
      this.newLink = '/purchases/receipts/new';
      this.newButtonText = '+ Nouveau BR';
    } else if (url.includes('purchases/bills')) {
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
  }

  async loadDocuments() {
    try {
      this.documents = await this.dbService.getDocuments(this.docType);

      // Post-process overdue status dynamically for invoices and bills
      const todayStr = new Date().toISOString().substring(0, 10);
      for (const doc of this.documents) {
        if ((this.docType === 'invoice' || this.docType === 'bill') && doc.status === 'pending') {
          if (doc.due_date && doc.due_date < todayStr) {
            doc.status = 'overdue';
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
      const docNum = this.formatDocNumber(doc.type, doc.id, doc.is_avoir, doc.status, doc.doc_number);
      const clientName = doc.contact_name || '';

      const matchesSearch = !this.searchTerm ||
        clientName.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        doc.id?.toString().includes(this.searchTerm) ||
        docNum.toLowerCase().includes(this.searchTerm.toLowerCase());

      const matchesStatus = this.statusFilter === 'all' || doc.status === this.statusFilter;

      const matchesDateFrom = !this.dateFrom || (doc.issue_date && doc.issue_date >= this.dateFrom);
      const matchesDateTo = !this.dateTo || (doc.issue_date && doc.issue_date <= this.dateTo);

      return matchesSearch && matchesStatus && matchesDateFrom && matchesDateTo;
    });
  }

  clearFilters() {
    this.searchTerm = '';
    this.statusFilter = 'all';
    this.dateFrom = '';
    this.dateTo = '';
    this.filterDocuments();
  }

  get hasActiveFilters(): boolean {
    return !!this.searchTerm || this.statusFilter !== 'all' || !!this.dateFrom || !!this.dateTo;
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
      case 'cancelled': return 'Annulée/Corrigée';
      default: return status;
    }
  }

  async loadInvoiceSequenceMaps() {
    // Sequence maps are no longer used — doc numbers are generated and persisted by the backend.
    // This method is kept as a no-op for compatibility during transition.
  }

  formatDocNumber(type: string, id?: number, isAvoir?: number, status?: string, docNumber?: string): string {
    if (status === 'draft') return 'Brouillon';
    if (docNumber) return docNumber;
    if (!id) return '';
    // Fallback for legacy data without doc_number (should not normally be reached after migration)
    const paddedId = id.toString().padStart(4, '0');
    if (type === 'invoice') return isAvoir === 1 ? `AV-${paddedId}` : `FA-${paddedId}`;
    const paddedShort = id.toString().padStart(3, '0');
    switch (type) {
      case 'quote': return `DEV-${paddedShort}`;
      case 'bl': return `BL-${paddedShort}`;
      case 'bc': return `BC-${paddedShort}`;
      case 'purchase_order': return `BC-ACH-${paddedShort}`;
      case 'receipt': return `BR-${paddedShort}`;
      case 'bill': return `FAC-ACH-${paddedShort}`;
      default: return `DOC-${paddedShort}`;
    }
  }

  deleteDocument(id: number) {
    const term = this.docType === 'quote' ? 'ce devis' :
      this.docType === 'bl' ? 'ce bon de livraison' :
        this.docType === 'bc' ? 'ce bon de commande' :
          this.docType === 'purchase_order' ? 'ce bon de commande' :
            this.docType === 'receipt' ? 'ce bon de réception' :
              this.docType === 'bill' ? 'cette facture d\'achat' : 'cette facture';

    this.confirmModalTitle = 'Supprimer le document';
    this.confirmModalMessage = `Voulez-vous vraiment supprimer ${term} ? Cette action est irréversible.`;
    this.confirmDocIdToDelete = id;
    this.isConfirmModalOpen = true;
  }

  async onConfirmDelete() {
    if (this.confirmDocIdToDelete !== null) {
      try {
        await this.dbService.deleteDocument(this.confirmDocIdToDelete);
        this.toastService.success('Document supprimé avec succès.');
        await this.loadDocuments();
      } catch (e) {
        this.toastService.error('Erreur lors de la suppression: ' + e);
      } finally {
        this.isConfirmModalOpen = false;
        this.confirmDocIdToDelete = null;
      }
    }
  }

  onCancelDelete() {
    this.isConfirmModalOpen = false;
    this.confirmDocIdToDelete = null;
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

  async validateQuote(id: number) {
    try {
      await this.dbService.updateDocumentStatus(id, 'accepted');
      this.toastService.success('Devis validé et accepté.');
      await this.loadDocuments();
    } catch (e) {
      this.toastService.error('Erreur lors de la validation du devis: ' + e);
    }
  }

  openStatusModal(doc: Document) {
    this.statusModalDoc = doc;
    this.statusChangeReason = localStorage.getItem(`madoc_status_reason_${doc.id}`) || '';
    this.pendingStatusTarget = '';
    this.showStatusModal = true;
  }

  closeStatusModal() {
    this.showStatusModal = false;
    this.statusModalDoc = null;
    this.statusChangeReason = '';
    this.pendingStatusTarget = '';
  }

  getAllowedTransitions(doc: Document): { status: string; label: string; icon: string; variant: string }[] {
    const type = doc.type || this.docType;
    const currentStatus = doc.status || 'draft';
    let transitions = this.STATUS_TRANSITIONS[type]?.[currentStatus] || [];

    if (type === 'invoice' && doc.is_avoir === 1) {
      transitions = transitions.map(t => {
        if (t.status === 'cancelled') {
          return { ...t, label: "Annuler l'avoir" };
        }
        return t;
      });
    }
    return transitions;
  }

  async applyStatusChange(newStatus: string) {
    if (!this.statusModalDoc || !this.statusModalDoc.id) return;

    if ((newStatus === 'declined' || newStatus === 'cancelled') && this.pendingStatusTarget !== newStatus) {
      this.pendingStatusTarget = newStatus;
      return;
    }

    try {
      await this.dbService.updateDocumentStatus(this.statusModalDoc.id, newStatus);

      if (newStatus === 'declined' || newStatus === 'cancelled') {
        if (this.statusChangeReason.trim()) {
          localStorage.setItem(`madoc_status_reason_${this.statusModalDoc.id}`, this.statusChangeReason.trim());
        } else {
          localStorage.removeItem(`madoc_status_reason_${this.statusModalDoc.id}`);
        }
      }

      // If we are cancelling an avoir (credit note), return the main/parent invoice back to 'pending' (validated) status.
      if (this.statusModalDoc.is_avoir === 1 && newStatus === 'cancelled' && this.statusModalDoc.corrected_invoice_ref) {
        const parentInvoice = await this.findInvoiceByRef(this.statusModalDoc.corrected_invoice_ref);
        if (parentInvoice && parentInvoice.id) {
          await this.dbService.updateDocumentStatus(parentInvoice.id, 'pending');
          this.toastService.success(`La facture d'origine ${parentInvoice.doc_number} a été rétablie au statut En attente.`);
        }
      }

      this.toastService.success(`Statut mis à jour : ${this.getStatusDisplay(newStatus)}`);
      this.closeStatusModal();
      await this.loadDocuments();
    } catch (e) {
      this.toastService.error('Erreur lors du changement de statut : ' + e);
    }
  }

  async findInvoiceByRef(ref: string): Promise<Document | null> {
    if (!ref) return null;
    try {
      const allInvoices = await this.dbService.getDocuments('invoice');
      const found = allInvoices.find(inv => inv.doc_number === ref);
      return found || null;
    } catch (e) {
      console.error('Error finding parent invoice by reference:', e);
    }
    return null;
  }

  exportCsv() {
    const isAchat = ['purchase_order', 'receipt', 'bill'].includes(this.docType);
    const partnerLabel = isAchat ? 'Fournisseur' : 'Client';
    const docTypeLabel = this.docType === 'invoice' ? 'Factures' :
      this.docType === 'quote' ? 'Devis' :
      this.docType === 'bl' ? 'Bons de Livraison' :
      this.docType === 'bc' ? 'Bons de Commande' :
      this.docType === 'purchase_order' ? 'Commandes Fournisseurs' :
      this.docType === 'receipt' ? 'Bons de Réception' :
      this.docType === 'bill' ? 'Factures Achat' : 'Documents';

    const rows: string[] = [
      `N° Document,${partnerLabel},Date,Montant TTC (MAD),Statut`
    ];

    for (const doc of this.filteredDocuments) {
      const docNum = this.formatDocNumber(doc.type, doc.id, doc.is_avoir, doc.status, doc.doc_number);
      rows.push([
        `"${docNum}"`,
        `"${(doc.contact_name || '').replace(/"/g, '""')}"`,
        doc.issue_date || '',
        (doc.total_amount || 0).toFixed(2),
        `"${this.getStatusDisplay(doc.status)}"`,
      ].join(','));
    }

    const csvContent = rows.join('\n');
    const bytes = new TextEncoder().encode(csvContent);
    const bytesArray = Array.from(bytes);
    const filename = `${docTypeLabel.toLowerCase().replace(/\s+/g, '-')}-${new Date().toISOString().substring(0, 10)}.csv`;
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

  getWorkflowSteps(docType: string): string[] {
    switch (docType) {
      case 'invoice':
      case 'bill':
        return ['draft', 'pending', 'paid'];
      case 'quote':
      case 'bc':
      case 'purchase_order':
        return ['draft', 'pending', 'accepted'];
      case 'bl':
      case 'receipt':
        return ['draft', 'pending', 'delivered'];
      default:
        return ['draft', 'pending'];
    }
  }

  getStepIndex(docType: string, status: string): number {
    const steps = this.getWorkflowSteps(docType);
    const idx = steps.indexOf(status);
    if (idx !== -1) return idx;

    if (status === 'declined' || status === 'cancelled') {
      return steps.length - 1;
    }
    return 0;
  }

  isTerminalStatus(status: string): boolean {
    return ['paid', 'cancelled', 'declined', 'delivered', 'accepted'].includes(status);
  }

  onGenerateSelect(event: Event, doc: Document) {
    const select = event.target as HTMLSelectElement;
    const targetType = select.value;
    if (!targetType) return;

    select.value = '';

    let routePath = '/sales/invoices/new';
    let queryParams: any = {
      fromDocId: doc.id,
      targetType: targetType
    };

    if (targetType === 'avoir') {
      routePath = '/sales/invoices/new';
      queryParams = {
        fromDocId: doc.id,
        targetType: 'invoice',
        isAvoir: 'true'
      };
    } else if (targetType === 'quote') {
      routePath = '/sales/quotes/new';
    } else if (targetType === 'bc') {
      routePath = '/sales/orders/new';
    } else if (targetType === 'bl') {
      routePath = '/sales/deliveries/new';
    } else if (targetType === 'purchase_order') {
      routePath = '/purchases/orders/new';
    } else if (targetType === 'receipt') {
      routePath = '/purchases/receipts/new';
    } else if (targetType === 'bill') {
      routePath = '/purchases/bills/new';
    }

    this.router.navigate([routePath], {
      queryParams: queryParams
    });
  }

  async printDocument(id: number) {
    try {
      const details = await this.dbService.getDocumentDetails(id);
      this.selectedDocDetails = details;

      // Calculate subtotals safely
      let subtotal = 0;
      let tax = 0;
      for (const line of details.lines) {
        const qty = line.quantity || 0;
        const price = line.unit_price || 0;
        const disc = line.discount || 0;
        const base = qty * price - disc;
        subtotal += base;
        tax += line.tax_amount || 0;
      }
      this.printSubtotal = isNaN(subtotal) ? 0 : subtotal;
      this.printTax = isNaN(tax) ? 0 : tax;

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
      const savedOptions = localStorage.getItem('madoc_print_options');
      if (savedOptions) {
        try {
          this.printOptions = {
            ...this.printOptions,
            ...JSON.parse(savedOptions)
          };
        } catch (e) {
          console.error('Failed to parse print options:', e);
        }
      }

      // Load custom metadata fields and values for this document
      const savedMetaSettings = localStorage.getItem('madoc_document_metadata_settings');
      const savedMetaVals = localStorage.getItem(`madoc_doc_metadata_values_${id}`);
      this.selectedDocMetadataValues = savedMetaVals ? JSON.parse(savedMetaVals) : {};

      if (savedMetaSettings) {
        try {
          const parsed = JSON.parse(savedMetaSettings);
          const setting = parsed.find((s: any) => s.docType === details.document.type);
          const fields = setting ? setting.fields : [];
          this.selectedDocMetadata = fields.filter((f: any) => this.selectedDocMetadataValues[f.key] !== undefined && this.selectedDocMetadataValues[f.key].toString().trim() !== '');
        } catch (e) {
          console.error('Failed to parse metadata print settings:', e);
          this.selectedDocMetadata = [];
        }
      } else {
        this.selectedDocMetadata = [];
      }

      this.showPrintModal = true;

      // Load attachment for bills
      if (details.document.type === 'bill' && details.document.id) {
        const attachKey = `madoc_bill_attachment_${details.document.id}`;
        const saved = localStorage.getItem(attachKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          this.billAttachmentPath = parsed.path || '';
          this.billAttachmentName = parsed.name || '';
        } else {
          this.billAttachmentPath = '';
          this.billAttachmentName = '';
        }
      } else {
        this.billAttachmentPath = '';
        this.billAttachmentName = '';
      }
    } catch (e) {
      this.toastService.error('Erreur lors de la préparation de l\'impression: ' + e);
    }
  }

  hasBottomMetadata(): boolean {
    return this.selectedDocMetadata.some(f => f.position === 'bottom');
  }

  hasTopMetadata(): boolean {
    return this.selectedDocMetadata.some(f => f.position !== 'bottom');
  }

  closePrintModal() {
    this.showPrintModal = false;
    this.selectedDocDetails = null;
    this.selectedContact = null;
    this.billAttachmentPath = '';
    this.billAttachmentName = '';
  }

  triggerPrint() {
    this.openPdf();
  }

  generatePdfDefinition(details: DocumentDetails): any {
    const doc = details.document;
    const docNumber = this.formatDocNumber(doc.type, doc.id, doc.is_avoir, doc.status, doc.doc_number);
    const docTypeLabel = doc.type === 'invoice' && doc.is_avoir === 1 ? "BON D'AVOIR" :
      doc.type === 'invoice' ? "FACTURE" :
        doc.type === 'quote' ? "DEVIS" :
          doc.type === 'bl' ? "BON DE LIVRAISON" :
            doc.type === 'bc' ? "BON DE COMMANDE" :
              doc.type === 'purchase_order' ? "BON DE COMMANDE" :
                doc.type === 'receipt' ? "BON DE RÉCEPTION" :
                  doc.type === 'bill' ? "FACTURE D'ACHAT" : (doc.type as string).toUpperCase();

    const partnerName = doc.contact_name || '';

    // Détermination du rôle (Client ou Fournisseur)
    const isAchat = ['purchase_order', 'receipt', 'bill'].includes(doc.type);
    const partnerRoleLabel = isAchat ? 'FOURNISSEUR :' : 'CLIENT :';

    // Dynamic Metadata extraction with accents/casing fallbacks
    const entiteAchat = this.selectedDocMetadataValues['entite_d_achat'] || this.selectedDocMetadataValues['entite_achat'] || this.selectedDocMetadataValues['entité_d_achat'] || this.companySettings.name;
    const refContractuelle = this.selectedDocMetadataValues['reference_contractuelle'] || this.selectedDocMetadataValues['référence_contractuelle'] || doc.devis_ref || '';
    const noDa = this.selectedDocMetadataValues['no_da'] || doc.bc_ref || '';

    const modalitePaiement = this.selectedDocMetadataValues['modalite_de_paiement'] || this.selectedDocMetadataValues['modalite_paiement'] || this.selectedDocMetadataValues['modalité_de_paiement'];
    const delaiLivraison = this.selectedDocMetadataValues['delai_de_livraison'] || this.selectedDocMetadataValues['delai_livraison'] || this.selectedDocMetadataValues['délai_de_livraison'];
    const controleQualite = this.selectedDocMetadataValues['controle_qualite'] || this.selectedDocMetadataValues['contrôle_qualité'];

    let supplierName = partnerName.toUpperCase();
    let supplierIce = this.selectedContact?.ice ? `ICE : ${this.selectedContact.ice}` : '';
    let supplierIf = this.selectedContact?.tax_id ? `I.F : ${this.selectedContact.tax_id}` : '';
    let supplierAddress = this.selectedContact?.address || '';

    // Build dynamic metadata lines to avoid printing empty placeholders
    const metadataLines: any[] = [];

    // 0. Facture d'Origine for Avoirs
    if (doc.is_avoir === 1 && doc.corrected_invoice_ref) {
      metadataLines.push({
        text: [
          { text: 'FACTURE D\'ORIGINE : ', bold: true, fontSize: 8.5, color: '#E53E3E' },
          { text: doc.corrected_invoice_ref.toUpperCase(), bold: true, fontSize: 8.5, color: '#E53E3E' }
        ],
        margin: [0, 0, 0, 6]
      });
    }

    const objetVal = this.selectedDocMetadataValues['objet'] || this.selectedDocMetadataValues['subject'];

    // 2. Contract Reference
    if (refContractuelle) {
      metadataLines.push({
        text: [
          { text: 'RÉF. CONTRAT : ', bold: true, fontSize: 8.5, color: '#1A1A1A' },
          { text: refContractuelle, fontSize: 8.5, color: '#4A5568' }
        ],
        margin: [0, 0, 0, 4]
      });
    }

    // 3. DA Number / PO Ref
    if (noDa) {
      metadataLines.push({
        text: [
          { text: 'N° DA / BC : ', bold: true, fontSize: 8.5, color: '#1A1A1A' },
          { text: noDa, fontSize: 8.5, color: '#4A5568' }
        ],
        margin: [0, 0, 0, 10]
      });
    }

    // 4. Other dynamic custom metadata fields
    for (const field of this.selectedDocMetadata) {
      if (field.position !== 'bottom' && !['objet', 'subject', 'entite_d_achat', 'entite_achat', 'entité_d_achat', 'reference_contractuelle', 'référence_contractuelle', 'no_da', 'modalite_de_paiement', 'modalite_paiement', 'modalité_de_paiement', 'delai_de_livraison', 'delai_livraison', 'délai_de_livraison', 'controle_qualite', 'contrôle_qualité'].includes(field.key)) {
        const val = this.selectedDocMetadataValues[field.key];
        if (val) {
          metadataLines.push({
            text: [
              { text: `${field.label.toUpperCase()} : `, bold: true, fontSize: 8.5, color: '#1A1A1A' },
              { text: val.toString(), fontSize: 8.5, color: '#4A5568' }
            ],
            margin: [0, 0, 0, 4]
          });
        }
      }
    }

    // Build items table rows
    const tableBody = [];
    // Table headers (Exactly 8 columns)
    const tableHeaders = [
      { text: 'Désignation', bold: true, fontSize: 8.5, fillColor: '#F7FAFC', margin: [0, 4, 0, 4] },
      { text: 'Qté', bold: true, fontSize: 8.5, alignment: 'center', fillColor: '#F7FAFC', margin: [0, 4, 0, 4] },
      { text: 'Unité', bold: true, fontSize: 8.5, alignment: 'center', fillColor: '#F7FAFC', margin: [0, 4, 0, 4] },
      { text: 'PU HT', bold: true, fontSize: 8.5, alignment: 'right', fillColor: '#F7FAFC', margin: [0, 4, 0, 4] },
      { text: 'Remise', bold: true, fontSize: 8.5, alignment: 'right', fillColor: '#F7FAFC', margin: [0, 4, 0, 4] },
      { text: 'Taux TVA', bold: true, fontSize: 8.5, alignment: 'center', fillColor: '#F7FAFC', margin: [0, 4, 0, 4] },
      { text: 'Mnt. TVA', bold: true, fontSize: 8.5, alignment: 'right', fillColor: '#F7FAFC', margin: [0, 4, 0, 4] },
      { text: 'MNT HT', bold: true, fontSize: 8.5, alignment: 'right', fillColor: '#F7FAFC', margin: [0, 4, 0, 4] }
    ];
    tableBody.push(tableHeaders);

    // Lines
    for (const line of details.lines) {
      const lineTotal = line.quantity * line.unit_price - (line.discount || 0);
      const tvaRate = line.tax_amount > 0 ? '20%' : '0%';
      const row = [
        {
          stack: [
            { text: line.item_description || line.item_sku || '', bold: true, fontSize: 8.5 },
            {
              text: [
                line.item_sku ? { text: `Réf : ${line.item_sku}`, fontSize: 7.5, color: '#718096' } : null,
                line.item_sku && line.description && line.description !== line.item_description ? { text: '  |  ', fontSize: 7.5, color: '#CBD5E0' } : null,
                line.description && line.description !== line.item_description ? { text: line.description, fontSize: 7.5, color: '#4A5568' } : null
              ].filter(Boolean),
              margin: [0, 2, 0, 0]
            }
          ],
          margin: [0, 2, 0, 2]
        },
        { text: (line.quantity || 0).toString(), alignment: 'center', fontSize: 8.0, margin: [0, 2, 0, 2] },
        { text: line.unit || 'U', alignment: 'center', fontSize: 8.0, margin: [0, 2, 0, 2] },
        { text: this.formatNumber(line.unit_price), alignment: 'right', fontSize: 7.5, margin: [0, 2, 0, 2], noWrap: true },
        { text: line.discount > 0 ? this.formatNumber(line.discount) : '—', alignment: 'right', fontSize: 7.5, margin: [0, 2, 0, 2], noWrap: true },
        { text: tvaRate, alignment: 'center', fontSize: 8.0, margin: [0, 2, 0, 2], noWrap: true },
        { text: line.tax_amount > 0 ? this.formatNumber(line.tax_amount) : '—', alignment: 'right', fontSize: 7.5, margin: [0, 2, 0, 2], noWrap: true },
        { text: this.formatNumber(lineTotal), alignment: 'right', fontSize: 7.5, margin: [0, 2, 0, 2], noWrap: true }
      ];
      tableBody.push(row);
    }

    // Pad table with empty rows to create a beautiful, spacious corporate look (Exactly 8 columns)
    while (tableBody.length < 6) {
      tableBody.push([
        { text: '', margin: [0, 8, 0, 8] },
        { text: '' },
        { text: '' },
        { text: '' },
        { text: '' },
        { text: '' },
        { text: '' },
        { text: '' }
      ]);
    }

    // Totals Table Box - Slightly wider to fit large numbers comfortably
    const totalsTable = {
      table: {
        widths: [100, 95],
        body: [
          [
            { text: 'Total HT', bold: true, fontSize: 8.5, alignment: 'left', margin: [4, 4, 4, 4] },
            { text: `${this.formatNumber(this.printSubtotal)}`, bold: true, fontSize: 8.5, alignment: 'right', margin: [4, 4, 4, 4] }
          ],
          [
            { text: 'Total TVA', bold: true, fontSize: 8.5, alignment: 'left', margin: [4, 4, 4, 4] },
            { text: `${this.formatNumber(this.printTax)}`, bold: true, fontSize: 8.5, alignment: 'right', margin: [4, 4, 4, 4] }
          ],
          [
            { text: 'Total Net TTC', bold: true, fontSize: 9, alignment: 'left', margin: [4, 6, 4, 6], fillColor: '#F7FAFC' },
            { text: `${this.formatNumber(doc.total_amount)}`, bold: true, fontSize: 9, alignment: 'right', margin: [4, 6, 4, 6], fillColor: '#F7FAFC' }
          ]
        ]
      },
      layout: {
        hLineWidth: () => 1,
        vLineWidth: () => 1,
        hLineColor: () => '#E2E8F0', // Softer border color for modern look
        vLineColor: () => '#E2E8F0'
      }
    };

    // Header Left brand / logo logic (Using 'fit' to prevent distortion)
    let headerLogo: any = null;
    if (this.printOptions.showLogo && this.companySettings.logoUrl) {
      headerLogo = {
        image: this.companySettings.logoUrl,
        fit: [90, 40], // Shrunk to be more compact
        alignment: 'left'
      };
    } else {
      headerLogo = {
        text: this.companySettings.name.toUpperCase(),
        fontSize: 13, // Smaller size
        bold: true,
        color: '#6B2A1A',
        alignment: 'left',
        margin: [0, 2, 0, 0]
      };
    }

    // Header Right - Company info block (professional, no doc type name, compact)
    const headerRight = {
      stack: [
        {
          text: this.companySettings.name.toUpperCase(),
          fontSize: 9.5, // Smaller font size
          bold: true,
          color: '#1A1A1A',
          alignment: 'right'
        },
        this.companySettings.legalForm ? {
          text: `${this.companySettings.legalForm} — Capital ${this.companySettings.capitalSocial || ''}`,
          fontSize: 6.5,
          color: '#718096',
          alignment: 'right',
          margin: [0, 1, 0, 0]
        } : null,
        this.companySettings.address ? {
          text: this.companySettings.address,
          fontSize: 6.5,
          color: '#718096',
          alignment: 'right',
          margin: [0, 1, 0, 0]
        } : null,
        (this.companySettings.phone || this.companySettings.email) ? {
          text: [this.companySettings.phone || '', this.companySettings.phone && this.companySettings.email ? '  •  ' : '', this.companySettings.email || ''],
          fontSize: 6.5,
          color: '#7C6E65',
          alignment: 'right',
          margin: [0, 1, 0, 0]
        } : null,
        this.companySettings.ice ? {
          text: `ICE : ${this.companySettings.ice}`,
          fontSize: 6,
          color: '#A0AEC0',
          alignment: 'right',
          margin: [0, 1, 0, 0]
        } : null
      ].filter(Boolean),
      alignment: 'right'
    };

    // Build bottom terms array dynamically
    const termsStack = [];
    if (modalitePaiement) {
      termsStack.push({
        text: [
          { text: 'MODALITÉ DE PAIEMENT : ', bold: true, fontSize: 8.5, color: '#1A1A1A' },
          { text: modalitePaiement.toUpperCase(), bold: true, fontSize: 8.5, color: '#2B6CB0' }
        ],
        margin: [0, 0, 0, 6]
      });
    }
    if (delaiLivraison) {
      termsStack.push({
        text: [
          { text: 'DÉLAI DE LIVRAISON   : ', bold: true, fontSize: 8.5, color: '#1A1A1A' },
          { text: delaiLivraison.toUpperCase(), fontSize: 8.5, color: '#4A5568' }
        ],
        margin: [0, 0, 0, 6]
      });
    }
    if (controleQualite) {
      termsStack.push({
        text: [
          { text: 'CONTRÔLE QUALITÉ     : ', bold: true, fontSize: 8.5, color: '#1A1A1A' },
          { text: controleQualite, fontSize: 8.5, color: '#4A5568', lineHeight: 1.2 }
        ],
        margin: [0, 0, 0, 6]
      });
    }

    // Custom Bottom Metadata Fields
    for (const field of this.selectedDocMetadata) {
      if (field.position === 'bottom') {
        const val = this.selectedDocMetadataValues[field.key];
        if (val) {
          termsStack.push({
            text: [
              { text: `${field.label.toUpperCase()} : `, bold: true, fontSize: 8.5, color: '#1A1A1A' },
              { text: val.toString(), fontSize: 8.5, color: '#4A5568' }
            ],
            margin: [0, 0, 0, 6]
          });
        }
      }
    }

    const template = this.printSettings.template || 'classique';
    const letterhead = !!this.printSettings.letterhead;

    // Accent color map for 'moderne' template
    const accentMap: Record<string, string> = {
      indigo: '#6366f1', blue: '#3b82f6', emerald: '#10b981', slate: '#64748b'
    };
    const accentHex = accentMap[this.printSettings.accentColor || 'indigo'] || '#6366f1';

    // ── Build header & separator based on template ──────────────────────
    const buildHeader = () => {
      if (letterhead) return []; // Hidden for letterhead mode

      if (template === 'moderne') {
        return [
          // Colored full-width band
          {
            canvas: [
              { type: 'rect', x: -40, y: -30, w: 595, h: 50, color: accentHex }
            ],
            margin: [0, 0, 0, 0]
          },
          {
            columns: [
              {
                stack: [
                  this.printOptions.showLogo && this.companySettings.logoUrl
                    ? { image: this.companySettings.logoUrl, fit: [80, 30], alignment: 'left', margin: [0, -38, 0, 0] }
                    : { text: this.companySettings.name.toUpperCase(), fontSize: 14, bold: true, color: 'white', margin: [0, -38, 0, 0] }
                ],
                width: '*'
              },
              {
                stack: [
                  { text: this.companySettings.name.toUpperCase(), fontSize: 9, bold: true, color: 'white', alignment: 'right' },
                  this.companySettings.address ? { text: this.companySettings.address, fontSize: 6.5, color: 'rgba(255,255,255,0.8)', alignment: 'right', margin: [0, 1, 0, 0] } : null,
                  (this.companySettings.phone || this.companySettings.email) ? { text: [this.companySettings.phone || '', this.companySettings.phone && this.companySettings.email ? '  •  ' : '', this.companySettings.email || ''], fontSize: 6.5, color: 'rgba(255,255,255,0.7)', alignment: 'right', margin: [0, 1, 0, 0] } : null,
                  this.companySettings.ice ? { text: `ICE : ${this.companySettings.ice}`, fontSize: 6, color: 'rgba(255,255,255,0.6)', alignment: 'right', margin: [0, 1, 0, 0] } : null,
                ].filter(Boolean),
                width: 220,
                margin: [0, -38, 0, 0]
              }
            ],
            margin: [0, 0, 0, 14]
          }
        ];
      }

      if (template === 'prestige') {
        return [
          {
            columns: [
              {
                stack: [
                  this.printOptions.showLogo && this.companySettings.logoUrl
                    ? { image: this.companySettings.logoUrl, fit: [80, 30], alignment: 'left' }
                    : { text: this.companySettings.name.toUpperCase(), fontSize: 14, bold: true, color: '#f59e0b' }
                ],
                width: '*'
              },
              {
                stack: [
                  { text: this.companySettings.name.toUpperCase(), fontSize: 9.5, bold: true, color: '#f1f5f9', alignment: 'right' },
                  this.companySettings.legalForm ? { text: `${this.companySettings.legalForm} — Capital ${this.companySettings.capitalSocial || ''}`, fontSize: 6.5, color: '#94a3b8', alignment: 'right', margin: [0, 1, 0, 0] } : null,
                  this.companySettings.address ? { text: this.companySettings.address, fontSize: 6.5, color: '#94a3b8', alignment: 'right', margin: [0, 1, 0, 0] } : null,
                  (this.companySettings.phone || this.companySettings.email) ? { text: [this.companySettings.phone || '', this.companySettings.phone && this.companySettings.email ? '  •  ' : '', this.companySettings.email || ''], fontSize: 6.5, color: '#64748b', alignment: 'right', margin: [0, 1, 0, 0] } : null,
                ].filter(Boolean),
                width: 220
              }
            ]
          },
          // Gold separator line
          {
            canvas: [
              { type: 'line', x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 1.5, color: '#f59e0b' },
              { type: 'line', x1: 0, y1: 3, x2: 515, y2: 3, lineWidth: 0.4, color: '#78350f' }
            ],
            margin: [0, 8, 0, 12]
          }
        ];
      }

      // Default: classique
      return [
        {
          columns: [
            { stack: [headerLogo], width: '*' },
            { stack: [headerRight], width: 220 }
          ]
        },
        // Wavy separator lines
        {
          canvas: [
            { type: 'line', x1: 0, y1: 5, x2: 120, y2: 13, lineWidth: 2.0, color: '#9C6644' },
            { type: 'line', x1: 120, y1: 13, x2: 380, y2: 11, lineWidth: 2.0, color: '#9C6644' },
            { type: 'line', x1: 380, y1: 11, x2: 515, y2: 5, lineWidth: 2.0, color: '#9C6644' },
            { type: 'line', x1: 0, y1: 9, x2: 120, y2: 17, lineWidth: 0.8, color: '#D4AF37' },
            { type: 'line', x1: 120, y1: 17, x2: 380, y2: 15, lineWidth: 0.8, color: '#D4AF37' },
            { type: 'line', x1: 380, y1: 15, x2: 515, y2: 9, lineWidth: 0.8, color: '#D4AF37' }
          ],
          margin: [0, 4, 0, 12]
        }
      ];
    };

    // ── Document title styling per template ──────────────────────────────
    const buildTitle = () => {
      if (template === 'moderne') {
        return {
          columns: [
            {
              stack: [
                { text: docTypeLabel.toUpperCase(), bold: true, fontSize: 16, color: accentHex, alignment: 'center', letterSpacing: 1 },
                { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 1.5, color: accentHex + '40' }], margin: [0, 4, 0, 0] }
              ]
            }
          ],
          margin: [0, 0, 0, 20]
        };
      }
      if (template === 'prestige') {
        return {
          columns: [
            {
              stack: [
                { text: docTypeLabel.toUpperCase(), bold: true, fontSize: 16, color: '#f1f5f9', alignment: 'center', letterSpacing: 2 },
                { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 1, color: '#f59e0b' }], margin: [0, 5, 0, 0] }
              ]
            }
          ],
          margin: [0, 0, 0, 20]
        };
      }
      // classique
      return {
        text: docTypeLabel.toUpperCase(),
        bold: true, fontSize: 16, color: '#1A1A1A', alignment: 'center', letterSpacing: 1,
        margin: [0, 0, 0, 20]
      };
    };

    // ── Table header row styling per template ─────────────────────────────
    const thFill = template === 'prestige' ? '#1e293b' : template === 'moderne' ? accentHex : '#F7FAFC';
    const thColor = (template === 'prestige' || template === 'moderne') ? '#ffffff' : '#1A1A1A';
    const tableHeaders2 = [
      { text: 'Désignation', bold: true, fontSize: 8.5, fillColor: thFill, color: thColor, margin: [0, 4, 0, 4] },
      { text: 'Qté', bold: true, fontSize: 8.5, alignment: 'center', fillColor: thFill, color: thColor, margin: [0, 4, 0, 4] },
      { text: 'Unité', bold: true, fontSize: 8.5, alignment: 'center', fillColor: thFill, color: thColor, margin: [0, 4, 0, 4] },
      { text: 'PU HT', bold: true, fontSize: 8.5, alignment: 'right', fillColor: thFill, color: thColor, margin: [0, 4, 0, 4] },
      { text: 'Remise', bold: true, fontSize: 8.5, alignment: 'right', fillColor: thFill, color: thColor, margin: [0, 4, 0, 4] },
      { text: 'Taux TVA', bold: true, fontSize: 8.5, alignment: 'center', fillColor: thFill, color: thColor, margin: [0, 4, 0, 4] },
      { text: 'Mnt. TVA', bold: true, fontSize: 8.5, alignment: 'right', fillColor: thFill, color: thColor, margin: [0, 4, 0, 4] },
      { text: 'MNT HT', bold: true, fontSize: 8.5, alignment: 'right', fillColor: thFill, color: thColor, margin: [0, 4, 0, 4] }
    ];
    // Replace the plain classique header
    tableBody[0] = tableHeaders2;

    // ── Totals table color per template ───────────────────────────────────
    const totalsFill = template === 'prestige' ? '#1e293b' : template === 'moderne' ? '#eef2ff' : '#F7FAFC';
    const totalsText = (template === 'prestige') ? '#f1f5f9' : '#1A1A1A';
    const totalsTable2 = {
      table: {
        widths: [100, 95],
        body: [
          [
            { text: 'Total HT', bold: true, fontSize: 8.5, alignment: 'left', color: totalsText, margin: [4, 4, 4, 4] },
            { text: `${this.formatNumber(this.printSubtotal)}`, bold: true, fontSize: 8.5, alignment: 'right', color: totalsText, margin: [4, 4, 4, 4] }
          ],
          [
            { text: 'Total TVA', bold: true, fontSize: 8.5, alignment: 'left', color: totalsText, margin: [4, 4, 4, 4] },
            { text: `${this.formatNumber(this.printTax)}`, bold: true, fontSize: 8.5, alignment: 'right', color: totalsText, margin: [4, 4, 4, 4] }
          ],
          [
            { text: 'Total Net TTC', bold: true, fontSize: 9, alignment: 'left', fillColor: totalsFill, color: template === 'prestige' ? '#f59e0b' : (template === 'moderne' ? accentHex : '#1A1A1A'), margin: [4, 6, 4, 6] },
            { text: `${this.formatNumber(doc.total_amount)}`, bold: true, fontSize: 9, alignment: 'right', fillColor: totalsFill, color: template === 'prestige' ? '#f59e0b' : (template === 'moderne' ? accentHex : '#1A1A1A'), margin: [4, 6, 4, 6] }
          ]
        ]
      },
      layout: {
        hLineWidth: () => 1,
        vLineWidth: () => 1,
        hLineColor: () => template === 'prestige' ? '#334155' : '#E2E8F0',
        vLineColor: () => template === 'prestige' ? '#334155' : '#E2E8F0'
      }
    };

    // ── Page margins: letterhead reserves space for physical paper ────────
    // Top: 30 normally, letterhead uses 90 (enough for A4 letterhead area)
    // Bottom: 70 normally, letterhead uses 90
    const pageMargins: [number, number, number, number] = letterhead
      ? [40, 90, 40, 90]
      : [40, 30, 40, 70];

    // ── Background for prestige (dark page) ───────────────────────────────
    const pageBackground = template === 'prestige'
      ? (currentPage: number, pageSize: any) => ({
          canvas: [{ type: 'rect', x: 0, y: 0, w: pageSize.width, h: pageSize.height, color: '#0f172a' }]
        })
      : undefined;

    // Definition
    const definition: any = {
      pageSize: 'A4',
      pageMargins,
      ...(pageBackground ? { background: pageBackground } : {}),
      content: [
        // 1. Header block (template-aware, hidden in letterhead mode)
        ...buildHeader(),

        // 2. Document Title
        buildTitle(),

        // 3. Emetteur / Destinataire Block
        {
          columns: [
            {
              stack: metadataLines,
              width: '*'
            },
            {
              stack: [
                { text: partnerRoleLabel, fontSize: 8.5, bold: true, color: template === 'prestige' ? '#94a3b8' : '#718096', margin: [0, 0, 0, 4] },
                { text: supplierName, bold: true, fontSize: 11, color: template === 'prestige' ? '#f1f5f9' : '#1A1A1A', margin: [0, 0, 0, 6] },
                supplierIce ? {
                  text: [
                    { text: 'I.C.E : ', bold: true, fontSize: 8.5, color: template === 'prestige' ? '#94a3b8' : '#1A1A1A' },
                    { text: supplierIce.replace('ICE : ', '').replace('I.C.E : ', ''), fontSize: 8.5, color: template === 'prestige' ? '#94a3b8' : '#4A5568' }
                  ],
                  margin: [0, 0, 0, 3]
                } : null,
                supplierIf ? {
                  text: [
                    { text: 'I.F : ', bold: true, fontSize: 8.5, color: template === 'prestige' ? '#94a3b8' : '#1A1A1A' },
                    { text: supplierIf.replace('IF : ', '').replace('I.F : ', ''), fontSize: 8.5, color: template === 'prestige' ? '#94a3b8' : '#4A5568' }
                  ],
                  margin: [0, 0, 0, 3]
                } : null,
                supplierAddress ? { text: supplierAddress, fontSize: 8.5, color: template === 'prestige' ? '#94a3b8' : '#4A5568', lineHeight: 1.3, margin: [0, 3, 0, 0] } : null
              ].filter(Boolean),
              width: 220
            }
          ],
          margin: [0, 0, 0, 20]
        },

        // 4. Number / Date / Due Date Table
        {
          table: {
            widths: [90, 90, 90],
            body: [
              [
                { text: 'Numéro', bold: true, fontSize: 7.5, alignment: 'center', fillColor: template === 'prestige' ? '#1e293b' : '#F7FAFC', color: template === 'prestige' ? '#94a3b8' : '#1A1A1A', margin: [0, 3, 0, 3] },
                { text: 'Date', bold: true, fontSize: 7.5, alignment: 'center', fillColor: template === 'prestige' ? '#1e293b' : '#F7FAFC', color: template === 'prestige' ? '#94a3b8' : '#1A1A1A', margin: [0, 3, 0, 3] },
                { text: doc.type === 'quote' ? 'Validité' : 'Échéance', bold: true, fontSize: 7.5, alignment: 'center', fillColor: template === 'prestige' ? '#1e293b' : '#F7FAFC', color: template === 'prestige' ? '#94a3b8' : '#1A1A1A', margin: [0, 3, 0, 3] }
              ],
              [
                { text: docNumber, fontSize: 8, alignment: 'center', bold: true, color: template === 'prestige' ? '#f59e0b' : (template === 'moderne' ? accentHex : '#1A1A1A'), margin: [0, 3, 0, 3] },
                { text: this.formatFrenchDate(doc.issue_date), fontSize: 8, alignment: 'center', color: template === 'prestige' ? '#f1f5f9' : '#1A1A1A', margin: [0, 3, 0, 3] },
                { text: doc.due_date ? this.formatFrenchDate(doc.due_date) : '—', fontSize: 8, alignment: 'center', color: template === 'prestige' ? '#f1f5f9' : '#1A1A1A', margin: [0, 3, 0, 3] }
              ]
            ]
          },
          layout: {
            hLineWidth: () => 1,
            vLineWidth: () => 1,
            hLineColor: () => template === 'prestige' ? '#334155' : '#E2E8F0',
            vLineColor: () => template === 'prestige' ? '#334155' : '#E2E8F0'
          },
          margin: [0, 0, 0, 25]
        },

        // 4b. Objet Section (Above item table, without color)
        ...(objetVal ? [{
          text: [
            { text: 'OBJET : ', bold: true, fontSize: 8.5, color: '#1A1A1A' },
            { text: objetVal, fontSize: 8.5, color: '#1A1A1A' }
          ],
          margin: [0, 0, 0, 15]
        }] : []),

        // 5. Main Items Table Grid
        {
          table: {
            headerRows: 1,
            widths: ['*', 25, 25, 60, 40, 35, 55, 70],
            body: tableBody
          },
          layout: {
            hLineWidth: (i: number, node: any) => (i === 0 || i === 1 || i === node.table.body.length) ? 1 : 0,
            vLineWidth: () => 1,
            hLineColor: (i: number, node: any) => (i === 0 || i === 1 || i === node.table.body.length)
              ? (template === 'prestige' ? '#f59e0b' : (template === 'moderne' ? accentHex : '#1A1A1A'))
              : (template === 'prestige' ? '#334155' : '#E2E8F0'),
            vLineColor: () => template === 'prestige' ? '#334155' : '#E2E8F0',
            paddingLeft: () => 6,
            paddingRight: () => 6,
            paddingTop: () => 4,
            paddingBottom: () => 4
          },
          margin: [0, 0, 0, 20]
        },

        // 6. Payment Terms & Totals Grid
        {
          columns: [
            {
              stack: termsStack,
              width: '*'
            },
            {
              stack: [
                totalsTable2,
                {
                  text: [
                    { text: 'Arrêtée la présente à la somme de :\n', fontSize: 7.5, color: template === 'prestige' ? '#94a3b8' : '#4A5568' },
                    { text: this.getAmountInWords(doc.total_amount), bold: true, fontSize: 8, color: template === 'prestige' ? '#f1f5f9' : '#1A1A1A', italics: true }
                  ],
                  margin: [0, 6, 0, 0],
                  alignment: 'left'
                }
              ],
              width: 205,
              alignment: 'right'
            }
          ],
          margin: [0, 0, 0, 25]
        },

        // 7. Payment Type & RIB
        (doc.type === 'invoice' || doc.type === 'bill') && modalitePaiement ? {
          stack: [
            {
              text: [
                { text: 'MODE DE RÈGLEMENT : ', bold: true, fontSize: 8.5, color: template === 'prestige' ? '#94a3b8' : '#1A1A1A' },
                { text: modalitePaiement.toUpperCase(), bold: true, fontSize: 8.5, color: template === 'prestige' ? '#f59e0b' : (template === 'moderne' ? accentHex : '#2B6CB0') }
              ],
              margin: [0, 0, 0, 6]
            },
            ...(this.printOptions.showBank && modalitePaiement.toLowerCase().includes('virement') ? [
              {
                text: [
                  { text: 'RIB : ', bold: true, fontSize: 8.5, color: template === 'prestige' ? '#94a3b8' : '#1A1A1A' },
                  { text: this.formatRIB(this.companySettings.rib), fontSize: 9, bold: true, color: template === 'prestige' ? '#f59e0b' : '#4A5568' }
                ],
                margin: [0, 0, 0, 4] as any
              }
            ] : [])
          ],
          margin: [0, 0, 0, 10]
        } : null
      ].filter(Boolean),

      footer: letterhead
        // In letterhead mode: blank footer (preserves the 90pt physical space)
        ? () => null
        : (currentPage: number, pageCount: number) => {
            const capital = this.companySettings.capitalSocial || '—';
            const rc = this.companySettings.rc || '—';
            const patente = this.companySettings.tp || '—';
            const if_num = this.companySettings.taxId || '—';
            const ice = this.companySettings.ice || '—';

            const legalLine1 = `${this.companySettings.name}  •  ${this.companySettings.legalForm || ''} au capital de ${capital}`;
            const legalLine2 = `ICE : ${ice}  •  IF : ${if_num}  •  RC : ${rc}  •  Patente : ${patente}`;
            const contactLine = [
              this.companySettings.address || null,
              this.companySettings.phone ? `Tél : ${this.companySettings.phone}` : null,
              this.companySettings.email ? `Email : ${this.companySettings.email}` : null
            ].filter(Boolean).join('  •  ');

            if (template === 'moderne') {
              return {
                stack: [
                  { canvas: [{ type: 'rect', x: 0, y: 0, w: 595, h: 3, color: accentHex }], margin: [0, 0, 0, 5] },
                  { text: legalLine1, alignment: 'center', fontSize: 7, bold: true, color: accentHex, margin: [40, 0, 40, 2] },
                  { text: legalLine2, alignment: 'center', fontSize: 6.5, color: '#718096', margin: [40, 0, 40, 2] },
                  contactLine ? { text: contactLine, alignment: 'center', fontSize: 6.5, color: '#A0AEC0', margin: [40, 0, 40, 2] } : null,
                  { text: `— Page ${currentPage} / ${pageCount} —`, alignment: 'center', fontSize: 6.5, color: '#A0AEC0', margin: [0, 3, 0, 0] }
                ].filter(Boolean),
                margin: [0, 8, 0, 15]
              };
            }

            if (template === 'prestige') {
              return {
                stack: [
                  { canvas: [{ type: 'line', x1: 40, y1: 0, x2: 555, y2: 0, lineWidth: 1.5, color: '#f59e0b' }], margin: [0, 0, 0, 6] },
                  { text: legalLine1, alignment: 'center', fontSize: 7, bold: true, color: '#94a3b8', margin: [40, 0, 40, 2] },
                  { text: legalLine2, alignment: 'center', fontSize: 6.5, color: '#64748b', margin: [40, 0, 40, 2] },
                  contactLine ? { text: contactLine, alignment: 'center', fontSize: 6.5, color: '#475569', margin: [40, 0, 40, 2] } : null,
                  { text: `— Page ${currentPage} / ${pageCount} —`, alignment: 'center', fontSize: 6.5, color: '#f59e0b', margin: [0, 3, 0, 0] }
                ].filter(Boolean),
                margin: [0, 8, 0, 15]
              };
            }

            // classique footer
            return {
              stack: [
                {
                  canvas: [
                    { type: 'line', x1: 40, y1: 0, x2: 555, y2: 0, lineWidth: 1.5, color: '#9C6644' },
                    { type: 'line', x1: 40, y1: 3, x2: 555, y2: 3, lineWidth: 0.5, color: '#D4AF37' }
                  ],
                  margin: [0, 0, 0, 6]
                },
                { text: legalLine1, alignment: 'center', fontSize: 7, bold: true, color: '#4A5568', margin: [40, 0, 40, 2] },
                { text: legalLine2, alignment: 'center', fontSize: 6.5, color: '#718096', margin: [40, 0, 40, 2] },
                contactLine ? { text: contactLine, alignment: 'center', fontSize: 6.5, color: '#A0AEC0', margin: [40, 0, 40, 2] } : null,
                { text: `— Page ${currentPage} / ${pageCount} —`, alignment: 'center', fontSize: 6.5, color: '#A0AEC0', margin: [0, 3, 0, 0] }
              ].filter(Boolean),
              margin: [0, 8, 0, 15]
            };
          },

      styles: {
        tableHeader: { fontSize: 9, bold: true, color: '#1A1A1A', margin: [0, 2, 0, 2] },
        itemSku: { fontSize: 9, bold: true, color: '#1A1A1A' },
        itemDesc: { fontSize: 8, color: '#4A5568' },
        tableCell: { fontSize: 9, color: '#1A1A1A', margin: [0, 2, 0, 2] }
      }
    };

    return definition;
  }

  /** Attach a file (PDF/image/any) to the current bill by picking it with Tauri dialog */
  async attachFileToBill() {
    if (!this.selectedDocDetails?.document?.id) return;
    try {
      const { open } = await import('@tauri-apps/plugin-dialog');
      const selected = await open({
        title: 'Sélectionner la pièce jointe',
        multiple: false,
        filters: [
          { name: 'Documents', extensions: ['pdf', 'jpg', 'jpeg', 'png', 'tiff', 'docx', 'xlsx'] }
        ]
      });
      if (!selected) return;
      const filePath = typeof selected === 'string' ? selected : (selected as any).path ?? '';
      const fileName = filePath.split(/[\/\\]/).pop() || filePath;
      const attachKey = `madoc_bill_attachment_${this.selectedDocDetails.document.id}`;
      localStorage.setItem(attachKey, JSON.stringify({ path: filePath, name: fileName }));
      this.billAttachmentPath = filePath;
      this.billAttachmentName = fileName;
      this.toastService.success(`Pièce jointe enregistrée : ${fileName}`);
    } catch (e: any) {
      this.toastService.error('Erreur lors de la sélection du fichier : ' + e.message || e);
    }
  }

  /** Open the attached file for the current bill */
  async openBillAttachment() {
    if (!this.billAttachmentPath) return;
    try {
      const { openPath } = await import('@tauri-apps/plugin-opener');
      await openPath(this.billAttachmentPath);
      this.toastService.success('Ouverture de la pièce jointe...');
    } catch (e: any) {
      this.toastService.error('Impossible d\'ouvrir le fichier : ' + (e.message || e));
    }
  }

  removeAttachment() {
    if (!this.selectedDocDetails?.document?.id) return;
    const attachKey = `madoc_bill_attachment_${this.selectedDocDetails.document.id}`;
    localStorage.removeItem(attachKey);
    this.billAttachmentPath = '';
    this.billAttachmentName = '';
    this.toastService.success('Pièce jointe supprimée.');
  }

  savePrintOptions() {
    localStorage.setItem('madoc_print_options', JSON.stringify(this.printOptions));
  }

  /** Uploads/Changes company logo directly from the print preview modal */
  uploadLogoDirect(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.toastService.error('Veuillez sélectionner un fichier image (PNG, JPG, SVG…)');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e: ProgressEvent<FileReader>) => {
      const dataUrl = e.target?.result as string;
      this.companySettings.logoUrl = dataUrl;

      // Persist in company settings too
      const savedCompany = localStorage.getItem('madoc_company_settings');
      let currentCompany = { ...this.companySettings };
      if (savedCompany) {
        try {
          currentCompany = { ...JSON.parse(savedCompany), logoUrl: dataUrl };
        } catch (e) {
          console.error(e);
        }
      } else {
        currentCompany.logoUrl = dataUrl;
      }
      localStorage.setItem('madoc_company_settings', JSON.stringify(currentCompany));
      this.toastService.success('Logo mis à jour avec succès !');
    };
    reader.readAsDataURL(file);
  }

  openPdf() {
    if (!this.selectedDocDetails) return;
    const docNumber = this.formatDocNumber(
      this.selectedDocDetails.document.type,
      this.selectedDocDetails.document.id,
      this.selectedDocDetails.document.is_avoir,
      this.selectedDocDetails.document.status,
      this.selectedDocDetails.document.doc_number
    );
    const timestamp = Date.now();
    const filename = `${this.selectedDocDetails.document.type.toUpperCase()}_${docNumber}_${timestamp}.pdf`;

    this.toastService.success('Génération du PDF en cours...');
    try {
      const docDefinition = this.generatePdfDefinition(this.selectedDocDetails);
      const pdfDocGenerator = pdfMake.createPdf(docDefinition);
      (pdfDocGenerator as any).getBuffer()
        .then((buffer: ArrayBuffer) => {
          try {
            const bytes = new Uint8Array(buffer);
            const bytesArray = Array.from(bytes);
            invoke('open_pdf_file', { bytes: bytesArray, filename })
              .then(() => {
                this.toastService.success('Le PDF a été ouvert pour impression.');
              })
              .catch((err: any) => {
                console.error('Failed to open PDF:', err);
                const errMsg = err.message || err.toString() || JSON.stringify(err);
                invoke('log_js', { message: `[open_pdf_file ERROR] ${errMsg}` }).catch(() => { });
                this.toastService.error(`Erreur lors de l'ouverture du PDF: ${errMsg}`);
              });
          } catch (innerErr: any) {
            console.error('Error inside openPdf buffer resolution:', innerErr);
            const errMsg = innerErr.message || innerErr.toString() || JSON.stringify(innerErr);
            invoke('log_js', { message: `[openPdf buffer ERROR] ${errMsg}` }).catch(() => { });
            this.toastService.error(`Erreur interne: ${errMsg}`);
          }
        })
        .catch((err: any) => {
          console.error('Error generating PDF buffer:', err);
          const errMsg = err.message || err.toString() || JSON.stringify(err);
          invoke('log_js', { message: `[openPdf getBuffer ERROR] ${errMsg}` }).catch(() => { });
          this.toastService.error(`Erreur de génération du PDF: ${errMsg}`);
        });
    } catch (err: any) {
      console.error('Error initiating pdfmake:', err);
      const errMsg = err.message || err.toString() || JSON.stringify(err);
      invoke('log_js', { message: `[openPdf generate ERROR] ${errMsg}` }).catch(() => { });
      this.toastService.error(`Erreur de génération: ${errMsg}`);
    }
  }

  downloadPdf() {
    if (!this.selectedDocDetails) return;
    const docNumber = this.formatDocNumber(
      this.selectedDocDetails.document.type,
      this.selectedDocDetails.document.id,
      this.selectedDocDetails.document.is_avoir,
      this.selectedDocDetails.document.status,
      this.selectedDocDetails.document.doc_number
    );
    const filename = `${this.selectedDocDetails.document.type.toUpperCase()}_${docNumber}.pdf`;

    this.toastService.success('Génération du PDF en cours...');
    try {
      const docDefinition = this.generatePdfDefinition(this.selectedDocDetails);
      const pdfDocGenerator = pdfMake.createPdf(docDefinition);
      (pdfDocGenerator as any).getBuffer()
        .then((buffer: ArrayBuffer) => {
          try {
            const bytes = new Uint8Array(buffer);
            const bytesArray = Array.from(bytes);
            const customPath = localStorage.getItem('madoc_download_path') || undefined;
            invoke<string>('save_pdf_file', { bytes: bytesArray, filename, customPath })
              .then(async (filePath) => {
                const folderMsg = customPath ? 'dans le dossier sélectionné' : 'dans vos Téléchargements';
                this.toastService.success(`PDF enregistré ${folderMsg}.`);
                try {
                  const { openPath } = await import('@tauri-apps/plugin-opener');
                  await openPath(filePath);
                  this.toastService.success(`Ouverture du document PDF...`);
                } catch (openErr) {
                  console.error('Failed to open PDF after download:', openErr);
                }
              })
              .catch((err: any) => {
                console.error('Failed to save PDF:', err);
                const errMsg = err.message || err.toString() || JSON.stringify(err);
                invoke('log_js', { message: `[save_pdf_file ERROR] ${errMsg}` }).catch(() => { });
                this.toastService.error(`Erreur lors du téléchargement du PDF: ${errMsg}`);
              });
          } catch (innerErr: any) {
            console.error('Error inside downloadPdf buffer resolution:', innerErr);
            const errMsg = innerErr.message || innerErr.toString() || JSON.stringify(innerErr);
            invoke('log_js', { message: `[downloadPdf buffer ERROR] ${errMsg}` }).catch(() => { });
            this.toastService.error(`Erreur interne: ${errMsg}`);
          }
        })
        .catch((err: any) => {
          console.error('Error generating PDF buffer:', err);
          const errMsg = err.message || err.toString() || JSON.stringify(err);
          invoke('log_js', { message: `[downloadPdf getBuffer ERROR] ${errMsg}` }).catch(() => { });
          this.toastService.error(`Erreur de génération du PDF: ${errMsg}`);
        });
    } catch (err: any) {
      console.error('Error initiating pdfmake:', err);
      const errMsg = err.message || err.toString() || JSON.stringify(err);
      invoke('log_js', { message: `[downloadPdf generate ERROR] ${errMsg}` }).catch(() => { });
      this.toastService.error(`Erreur de génération: ${errMsg}`);
    }
  }

  numberToWords(n: number): string {
    if (n === 0) return 'zéro';

    const units = ['', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];
    const tens = ['', 'dix', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante-dix', 'quatre-vingt', 'quatre-vingt-dix'];

    const convertLessThanThousand = (num: number): string => {
      if (num === 0) return '';
      let res = '';

      const hundreds = Math.floor(num / 100);
      const remainder100 = num % 100;
      if (hundreds > 0) {
        if (hundreds === 1) {
          res += 'cent ';
        } else {
          res += units[hundreds] + ' cent' + (remainder100 === 0 ? 's' : '') + ' ';
        }
      }

      if (remainder100 > 0) {
        if (remainder100 < 20) {
          res += units[remainder100];
        } else {
          const t = Math.floor(remainder100 / 10);
          const u = remainder100 % 10;
          if (t === 7) {
            if (u === 1) {
              res += 'soixante et onze';
            } else {
              res += 'soixante-' + units[10 + u];
            }
          } else if (t === 9) {
            res += 'quatre-vingt-' + units[10 + u];
          } else {
            if (u === 1 && t !== 8) {
              res += tens[t] + ' et un';
            } else if (u > 0) {
              res += tens[t] + '-' + units[u];
            } else {
              res += tens[t] + (t === 8 ? 's' : '');
            }
          }
        }
      }
      return res.trim();
    };

    let result = '';
    let temp = n;

    const billions = Math.floor(temp / 1000000000);
    temp %= 1000000000;
    if (billions > 0) {
      result += convertLessThanThousand(billions) + ' milliard' + (billions > 1 ? 's' : '') + ' ';
    }

    const millions = Math.floor(temp / 1000000);
    temp %= 1000000;
    if (millions > 0) {
      result += convertLessThanThousand(millions) + ' million' + (millions > 1 ? 's' : '') + ' ';
    }

    const thousands = Math.floor(temp / 1000);
    temp %= 1000;
    if (thousands > 0) {
      if (thousands === 1) {
        result += 'mille ';
      } else {
        result += convertLessThanThousand(thousands) + ' mille ';
      }
    }

    if (temp > 0) {
      result += convertLessThanThousand(temp);
    }

    return result.trim();
  }

  getAmountInWords(amount: number): string {
    const absAmount = Math.abs(amount);
    const dirhams = Math.floor(absAmount);
    const centimes = Math.round((absAmount - dirhams) * 100);

    const dirhamsStr = this.numberToWords(dirhams);
    const centimesStr = this.numberToWords(centimes);

    const formattedDirhams = dirhamsStr.charAt(0).toUpperCase() + dirhamsStr.slice(1);
    const formattedCentimes = centimesStr.charAt(0).toUpperCase() + centimesStr.slice(1);

    return `${formattedDirhams} Dirhams et ${formattedCentimes} Centime` + (centimes > 1 ? 's' : '');
  }

  formatFrenchDate(dateStr?: string): string {
    if (!dateStr) return '';
    try {
      const cleanDateStr = dateStr.split('T')[0];
      const parts = cleanDateStr.split('-');
      if (parts.length === 3) {
        const year = parts[0];
        const monthIndex = parseInt(parts[1], 10) - 1;
        const day = parseInt(parts[2], 10).toString();
        const months = [
          'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
          'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
        ];
        if (monthIndex >= 0 && monthIndex < 12) {
          return `${day} ${months[monthIndex]} ${year}`;
        }
      }
      const date = new Date(dateStr);
      if (!isNaN(date.getTime())) {
        const day = date.getDate();
        const year = date.getFullYear();
        const months = [
          'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
          'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
        ];
        return `${day} ${months[date.getMonth()]} ${year}`;
      }
    } catch (e) {
      console.error(e);
    }
    return dateStr;
  }

  formatRIB(rib?: string): string {
    if (!rib) return '007 780 0000000000000000 12 (Attijariwafa Bank)';
    const clean = rib.replace(/\s+/g, '');
    if (clean.length === 24) {
      const bank = clean.substring(0, 3);
      const branch = clean.substring(3, 6);
      const account = clean.substring(6, 22);
      const key = clean.substring(22, 24);

      let bankName = '';
      if (bank === '007') {
        bankName = ' (Attijariwafa Bank)';
      } else if (bank === '011') {
        bankName = ' (BMCI)';
      } else if (bank === '022') {
        bankName = ' (SGMB)';
      } else if (bank === '181') {
        bankName = ' (Banque Populaire)';
      } else if (bank === '015') {
        bankName = ' (CIH Bank)';
      } else if (bank === '002') {
        bankName = ' (BAM)';
      }
      return `${bank} ${branch} ${account} ${key}${bankName}`;
    }
    return rib;
  }



  async shareViaWhatsApp() {
    if (!this.selectedDocDetails) return;
    try {
      const doc = this.selectedDocDetails.document;
      const docNumber = this.formatDocNumber(doc.type, doc.id, doc.is_avoir, doc.status, doc.doc_number);
      const partnerName = doc.contact_name || '';
      
      const docTypeLabel = doc.type === 'invoice' && doc.is_avoir === 1 ? "Avoir" :
        doc.type === 'invoice' ? "Facture" :
          doc.type === 'quote' ? "Devis" :
            doc.type === 'bl' ? "Bon de livraison" :
              doc.type === 'bc' ? "Bon de commande" :
                doc.type === 'purchase_order' ? "Bon de commande fournisseur" :
                  doc.type === 'receipt' ? "Bon de réception" :
                    doc.type === 'bill' ? "Facture d'achat" : "Document";

      const emoji = doc.type === 'invoice' ? '📄' : doc.type === 'quote' ? '✉️' : '📦';

      // 1. Generate and save the PDF file to Downloads folder first
      this.toastService.success('Génération du PDF de partage...');
      const docDefinition = this.generatePdfDefinition(this.selectedDocDetails);
      const pdfDocGenerator = pdfMake.createPdf(docDefinition);
      const buffer: ArrayBuffer = await (pdfDocGenerator as any).getBuffer();
      
      const bytes = new Uint8Array(buffer);
      const bytesArray = Array.from(bytes);
      const filename = `${doc.type.toUpperCase()}_${docNumber}.pdf`;
      
      const customPath = localStorage.getItem('madoc_download_path') || undefined;
      
      // Save PDF and receive final file path
      const filePath = await invoke<string>('save_pdf_file', { bytes: bytesArray, filename, customPath });
      const folderMsg = customPath ? 'dans le dossier sélectionné' : 'dans vos Téléchargements';
      this.toastService.success(`PDF enregistré ${folderMsg}.`);

      // 2. Open Explorer/Finder to automatically select & highlight the PDF file
      try {
        await invoke('show_in_folder', { path: filePath });
        const openMsg = customPath ? 'Dossier ouvert avec le PDF sélectionné !' : 'Dossier Téléchargements ouvert avec le PDF sélectionné !';
        this.toastService.success(openMsg);
      } catch (folderErr) {
        console.error('Failed to spotlight file in explorer:', folderErr);
      }

      // 3. Build a beautiful template text for WhatsApp sharing
      const greeting = `Bonjour *${partnerName}*,`;
      const body = `Veuillez trouver ci-joint les détails de notre *${docTypeLabel}* N° *${docNumber}* émise le *${this.formatFrenchDate(doc.issue_date)}*.`;
      const details = `*Montant total TTC :* *${this.formatNumber(doc.total_amount)} MAD*`;
      const closing = `Merci pour votre confiance!\n*${this.companySettings.name}*`;

      const rawText = `${greeting}\n\n${emoji} ${body}\n\n${details}\n\n${closing}`;
      const encodedText = encodeURIComponent(rawText);
      const whatsappUrl = `https://api.whatsapp.com/send?text=${encodedText}`;

      // Open URL in native browser
      const { openUrl } = await import('@tauri-apps/plugin-opener');
      await openUrl(whatsappUrl);
      this.toastService.success('WhatsApp Web ouvert. Pressez Ctrl+V pour joindre le PDF en surbrillance !');
    } catch (e: any) {
      console.error('Failed to share via WhatsApp:', e);
      this.toastService.error(`Impossible de partager : ${e.message || e}`);
    }
  }

  async shareViaWhatsAppDirectly(id: number) {
    try {
      this.toastService.success('Préparation du partage WhatsApp...');
      const details = await this.dbService.getDocumentDetails(id);
      
      // Calculate subtotals safely
      let subtotal = 0;
      let tax = 0;
      for (const line of details.lines) {
        const qty = line.quantity || 0;
        const price = line.unit_price || 0;
        const disc = line.discount || 0;
        const base = qty * price - disc;
        subtotal += base;
        tax += line.tax_amount || 0;
      }
      
      // Save current state to avoid UI flashes
      const prevDocDetails = this.selectedDocDetails;
      const prevContact = this.selectedContact;
      
      this.selectedDocDetails = details;
      const contacts = await this.dbService.getContacts();
      this.selectedContact = contacts.find(c => c.id === details.document.contact_id) || null;
      
      // Load company profile settings
      const savedCompany = localStorage.getItem('madoc_company_settings');
      if (savedCompany) {
        this.companySettings = JSON.parse(savedCompany);
      }
      
      // Execute sharing workflow
      await this.shareViaWhatsApp();
      
      // Restore state
      this.selectedDocDetails = prevDocDetails;
      this.selectedContact = prevContact;
    } catch (e: any) {
      console.error('Failed to share directly:', e);
      this.toastService.error(`Impossible de partager : ${e.message || e}`);
    }
  }

  formatNumber(val?: number): string {
    if (val === undefined || val === null) return '0,00';
    const formatted = val.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return formatted.replace(/[\u202F\u00A0]/g, ' ');
  }
}
