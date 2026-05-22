import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { DbService, Contact, Item, Document, DocumentLine } from '../../../../core/services/db.service';
import { ToastService } from '../../../../core/services/toast.service';

interface FormLine {
  item_id: number;
  description: string;
  quantity: number;
  unit_price: number;
  discount: number;
  tax_amount: number;
  total_line: number;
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
  docType: 'quote' | 'invoice' | 'bl' | 'purchase_order' | 'receipt' | 'bill' = 'invoice';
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
    this.route.url.subscribe(async url => {
      // Find active path from parent/child segments
      const fullUrl = this.route.snapshot.pathFromRoot
        .map(segment => segment.url.map(s => s.path).join('/'))
        .filter(p => p !== '')
        .join('/');

      if (fullUrl.includes('quotes')) {
        this.docType = 'quote';
        this.pageTitle = 'Nouveau Devis';
        this.pageSubtitle = 'Établissez une offre commerciale pour votre prospect.';
        this.cancelLink = '/sales/quotes';
        this.status = 'draft';
      } else if (fullUrl.includes('deliveries')) {
        this.docType = 'bl';
        this.pageTitle = 'Nouveau Bon de Livraison (BL)';
        this.pageSubtitle = 'Rédigez un bon de livraison pour valider l\'expédition des marchandises.';
        this.cancelLink = '/sales/deliveries';
        this.status = 'pending';
      } else if (fullUrl.includes('purchases/orders')) {
        this.docType = 'purchase_order';
        this.pageTitle = 'Nouveau Bon de Commande Fournisseur';
        this.pageSubtitle = 'Établissez un bon de commande pour votre fournisseur.';
        this.cancelLink = '/purchases/orders';
        this.status = 'pending';
      } else if (fullUrl.includes('purchases/receipts')) {
        this.docType = 'receipt';
        this.pageTitle = 'Nouveau Bon de Réception';
        this.pageSubtitle = 'Enregistrez la réception des articles de votre fournisseur.';
        this.cancelLink = '/purchases/receipts';
        this.status = 'pending';
      } else if (fullUrl.includes('purchases/bills')) {
        this.docType = 'bill';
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
        
        // Start with 1 empty line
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
      total_line: 0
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
        tax_amount: this.is_avoir ? -Math.abs(l.tax_amount) : l.tax_amount
      };
    });

    const doc: Document = {
      type: this.docType,
      contact_id: +this.contact_id,
      issue_date: this.issue_date,
      due_date: (this.docType === 'bl' || this.docType === 'receipt' || this.docType === 'purchase_order') ? undefined : this.due_date,
      status: this.status,
      total_amount: this.is_avoir ? -Math.abs(this.total_amount) : this.total_amount,
      is_avoir: this.is_avoir ? 1 : 0,
      corrected_invoice_ref: this.is_avoir ? this.corrected_invoice_ref : undefined,
      devis_ref: this.devis_ref || undefined,
      bc_ref: this.bc_ref || undefined,
      bl_ref: this.bl_ref || undefined
    };

    try {
      await this.dbService.createDocument(doc, docLines);
      
      let msg = 'Document enregistré dans SQLite avec succès !';
      if (this.docType === 'invoice') {
        msg = 'Facture de vente enregistrée et journal comptable généré avec succès !';
      } else if (this.docType === 'bill') {
        msg = 'Facture d\'achat enregistrée et journal comptable généré avec succès !';
      } else if (this.docType === 'purchase_order') {
        msg = 'Bon de commande fournisseur enregistré avec succès !';
      } else if (this.docType === 'receipt') {
        msg = 'Bon de réception enregistré avec succès !';
      }
      this.toastService.success(msg);
      this.router.navigate([this.cancelLink]);
    } catch (e) {
      this.toastService.error('Erreur lors de la sauvegarde: ' + e);
    }
  }
}
