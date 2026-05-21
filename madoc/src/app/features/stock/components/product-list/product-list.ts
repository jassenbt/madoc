import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DbService, Item } from '../../../../core/services/db.service';
import { ToastService } from '../../../../core/services/toast.service';

@Component({
  selector: 'app-product-list',
  imports: [CommonModule, FormsModule],
  templateUrl: './product-list.html',
  styleUrl: './product-list.css',
})
export class ProductList implements OnInit {
  items: Item[] = [];
  
  // Form Binding
  newItem = { sku: '', description: '', price: 0, tax_rate_id: '20', type: 'good' as 'good'|'service' };
  
  // UI States
  showForm: boolean = false;

  constructor(private dbService: DbService, private toastService: ToastService) {}

  async ngOnInit() {
    await this.loadProducts();
  }

  async loadProducts() {
    try {
      this.items = await this.dbService.getItems();
    } catch (e) {
      console.error('Failed to load items from SQLite:', e);
    }
  }

  toggleForm() {
    this.showForm = !this.showForm;
  }

  async addProduct() {
    if (!this.newItem.sku || !this.newItem.description) {
      this.toastService.warning('Veuillez renseigner le SKU et la désignation.');
      return;
    }
    
    try {
      await this.dbService.createItem(this.newItem);
      this.newItem = { sku: '', description: '', price: 0, tax_rate_id: '20', type: 'good' };
      this.showForm = false;
      await this.loadProducts();
      this.toastService.success('Article ajouté au catalogue avec succès !');
    } catch (e) {
      this.toastService.error('Erreur lors de l\'ajout: ' + e);
    }
  }

  async deleteProduct(id: number) {
    if (confirm('Voulez-vous vraiment retirer cet article du catalogue ?')) {
      try {
        await this.dbService.deleteItem(id);
        await this.loadProducts();
        this.toastService.success('Article supprimé du catalogue avec succès.');
      } catch (e) {
        this.toastService.error('Impossible de supprimer cet article (il est probablement utilisé dans des factures ou devis existants).');
      }
    }
  }
}
