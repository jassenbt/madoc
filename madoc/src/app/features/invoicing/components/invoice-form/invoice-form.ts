import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { DbService, Contact, Item, Document, DocumentLine } from '../../../../core/services/db.service';
import { ToastService } from '../../../../core/services/toast.service';
import { combineLatest } from 'rxjs';

interface FormLine {
  item_id: number;
  description: string;
  quantity: number;
  unit_price: number;
  discount: number;
  tax_amount: number;
  total_line: number;
  unit?: string;
}

@Component({
  selector: 'app-invoice-form',
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './invoice-form.html',
  styleUrl: './invoice-form.css',
})
export class InvoiceForm implements OnInit {
  contacts: Contact[] = [];
  items: Item[] = [];

  // Dynamic Metadata Fields
  metadataFields: any[] = [];
  metadataValues: { [key: string]: any } = {};

  // Form Fields
  contact_id: number = 0;
  issue_date: string = '';
  due_date: string = '';
  status: string = 'pending';
  lines: FormLine[] = [];

  // Totals
  subtotal: number = 0;
  total_tax: number = 0;
  total_amount: number = 0;

  // Moroccan & Document Specific Fields
  is_avoir: boolean = false;
  corrected_invoice_ref: string = '';
  is_b2b: boolean = false;
  devis_ref: string = '';
  bc_ref: string = '';
  bl_ref: string = '';

  // Dynamic Context
  docType: 'quote' | 'invoice' | 'bl' | 'purchase_order' | 'receipt' | 'bill' | 'bc' = 'invoice';
  pageTitle: string = 'Nouvelle Facture';
  pageSubtitle: string = 'Créez une nouvelle facture et générez automatiquement ses écritures comptables.';
  cancelLink: string = '/sales/invoices';

  constructor(
    private dbService: DbService,
    private router: Router,
    private route: ActivatedRoute,
    private toastService: ToastService
  ) {
    const today = new Date();
    this.issue_date = today.toISOString().substring(0, 10);

    const thirtyDaysLater = new Date(today);
    thirtyDaysLater.setDate(today.getDate() + 30);
    this.due_date = thirtyDaysLater.toISOString().substring(0, 10);
  }

