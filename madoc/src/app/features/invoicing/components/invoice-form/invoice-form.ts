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
  isEditing: boolean = false;
  editingDocId: number | null = null;

  parentInvoiceId: number | null = null;
  bypassEditing: boolean = false;

  get isFormDisabled(): boolean {
    if (this.bypassEditing) {
      return false;
    }
    return this.isEditing && this.status !== 'draft';
  }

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
    this.bypassEditing = localStorage.getItem('madoc_bypass_editing') === 'true';

    combineLatest([this.route.url, this.route.queryParams]).subscribe(async ([urlSegments, queryParams]) => {
      const fullUrl = this.router.url;
      const queryTargetType = queryParams['targetType'];

      const idParam = this.route.snapshot.params['id'];
      if (idParam) {
        this.isEditing = true;
        this.editingDocId = parseInt(idParam, 10);
      } else {
        this.isEditing = false;
        this.editingDocId = null;
      }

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
        this.pageTitle = this.isEditing ? 'Modifier le Devis' : 'Nouveau Devis';
        this.pageSubtitle = this.isEditing ? 'Modifiez les détails de ce devis commercial.' : 'Établissez une offre commerciale pour votre prospect.';
        this.cancelLink = '/sales/quotes';
        if (!this.isEditing) this.status = 'draft';
      } else if (this.docType === 'bc') {
        this.pageTitle = this.isEditing ? 'Modifier le Bon de Commande (BC)' : 'Nouveau Bon de Commande (BC)';
        this.pageSubtitle = this.isEditing ? 'Modifiez les détails de ce bon de commande client.' : 'Établissez un bon de commande client.';
        this.cancelLink = '/sales/orders';
        if (!this.isEditing) this.status = 'pending';
      } else if (this.docType === 'bl') {
        this.pageTitle = this.isEditing ? 'Modifier le Bon de Livraison (BL)' : 'Nouveau Bon de Livraison (BL)';
        this.pageSubtitle = this.isEditing ? 'Modifiez les détails de ce bon de livraison.' : 'Rédigez un bon de livraison pour valider l\'expédition des marchandises.';
        this.cancelLink = '/sales/deliveries';
        if (!this.isEditing) this.status = 'pending';
      } else if (this.docType === 'purchase_order') {
        this.pageTitle = this.isEditing ? 'Modifier le Bon de Commande Fournisseur' : 'Nouveau Bon de Commande Fournisseur';
        this.pageSubtitle = this.isEditing ? 'Modifiez les détails de ce bon de commande fournisseur.' : 'Établissez un bon de commande pour votre fournisseur.';
        this.cancelLink = '/purchases/orders';
        if (!this.isEditing) this.status = 'pending';
      } else if (this.docType === 'receipt') {
        this.pageTitle = this.isEditing ? 'Modifier le Bon de Réception' : 'Nouveau Bon de Réception';
        this.pageSubtitle = this.isEditing ? 'Modifiez les détails de ce bon de réception.' : 'Enregistrez la réception des articles de votre fournisseur.';
        this.cancelLink = '/purchases/receipts';
        if (!this.isEditing) this.status = 'pending';
      } else if (this.docType === 'bill') {
        this.pageTitle = this.isEditing ? 'Modifier la Facture d\'Achat' : 'Nouvelle Facture d\'Achat';
        this.pageSubtitle = this.isEditing ? 'Modifiez les détails de cette facture fournisseur.' : 'Enregistrez une facture fournisseur et générez automatiquement ses écritures comptables.';
        this.cancelLink = '/purchases/bills';
        if (!this.isEditing) this.status = 'pending';
      } else {
        this.docType = 'invoice';
        this.pageTitle = this.isEditing ? 'Modifier la Facture' : 'Nouvelle Facture';
        this.pageSubtitle = this.isEditing ? 'Modifiez les détails de cette facture de vente.' : 'Créez une nouvelle facture et générez automatiquement ses écritures comptables.';
        this.cancelLink = '/sales/invoices';
        if (!this.isEditing) this.status = 'pending';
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

        if (this.isEditing && this.editingDocId !== null) {
          try {
            const details = await this.dbService.getDocumentDetails(this.editingDocId);

            // Pre-fill contact
            this.contact_id = details.document.contact_id;
            this.onContactChange();

            // Prefill doc attributes
            this.issue_date = details.document.issue_date;
            this.due_date = details.document.due_date || '';
            this.status = details.document.status;
            this.is_avoir = details.document.is_avoir === 1;
            this.corrected_invoice_ref = details.document.corrected_invoice_ref || '';
            this.devis_ref = details.document.devis_ref || '';
            this.bc_ref = details.document.bc_ref || '';
            this.bl_ref = details.document.bl_ref || '';

            // Pre-fill metadata values from source document if present
            const savedMetaVals = localStorage.getItem(`madoc_doc_metadata_values_${this.editingDocId}`);
            if (savedMetaVals) {
              try {
                const parsedVals = JSON.parse(savedMetaVals);
                for (const key of Object.keys(parsedVals)) {
                  if (this.metadataValues[key] !== undefined) {
                    this.metadataValues[key] = parsedVals[key];
                  }
                }
              } catch (e) {
                console.error('Failed to parse document metadata values:', e);
              }
            }

            // Pre-fill lines
            this.lines = details.lines.map(line => ({
              item_id: line.item_id,
              description: line.description || '',
              quantity: Math.abs(line.quantity), // absolute values for UI input
              unit_price: Math.abs(line.unit_price),
              discount: line.discount || 0,
              tax_amount: Math.abs(line.tax_amount || 0),
              total_line: (Math.abs(line.quantity) * Math.abs(line.unit_price) - (line.discount || 0)) + Math.abs(line.tax_amount || 0),
              unit: line.unit || ''
            }));
            this.calculateTotals();
          } catch (e) {
            console.error('Failed to load document details for editing:', e);
            this.toastService.error('Erreur lors du chargement du document : ' + e);
          }
        } else {
          // Try to load prefilled document if fromDocId is passed
          const fromDocIdStr = queryParams['fromDocId'];
          const queryIsAvoir = queryParams['isAvoir'] === 'true';
          if (fromDocIdStr) {
            const fromDocId = parseInt(fromDocIdStr, 10);
            if (!isNaN(fromDocId)) {
              try {
                const details = await this.dbService.getDocumentDetails(fromDocId);

                // Pre-fill contact
                this.contact_id = details.document.contact_id;
                this.onContactChange();

                // Pre-fill references based on source type
                const sourceRef = this.formatDocNumber(details.document.type, details.document.id, details.document.is_avoir, details.document.status, details.document.doc_number);
                if (queryIsAvoir) {
                  this.is_avoir = true;
                  this.parentInvoiceId = fromDocId;
                  this.corrected_invoice_ref = sourceRef;
                  this.pageTitle = "Nouvelle Facture d'Avoir";
                  this.pageSubtitle = `Générez un avoir pour corriger ou annuler la facture ${sourceRef}.`;
                } else {
                  if (details.document.type === 'quote') {
                    this.devis_ref = sourceRef;
                  } else if (details.document.type === 'bc') {
                    this.bc_ref = sourceRef;
                  } else if (details.document.type === 'bl') {
                    this.bl_ref = sourceRef;
                  }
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
      line.description = '';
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

    if (this.isEditing && this.editingDocId !== null) {
      doc.id = this.editingDocId;
    }

    try {
      if (this.isEditing && this.editingDocId !== null) {
        await this.dbService.updateDocument(doc, docLines);
        localStorage.setItem(`madoc_doc_metadata_values_${this.editingDocId}`, JSON.stringify(this.metadataValues));
      } else {
        const savedDoc = await this.dbService.createDocument(doc, docLines);
        if (savedDoc && savedDoc.id) {
          localStorage.setItem(`madoc_doc_metadata_values_${savedDoc.id}`, JSON.stringify(this.metadataValues));
        }
      }

      // Automatically update status of parent/original invoice to 'cancelled' if generating an Avoir
      if (this.is_avoir && this.corrected_invoice_ref) {
        let parentId = this.parentInvoiceId;
        if (!parentId) {
          const parentInv = await this.findInvoiceByRef(this.corrected_invoice_ref);
          if (parentInv && parentInv.id) {
            parentId = parentInv.id;
          }
        }
        if (parentId) {
          await this.dbService.updateDocumentStatus(parentId, 'cancelled');
        }
      }

      let msg = this.isEditing ? 'Document mis à jour avec succès !' : 'Document enregistré avec succès !';
      if (this.docType === 'invoice') {
        msg = this.isEditing
          ? 'Facture de vente mise à jour et journal comptable mis à jour avec succès !'
          : 'Facture de vente enregistrée et journal comptable généré avec succès !';
      } else if (this.docType === 'bill') {
        msg = this.isEditing
          ? 'Facture d\'achat mise à jour et journal comptable mis à jour avec succès !'
          : 'Facture d\'achat enregistrée et journal comptable généré avec succès !';
      } else if (this.docType === 'purchase_order') {
        msg = this.isEditing ? 'Bon de commande fournisseur mis à jour avec succès !' : 'Bon de commande fournisseur enregistré avec succès !';
      } else if (this.docType === 'bc') {
        msg = this.isEditing ? 'Bon de commande client mis à jour avec succès !' : 'Bon de commande client enregistré avec succès !';
      } else if (this.docType === 'receipt') {
        msg = this.isEditing ? 'Bon de réception mis à jour avec succès !' : 'Bon de réception enregistré avec succès !';
      }
      this.toastService.success(msg);
      this.router.navigate([this.cancelLink]);
    } catch (e) {
      this.toastService.error('Erreur lors de la sauvegarde: ' + e);
    }
  }

  async loadInvoiceSequenceMaps() {
    // Sequence maps are no longer used — doc numbers are generated and persisted by the backend.
    // Kept as a no-op so any remaining calls don't break.
  }

  async findInvoiceByRef(ref: string): Promise<Document | null> {
    if (!ref) return null;
    try {
      const allInvoices = await this.dbService.getDocuments('invoice');
      // Match directly on the backend-persisted doc_number field
      const found = allInvoices.find(inv => inv.doc_number === ref);
      return found || null;
    } catch (e) {
      console.error('Error finding parent invoice by reference:', e);
    }
    return null;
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
}
