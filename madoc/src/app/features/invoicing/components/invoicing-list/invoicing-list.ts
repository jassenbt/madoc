import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import html2pdf from 'html2pdf.js';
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
    density: 'normal'     // 'compact' | 'normal' | 'spacious'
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
      window.print();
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
      const element = document.getElementById('print-sheet');
      if (!element) {
        this.toastService.error('Erreur : Élément d\'impression introuvable.');
        return;
      }

      const opt: any = {
        margin: [10, 0, 10, 0],
        filename: filename,
        image: { type: 'jpeg', quality: 0.99 },
        html2canvas: {
          scale: 3,
          useCORS: true,
          windowWidth: 794,
          logging: false
        },
        jsPDF: { unit: 'pt', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['avoid-all', 'css'], before: '.page-break' }
      };

      try {
        html2pdf().from(element).set(opt).outputPdf('arraybuffer').then((buffer: ArrayBuffer) => {
          try {
            const bytes = new Uint8Array(buffer);
            const bytesArray = Array.from(bytes);
            invoke('open_pdf_file', { bytes: bytesArray, filename })
              .then(() => {
                this.toastService.success('Le PDF a été ouvert avec succès.');
              })
              .catch((err) => {
                console.error('Failed to open PDF:', err);
                this.toastService.error(`Erreur lors de l'ouverture du PDF: ${err}`);
              });
          } catch (innerErr: any) {
            console.error('Error inside openPdf buffer resolution:', innerErr);
            this.toastService.error(`Erreur interne: ${innerErr.message || innerErr}`);
          }
        }).catch((err: any) => {
          console.error('Error in html2pdf generation:', err);
          this.toastService.error(`Erreur de génération: ${err.message || err}`);
        });
      } catch (err: any) {
        console.error('Error initiating html2pdf:', err);
        this.toastService.error(`Erreur de génération: ${err.message || err}`);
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
      const element = document.getElementById('print-sheet');
      if (!element) {
        this.toastService.error('Erreur : Élément d\'impression introuvable.');
        return;
      }

      const opt: any = {
        margin: [10, 0, 10, 0],
        filename: filename,
        image: { type: 'jpeg', quality: 0.99 },
        html2canvas: {
          scale: 3,
          useCORS: true,
          windowWidth: 794,
          logging: false
        },
        jsPDF: { unit: 'pt', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['avoid-all', 'css'], before: '.page-break' }
      };

      try {
        html2pdf().from(element).set(opt).outputPdf('arraybuffer').then((buffer: ArrayBuffer) => {
          try {
            const bytes = new Uint8Array(buffer);
            const bytesArray = Array.from(bytes);
            invoke<string>('save_pdf_file', { bytes: bytesArray, filename })
              .then((savedPath) => {
                this.toastService.success(`PDF enregistré dans vos Téléchargements.`);
              })
              .catch((err) => {
                console.error('Failed to save PDF:', err);
                this.toastService.error(`Erreur lors du téléchargement du PDF: ${err}`);
              });
          } catch (innerErr: any) {
            console.error('Error inside downloadPdf buffer resolution:', innerErr);
            this.toastService.error(`Erreur interne: ${innerErr.message || innerErr}`);
          }
        }).catch((err: any) => {
          console.error('Error in html2pdf generation:', err);
          this.toastService.error(`Erreur de génération: ${err.message || err}`);
        });
      } catch (err: any) {
        console.error('Error initiating html2pdf:', err);
        this.toastService.error(`Erreur de génération: ${err.message || err}`);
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

    formatFrenchDate(dateStr ?: string): string {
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

    formatRIB(rib ?: string): string {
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



    formatNumber(val ?: number): string {
      if (val === undefined || val === null) return '0,00';
      return val.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
  }
