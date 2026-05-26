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
      bolditalic: 'Roboto-MediumItalic.ttf'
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
    template: 'modern',
    accentColor: 'indigo'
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

      // Post-process overdue status dynamically for invoices and sanitize statuses for other types
      const todayStr = new Date().toISOString().substring(0, 10);
      for (const doc of this.documents) {
        if (this.docType === 'invoice' || this.docType === 'bill') {
          if (doc.status === 'pending' && doc.due_date && doc.due_date < todayStr) {
            doc.status = 'overdue';
          } else if (doc.status === 'accepted' || doc.status === 'declined' || doc.status === 'delivered') {
            doc.status = 'pending';
          }
        } else if (this.docType === 'quote' || this.docType === 'purchase_order' || this.docType === 'bc') {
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
      const docNum = this.formatDocNumber(doc.type, doc.id, doc.is_avoir);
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

  formatDocNumber(type: string, id?: number, isAvoir?: number): string {
    if (!id) return '';
    const paddedId = id.toString().padStart(3, '0');
    if (type === 'invoice' && isAvoir === 1) {
      return `AVR-2026-${paddedId}`;
    }
    switch (type) {
      case 'quote': return `DEV-2026-${paddedId}`;
      case 'bl': return `BL-2026-${paddedId}`;
      case 'bc': return `BC-2026-${paddedId}`;
      case 'purchase_order': return `BC-ACH-2026-${paddedId}`;
      case 'receipt': return `BR-2026-${paddedId}`;
      case 'bill': return `FAC-ACH-2026-${paddedId}`;
      default: return `FAC-2026-${paddedId}`;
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

  onGenerateSelect(event: Event, doc: Document) {
    const select = event.target as HTMLSelectElement;
    const targetType = select.value;
    if (!targetType) return;

    select.value = '';

    let routePath = '/sales/invoices/new';
    if (targetType === 'quote') {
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
      queryParams: {
        fromDocId: doc.id,
        targetType: targetType
      }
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
    const docNumber = this.formatDocNumber(doc.type, doc.id, doc.is_avoir);
    const docTypeLabel = doc.type === 'invoice' && doc.is_avoir === 1 ? "BON D'AVOIR" :
      doc.type === 'invoice' ? "FACTURE" :
        doc.type === 'quote' ? "DEVIS" :
          doc.type === 'bl' ? "BON DE LIVRAISON" :
            doc.type === 'bc' ? "BON DE COMMANDE" :
              doc.type === 'purchase_order' ? "BON DE COMMANDE" :
                doc.type === 'receipt' ? "BON DE RECEPTION" :
                  doc.type === 'bill' ? "FACTURE D'ACHAT" : (doc.type as string).toUpperCase();

    const partnerName = doc.contact_name || '';

    // Dynamic Metadata extraction with accents/casing fallbacks
    const entiteAchat = this.selectedDocMetadataValues['entite_d_achat'] || this.selectedDocMetadataValues['entite_achat'] || this.selectedDocMetadataValues['entité_d_achat'] || this.companySettings.name;
    const refContractuelle = this.selectedDocMetadataValues['reference_contractuelle'] || this.selectedDocMetadataValues['référence_contractuelle'] || doc.devis_ref || '';
    const noDa = this.selectedDocMetadataValues['no_da'] || doc.bc_ref || '';
    
    const modalitePaiement = this.selectedDocMetadataValues['modalite_de_paiement'] || this.selectedDocMetadataValues['modalite_paiement'] || this.selectedDocMetadataValues['modalité_de_paiement'];
    const delaiLivraison = this.selectedDocMetadataValues['delai_de_livraison'] || this.selectedDocMetadataValues['delai_livraison'] || this.selectedDocMetadataValues['délai_de_livraison'];
    const controleQualite = this.selectedDocMetadataValues['controle_qualite'] || this.selectedDocMetadataValues['contrôle_qualité'];

    let supplierName = partnerName.toUpperCase();
    let supplierIce = this.selectedContact?.ice ? `ICE : ${this.selectedContact.ice}` : '';
    let supplierAddress = this.selectedContact?.address || '';

    // Build dynamic metadata lines to avoid printing empty placeholders
    const metadataLines: any[] = [];
    
    // 1. Entity / Purchaser
    metadataLines.push({
      text: [
        { text: 'ENTITÉ D\'ACHAT : ', bold: true, fontSize: 8.5, color: '#1A1A1A' },
        { text: entiteAchat.toUpperCase(), bold: true, fontSize: 8.5, color: '#2B6CB0' }
      ],
      margin: [0, 0, 0, 5]
    });

    // 2. Contract Reference
    if (refContractuelle) {
      metadataLines.push({
        text: [
          { text: 'RÉFÉRENCE CONTRACTUELLE : ', bold: true, fontSize: 8.5, color: '#1A1A1A' },
          { text: refContractuelle, fontSize: 8.5, color: '#4A5568' }
        ],
        margin: [0, 0, 0, 5]
      });
    }

    // 3. DA Number / PO Ref
    if (noDa) {
      metadataLines.push({
        text: [
          { text: 'N° DA : ', bold: true, fontSize: 8.5, color: '#1A1A1A' },
          { text: noDa, fontSize: 8.5, color: '#4A5568' }
        ],
        margin: [0, 0, 0, 15]
      });
    }

    // 4. Other dynamic custom metadata fields configured in settings
    for (const field of this.selectedDocMetadata) {
      if (field.key !== 'entite_d_achat' && field.key !== 'entite_achat' && field.key !== 'entité_d_achat' &&
          field.key !== 'reference_contractuelle' && field.key !== 'référence_contractuelle' &&
          field.key !== 'no_da' && field.key !== 'modalite_de_paiement' && field.key !== 'modalite_paiement' &&
          field.key !== 'modalité_de_paiement' && field.key !== 'delai_de_livraison' && field.key !== 'delai_livraison' &&
          field.key !== 'délai_de_livraison' && field.key !== 'controle_qualite' && field.key !== 'contrôle_qualité') {
        const val = this.selectedDocMetadataValues[field.key];
        if (val) {
          metadataLines.push({
            text: [
              { text: `${field.label.toUpperCase()} : `, bold: true, fontSize: 8.5, color: '#1A1A1A' },
              { text: val.toString(), fontSize: 8.5, color: '#4A5568' }
            ],
            margin: [0, 0, 0, 5]
          });
        }
      }
    }

    // Build items table rows
    const tableBody = [];
    // Table headers
    const tableHeaders = [
      { text: 'N° poste', bold: true, fontSize: 8.5, alignment: 'center', fillColor: '#F7FAFC' },
      { text: 'Désignation', bold: true, fontSize: 8.5, fillColor: '#F7FAFC' },
      { text: 'Qté', bold: true, fontSize: 8.5, alignment: 'center', fillColor: '#F7FAFC' },
      { text: 'Unité', bold: true, fontSize: 8.5, alignment: 'center', fillColor: '#F7FAFC' },
      { text: 'PU HT', bold: true, fontSize: 8.5, alignment: 'right', fillColor: '#F7FAFC' },
      { text: 'TVA', bold: true, fontSize: 8.5, alignment: 'center', fillColor: '#F7FAFC' },
      { text: 'MNT HT', bold: true, fontSize: 8.5, alignment: 'right', fillColor: '#F7FAFC' }
    ];
    tableBody.push(tableHeaders);

    // Lines
    let lineIdx = 1;
    for (const line of details.lines) {
      const lineTotal = line.quantity * line.unit_price - (line.discount || 0);
      const tvaRate = line.tax_amount > 0 ? '20%' : '0%';
      const row = [
        { text: lineIdx.toString(), alignment: 'center', fontSize: 8.5 },
        {
          stack: [
            { text: line.item_sku || '', bold: true, fontSize: 8.5 },
            line.description || line.item_description ? { text: line.description || line.item_description || '', fontSize: 7.5, color: '#4A5568', margin: [0, 1, 0, 0] } : null
          ].filter(Boolean)
        },
        { text: (line.quantity || 0).toString(), alignment: 'center', fontSize: 8.5 },
        { text: line.unit || 'U', alignment: 'center', fontSize: 8.5 },
        { text: this.formatNumber(line.unit_price), alignment: 'right', fontSize: 8.5 },
        { text: tvaRate, alignment: 'center', fontSize: 8.5 },
        { text: this.formatNumber(lineTotal), alignment: 'right', fontSize: 8.5 }
      ];
      tableBody.push(row);
      lineIdx++;
    }

    // Pad table with empty rows to create a beautiful, spacious corporate look
    while (tableBody.length < 5) {
      tableBody.push([
        { text: '', alignment: 'center', fontSize: 8.5 },
        { text: '', fontSize: 8.5 },
        { text: '', alignment: 'center', fontSize: 8.5 },
        { text: '', alignment: 'center', fontSize: 8.5 },
        { text: '', alignment: 'right', fontSize: 8.5 },
        { text: '', alignment: 'center', fontSize: 8.5 },
        { text: '', alignment: 'right', fontSize: 8.5 }
      ]);
    }

    // Totals Table Box
    const totalsTable = {
      table: {
        widths: [100, 80],
        body: [
          [
            { text: 'Total HT', bold: true, fontSize: 8.5, alignment: 'left', margin: [2, 2, 2, 2] },
            { text: `${this.formatNumber(this.printSubtotal)}`, bold: true, fontSize: 8.5, alignment: 'right', margin: [2, 2, 2, 2] }
          ],
          [
            { text: 'Total TVA', bold: true, fontSize: 8.5, alignment: 'left', margin: [2, 2, 2, 2] },
            { text: `${this.formatNumber(this.printTax)}`, bold: true, fontSize: 8.5, alignment: 'right', margin: [2, 2, 2, 2] }
          ],
          [
            { text: 'Total Net TTC', bold: true, fontSize: 8.5, alignment: 'left', margin: [2, 2, 2, 2], fillColor: '#F7FAFC' },
            { text: `${this.formatNumber(doc.total_amount)}`, bold: true, fontSize: 8.5, alignment: 'right', margin: [2, 2, 2, 2], fillColor: '#F7FAFC' }
          ]
        ]
      },
      layout: {
        hLineWidth: () => 1,
        vLineWidth: () => 1,
        hLineColor: () => '#000000',
        vLineColor: () => '#000000'
      }
    };

    // Header Left brand / logo logic
    let headerLogo: any = null;
    if (this.printOptions.showLogo && this.companySettings.logoUrl) {
      headerLogo = {
        image: this.companySettings.logoUrl,
        width: 80,
        alignment: 'left'
      };
    } else {
      headerLogo = {
        text: this.companySettings.name.toUpperCase(),
        fontSize: 18,
        bold: true,
        color: '#6B2A1A',
        alignment: 'left',
        margin: [0, 6, 0, 0]
      };
    }

    // Header Right slogan / badge logic
    const headerRight = {
      stack: [
        {
          text: docTypeLabel.toUpperCase(),
          fontSize: 14,
          bold: true,
          color: '#6B2A1A',
          alignment: 'right'
        },
        this.companySettings.email ? {
          text: this.companySettings.email,
          fontSize: 8,
          color: '#7C6E65',
          alignment: 'right',
          margin: [0, 4, 0, 0]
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
          { text: controleQualite, fontSize: 8, color: '#4A5568', lineHeight: 1.2 }
        ]
      });
    }

    // Definition
    const definition: any = {
      pageSize: 'A4',
      pageMargins: [36, 30, 36, 65],
      content: [
        // 1. Header with two dynamic branding zones and wavy curves
        {
          columns: [
            {
              stack: [
                headerLogo
              ],
              width: '*'
            },
            {
              stack: [
                headerRight
              ],
              width: 220
            }
          ]
        },

        // Wavy separator lines (Dual Wave: Segmented Lines)
        {
          canvas: [
            // Thick brown wave
            { type: 'line', x1: 0, y1: 15, x2: 120, y2: 35, lineWidth: 3.5, color: '#9C6644' },
            { type: 'line', x1: 120, y1: 35, x2: 380, y2: 32, lineWidth: 3.5, color: '#9C6644' },
            { type: 'line', x1: 380, y1: 32, x2: 523, y2: 15, lineWidth: 3.5, color: '#9C6644' },
            
            // Thin gold wave
            { type: 'line', x1: 0, y1: 21, x2: 120, y2: 41, lineWidth: 1.2, color: '#D4AF37' },
            { type: 'line', x1: 120, y1: 41, x2: 380, y2: 38, lineWidth: 1.2, color: '#D4AF37' },
            { type: 'line', x1: 380, y1: 38, x2: 523, y2: 21, lineWidth: 1.2, color: '#D4AF37' }
          ],
          margin: [0, -10, 0, 15]
        },

        // 2. Emetteur (Buyer) / Destinataire (Supplier) Block
        {
          columns: [
            {
              // Left: Purchaser Details (Dynamic Metadata)
              stack: metadataLines,
              width: '*'
            },
            {
              // Right: Supplier Details
              stack: [
                { text: supplierName, bold: true, fontSize: 11, color: '#1A1A1A', margin: [0, 0, 0, 4] },
                supplierIce ? {
                  text: [
                    { text: 'ICE : ', bold: true, fontSize: 8.5, color: '#1A1A1A' },
                    { text: supplierIce.replace('ICE : ', ''), fontSize: 8.5, color: '#4A5568' }
                  ],
                  margin: [0, 0, 0, 3]
                } : null,
                supplierAddress ? { text: supplierAddress, fontSize: 8.5, color: '#4A5568', lineHeight: 1.2 } : null
              ].filter(Boolean),
              width: 220
            }
          ],
          margin: [0, 5, 0, 5]
        },

        // 3. Document Title
        { text: docTypeLabel.toUpperCase(), bold: true, fontSize: 13, color: '#1A1A1A', margin: [0, 10, 0, 0] },

        // 4. Number / Date Small Table Box
        {
          table: {
            widths: [100, 80],
            body: [
              [
                { text: 'Numéro', bold: true, fontSize: 8, alignment: 'center', fillColor: '#F7FAFC' },
                { text: 'Date', bold: true, fontSize: 8, alignment: 'center', fillColor: '#F7FAFC' }
              ],
              [
                { text: docNumber, fontSize: 8.5, alignment: 'center', bold: true },
                { text: this.formatFrenchDate(doc.issue_date), fontSize: 8.5, alignment: 'center' }
              ]
            ]
          },
          layout: {
            hLineWidth: () => 1,
            vLineWidth: () => 1,
            hLineColor: () => '#000000',
            vLineColor: () => '#000000'
          },
          margin: [0, 4, 0, 20]
        },

        // 5. Main Items Table Grid
        {
          table: {
            headerRows: 1,
            widths: [45, '*', 45, 45, 65, 40, 75],
            body: tableBody
          },
          layout: {
            hLineWidth: (i: number, node: any) => {
              return (i === 0 || i === 1 || i === node.table.body.length) ? 1 : 0;
            },
            vLineWidth: () => 1,
            hLineColor: () => '#000000',
            vLineColor: () => '#000000',
            paddingLeft: () => 6,
            paddingRight: () => 6,
            paddingTop: () => 6,
            paddingBottom: () => 6
          },
          margin: [0, 0, 0, 15]
        },

        // 6. Payment Terms & Totals Grid
        {
          columns: [
            {
              // Left: Terms dynamically generated
              stack: termsStack,
              width: '*'
            },
            {
              // Right: Totals Box
              stack: [
                totalsTable
              ],
              width: 180,
              alignment: 'right'
            }
          ],
          margin: [0, 20, 0, 15]
        }
      ].filter(Boolean),

      footer: (currentPage: number, pageCount: number) => {
        const footerUsine = this.companySettings.address ? `Siège social : ${this.companySettings.address}` : '';
        const footerTel = [
          this.companySettings.phone ? `Tél : ${this.companySettings.phone}` : null,
          this.companySettings.email ? `Email : ${this.companySettings.email}` : null
        ].filter(Boolean).join('   -   ');
        
        const capital = this.companySettings.capitalSocial || '—';
        const rc = this.companySettings.rc || '—';
        const patente = this.companySettings.tp || '—';
        const if_num = this.companySettings.taxId || '—';
        const ice = this.companySettings.ice || '—';

        const footerLegal = `${this.companySettings.name} . Capital : ${capital} DHS . ICE : ${ice} . Patente : ${patente} . IF : ${if_num} . RC : ${rc}`;

        return {
          stack: [
            footerUsine ? { text: footerUsine, alignment: 'center', fontSize: 6.8, color: '#4A5568', margin: [0, 0, 0, 2] } : null,
            footerTel ? { text: footerTel, alignment: 'center', fontSize: 6.8, color: '#4A5568', margin: [0, 0, 0, 4] } : null,
            { canvas: [{ type: 'line', x1: 36, y1: 0, x2: 559, y2: 0, lineWidth: 0.5, color: '#A0AEC0' }], margin: [0, 0, 0, 4] },
            {
              columns: [
                {
                  text: footerLegal,
                  alignment: 'center',
                  fontSize: 6.8,
                  color: '#4A5568',
                  width: '*'
                },
                {
                  text: `Page ${currentPage} / ${pageCount}`,
                  alignment: 'right',
                  fontSize: 6.8,
                  color: '#718096',
                  width: 50
                }
              ],
              margin: [36, 0, 36, 0]
            }
          ].filter(Boolean),
          margin: [0, 0, 0, 20]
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
      this.selectedDocDetails.document.is_avoir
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
            invoke('open_pdf_file', { bytes: bytesArray, filename })
              .then(() => {
                this.toastService.success('Le PDF a été ouvert pour impression.');
              })
              .catch((err: any) => {
                console.error('Failed to open PDF:', err);
                const errMsg = err.message || err.toString() || JSON.stringify(err);
                invoke('log_js', { message: `[open_pdf_file ERROR] ${errMsg}` }).catch(() => {});
                this.toastService.error(`Erreur lors de l'ouverture du PDF: ${errMsg}`);
              });
          } catch (innerErr: any) {
            console.error('Error inside openPdf buffer resolution:', innerErr);
            const errMsg = innerErr.message || innerErr.toString() || JSON.stringify(innerErr);
            invoke('log_js', { message: `[openPdf buffer ERROR] ${errMsg}` }).catch(() => {});
            this.toastService.error(`Erreur interne: ${errMsg}`);
          }
        })
        .catch((err: any) => {
          console.error('Error generating PDF buffer:', err);
          const errMsg = err.message || err.toString() || JSON.stringify(err);
          invoke('log_js', { message: `[openPdf getBuffer ERROR] ${errMsg}` }).catch(() => {});
          this.toastService.error(`Erreur de génération du PDF: ${errMsg}`);
        });
    } catch (err: any) {
      console.error('Error initiating pdfmake:', err);
      const errMsg = err.message || err.toString() || JSON.stringify(err);
      invoke('log_js', { message: `[openPdf generate ERROR] ${errMsg}` }).catch(() => {});
      this.toastService.error(`Erreur de génération: ${errMsg}`);
    }
  }

  downloadPdf() {
    if (!this.selectedDocDetails) return;
    const docNumber = this.formatDocNumber(
      this.selectedDocDetails.document.type,
      this.selectedDocDetails.document.id,
      this.selectedDocDetails.document.is_avoir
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
            invoke<string>('save_pdf_file', { bytes: bytesArray, filename })
              .then(() => {
                this.toastService.success(`PDF enregistré dans vos Téléchargements.`);
              })
              .catch((err: any) => {
                console.error('Failed to save PDF:', err);
                const errMsg = err.message || err.toString() || JSON.stringify(err);
                invoke('log_js', { message: `[save_pdf_file ERROR] ${errMsg}` }).catch(() => {});
                this.toastService.error(`Erreur lors du téléchargement du PDF: ${errMsg}`);
              });
          } catch (innerErr: any) {
            console.error('Error inside downloadPdf buffer resolution:', innerErr);
            const errMsg = innerErr.message || innerErr.toString() || JSON.stringify(innerErr);
            invoke('log_js', { message: `[downloadPdf buffer ERROR] ${errMsg}` }).catch(() => {});
            this.toastService.error(`Erreur interne: ${errMsg}`);
          }
        })
        .catch((err: any) => {
          console.error('Error generating PDF buffer:', err);
          const errMsg = err.message || err.toString() || JSON.stringify(err);
          invoke('log_js', { message: `[downloadPdf getBuffer ERROR] ${errMsg}` }).catch(() => {});
          this.toastService.error(`Erreur de génération du PDF: ${errMsg}`);
        });
    } catch (err: any) {
      console.error('Error initiating pdfmake:', err);
      const errMsg = err.message || err.toString() || JSON.stringify(err);
      invoke('log_js', { message: `[downloadPdf generate ERROR] ${errMsg}` }).catch(() => {});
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



  formatNumber(val?: number): string {
    if (val === undefined || val === null) return '0,00';
    return val.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
}