  async ngOnInit() {
    combineLatest([this.route.url, this.route.queryParams]).subscribe(async ([urlSegments, queryParams]) => {
      const fullUrl = this.router.url;
      const queryTargetType = queryParams['targetType'];

      if (queryTargetType) {
        this.docType = queryTargetType as any;
      } else {
        if (fullUrl.includes('quotes')) {
          this.docType = 'quote';
        } else if (fullUrl.includes('sales/orders')) {
          this.docType = 'bc';
        } else if (fullUrl.includes('deliveries')) {
          this.docType = 'bl';
        } else if (fullUrl.includes('purchases/orders')) {
          this.docType = 'purchase_order';
        } else if (fullUrl.includes('purchases/receipts')) {
          this.docType = 'receipt';
        } else if (fullUrl.includes('purchases/bills')) {
          this.docType = 'bill';
        } else {
          this.docType = 'invoice';
        }
      }

      if (this.docType === 'quote') {
        this.pageTitle = 'Nouveau Devis';
        this.pageSubtitle = 'Établissez une offre commerciale pour votre prospect.';
        this.cancelLink = '/sales/quotes';
        this.status = 'draft';
      } else if (this.docType === 'bc') {
        this.pageTitle = 'Nouveau Bon de Commande (BC)';
        this.pageSubtitle = 'Établissez un bon de commande client.';
        this.cancelLink = '/sales/orders';
        this.status = 'pending';
      } else if (this.docType === 'bl') {
        this.pageTitle = 'Nouveau Bon de Livraison (BL)';
        this.pageSubtitle = 'Rédigez un bon de livraison pour valider l\'expédition des marchandises.';
        this.cancelLink = '/sales/deliveries';
        this.status = 'pending';
      } else if (this.docType === 'purchase_order') {
        this.pageTitle = 'Nouveau Bon de Commande Fournisseur';
        this.pageSubtitle = 'Établissez un bon de commande pour votre fournisseur.';
        this.cancelLink = '/purchases/orders';
        this.status = 'pending';
      } else if (this.docType === 'receipt') {
        this.pageTitle = 'Nouveau Bon de Réception';
        this.pageSubtitle = 'Enregistrez la réception des articles de votre fournisseur.';
        this.cancelLink = '/purchases/receipts';
        this.status = 'pending';
      } else if (this.docType === 'bill') {
        this.pageTitle = 'Nouvelle Facture d\'Achat';
        this.pageSubtitle = 'Enregistrez une facture fournisseur et générez automatiquement ses écritures comptables.';
        this.cancelLink = '/purchases/bills';
        this.status = 'pending';
      } else {
        this.docType = 'invoice';
        this.pageTitle = 'Nouvelle Facture';
        this.pageSubtitle = 'Créez une nouvelle facture et générez automatiquement ses écritures comptables.';
        this.cancelLink = '/sales/invoices';
        this.status = 'pending';
      }

      try {
        const allContacts = await this.dbService.getContacts();
        // Filter based on sales/purchases context
        if (this.docType === 'purchase_order' || this.docType === 'receipt' || this.docType === 'bill') {
          this.contacts = allContacts.filter(c => c.type === 'supplier');
        } else {
          this.contacts = allContacts.filter(c => c.type === 'client');
        }

        this.items = await this.dbService.getItems();

        // Load custom metadata fields for active docType
        const savedMetaSettings = localStorage.getItem('madoc_document_metadata_settings');
        if (savedMetaSettings) {
          try {
            const parsed = JSON.parse(savedMetaSettings);
            const setting = parsed.find((s: any) => s.docType === this.docType);
            this.metadataFields = setting ? setting.fields : [];
            // Initialize metadataValues
            this.metadataValues = {};
            for (const f of this.metadataFields) {
              this.metadataValues[f.key] = '';
            }
          } catch (e) {
            console.error('Failed to load metadata fields:', e);
          }
        }

        // Try to load prefilled document if fromDocId is passed
        const fromDocIdStr = queryParams['fromDocId'];
        if (fromDocIdStr) {
          const fromDocId = parseInt(fromDocIdStr, 10);
          if (!isNaN(fromDocId)) {
            try {
              const details = await this.dbService.getDocumentDetails(fromDocId);

              // Pre-fill contact
              this.contact_id = details.document.contact_id;
              this.onContactChange();

              // Pre-fill references based on source type
              const sourceRef = this.formatDocNumber(details.document.type, details.document.id);
              if (details.document.type === 'quote') {
                this.devis_ref = sourceRef;
              } else if (details.document.type === 'bc') {
                this.bc_ref = sourceRef;
              } else if (details.document.type === 'bl') {
                this.bl_ref = sourceRef;
              }

              // Pre-fill metadata values from source document if present
              const sourceMetaVals = localStorage.getItem(`madoc_doc_metadata_values_${fromDocId}`);
              if (sourceMetaVals) {
                try {
                  const parsedVals = JSON.parse(sourceMetaVals);
                  for (const key of Object.keys(parsedVals)) {
                    if (this.metadataValues[key] !== undefined) {
                      this.metadataValues[key] = parsedVals[key];
                    }
                  }
                } catch (e) {
                  console.error('Failed to parse prefilled metadata values:', e);
                }
              }

              // Pre-fill lines
              this.lines = details.lines.map(line => ({
                item_id: line.item_id,
                description: line.description || '',
                quantity: Math.abs(line.quantity), // absolute values for generation
                unit_price: Math.abs(line.unit_price),
                discount: line.discount || 0,
                tax_amount: Math.abs(line.tax_amount || 0),
                total_line: (Math.abs(line.quantity) * Math.abs(line.unit_price) - (line.discount || 0)) + Math.abs(line.tax_amount || 0),
                unit: line.unit || ''
              }));
              this.calculateTotals();
            } catch (e) {
              console.error('Failed to prefill document details:', e);
              this.toastService.error('Erreur lors du pré-remplissage du document : ' + e);
            }
          }
        }

        // Start with 1 empty line if not pre-filled and no lines loaded
        if (this.lines.length === 0) {
          this.addLine();
        }
      } catch (e) {
        console.error('Failed to load initial data:', e);
        this.toastService.error('Erreur lors du chargement des données : ' + e);
      }
    });
  }

  addLine() {
    this.lines.push({
      item_id: 0,
      description: '',
      quantity: 1,
      unit_price: 0,
      discount: 0,
      tax_amount: 0,
      total_line: 0,
      unit: ''
    });
    this.calculateTotals();
  }

  removeLine(index: number) {
    this.lines.splice(index, 1);
    if (this.lines.length === 0) {
      this.addLine();
    }
    this.calculateTotals();
  }

  onItemChange(index: number) {
    const line = this.lines[index];
    const selectedItem = this.items.find(i => i.id === +line.item_id);
    if (selectedItem) {
      line.unit_price = selectedItem.price;
      line.description = selectedItem.description || '';
      line.unit = selectedItem.unit || '';
      this.calculateLine(index);
    }
  }

  onContactChange() {
    const selected = this.contacts.find(c => c.id === +this.contact_id);
    if (selected && selected.ice && selected.ice.replace(/[\s-]/g, '').length === 15) {
      this.is_b2b = true;
    } else {
      this.is_b2b = false;
    }
  }

  calculateLine(index: number) {
    const line = this.lines[index];
    const selectedItem = this.items.find(i => i.id === +line.item_id);
    const taxRate = selectedItem && selectedItem.tax_rate_id ? parseFloat(selectedItem.tax_rate_id) / 100 : 0.20; // Default 20%

    const base = line.quantity * line.unit_price - line.discount;
    line.tax_amount = base * taxRate;
    line.total_line = base + line.tax_amount;

    this.calculateTotals();
  }

  calculateTotals() {
    this.subtotal = 0;
    this.total_tax = 0;
    this.total_amount = 0;

    for (const line of this.lines) {
      const base = line.quantity * line.unit_price - line.discount;
      this.subtotal += base;
      this.total_tax += line.tax_amount;
    }
    this.total_amount = this.subtotal + this.total_tax;
  }

  async saveInvoice() {
    if (!this.contact_id || +this.contact_id === 0) {
      this.toastService.error(
        (this.docType === 'purchase_order' || this.docType === 'receipt' || this.docType === 'bill')
          ? 'Veuillez sélectionner un fournisseur.'
          : 'Veuillez sélectionner un client.'
      );
      return;
    }

    if (this.lines.some(l => !l.item_id || +l.item_id === 0 || (this.is_avoir ? l.quantity === 0 : l.quantity <= 0))) {
      this.toastService.error('Veuillez compléter correctement toutes les lignes.');
      return;
    }

    if (this.is_b2b) {
      const client = this.contacts.find(c => c.id === +this.contact_id);
      const cleanIce = client?.ice ? client.ice.replace(/[\s-]/g, '') : '';
      if (!cleanIce || !/^\d{15}$/.test(cleanIce)) {
        this.toastService.error("Pour une transaction B2B, le client sélectionné doit avoir un I.C.E. valide à 15 chiffres.");
        return;
      }
    }

    // Validate required custom metadata fields
    for (const field of this.metadataFields) {
      if (field.required && (!this.metadataValues[field.key] || !this.metadataValues[field.key].toString().trim())) {
        this.toastService.error(`Le champ "${field.label}" est obligatoire.`);
        return;
      }
    }

    const docLines: DocumentLine[] = this.lines.map(l => {
      let qty = l.quantity;
      let price = l.unit_price;
      if (this.is_avoir) {
        qty = -Math.abs(qty);
        price = Math.abs(price);
      }
      return {
        item_id: +l.item_id,
        description: l.description,
        quantity: qty,
        unit_price: price,
        discount: l.discount,
        tax_amount: this.is_avoir ? -Math.abs(l.tax_amount) : l.tax_amount,
        unit: l.unit || undefined
      };
    });

    const doc: Document = {
      type: this.docType,
      contact_id: +this.contact_id,
      issue_date: this.issue_date,
      due_date: (this.docType === 'bl' || this.docType === 'receipt' || this.docType === 'purchase_order' || this.docType === 'bc') ? undefined : this.due_date,
      status: this.status,
      total_amount: this.is_avoir ? -Math.abs(this.total_amount) : this.total_amount,
      is_avoir: this.is_avoir ? 1 : 0,
      corrected_invoice_ref: this.is_avoir ? this.corrected_invoice_ref : undefined,
      devis_ref: this.devis_ref || undefined,
      bc_ref: this.bc_ref || undefined,
      bl_ref: this.bl_ref || undefined
    };

    try {
      const savedDoc = await this.dbService.createDocument(doc, docLines);
      if (savedDoc && savedDoc.id) {
        localStorage.setItem(`madoc_doc_metadata_values_${savedDoc.id}`, JSON.stringify(this.metadataValues));
      }

      let msg = 'Document enregistré dans SQLite avec succès !';
      if (this.docType === 'invoice') {
        msg = 'Facture de vente enregistrée et journal comptable généré avec succès !';
      } else if (this.docType === 'bill') {
        msg = 'Facture d\'achat enregistrée et journal comptable généré avec succès !';
      } else if (this.docType === 'purchase_order') {
        msg = 'Bon de commande fournisseur enregistré avec succès !';
      } else if (this.docType === 'bc') {
        msg = 'Bon de commande client enregistré avec succès !';
      } else if (this.docType === 'receipt') {
        msg = 'Bon de réception enregistré avec succès !';
      }
      this.toastService.success(msg);
      this.router.navigate([this.cancelLink]);
    } catch (e) {
      this.toastService.error('Erreur lors de la sauvegarde: ' + e);
    }
  }

  formatDocNumber(type: string, id?: number): string {
    if (!id) return '';
    const paddedId = id.toString().padStart(3, '0');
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
}
