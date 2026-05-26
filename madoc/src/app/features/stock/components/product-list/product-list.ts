import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DbService, Item } from '../../../../core/services/db.service';
import { ToastService } from '../../../../core/services/toast.service';
import { ConfirmModal } from '../../../../shared/components/confirm-modal/confirm-modal';

@Component({
  selector: 'app-product-list',
  imports: [CommonModule, FormsModule, ConfirmModal],
  templateUrl: './product-list.html',
  styleUrl: './product-list.css',
})
export class ProductList implements OnInit {
  items: Item[] = [];
  
  // Form Binding
  newItem = { sku: '', description: '', price: 0, tax_rate_id: '20', type: 'good' as 'good'|'service', unit: '' };
  
  // UI States
  showForm: boolean = false;

  isConfirmModalOpen = false;
  confirmModalTitle = '';
  confirmModalMessage = '';
  confirmProductIdToDelete: number | null = null;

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
      this.newItem = { sku: '', description: '', price: 0, tax_rate_id: '20', type: 'good', unit: '' };
      this.showForm = false;
      await this.loadProducts();
      this.toastService.success('Article ajouté au catalogue avec succès !');
    } catch (e) {
      this.toastService.error('Erreur lors de l\'ajout: ' + e);
    }
  }

  deleteProduct(id: number) {
    const item = this.items.find(i => i.id === id);
    const desc = item ? ` "${item.description}"` : '';
    
    this.confirmModalTitle = 'Supprimer l\'article';
    this.confirmModalMessage = `Voulez-vous vraiment retirer l'article${desc} du catalogue ? Cette action est irréversible.`;
    this.confirmProductIdToDelete = id;
    this.isConfirmModalOpen = true;
  }

  async onConfirmDelete() {
    if (this.confirmProductIdToDelete !== null) {
      try {
        await this.dbService.deleteItem(this.confirmProductIdToDelete);
        await this.loadProducts();
        this.toastService.success('Article supprimé du catalogue avec succès.');
      } catch (e) {
        this.toastService.error('Impossible de supprimer cet article (il est probablement utilisé dans des documents existants).');
      } finally {
        this.isConfirmModalOpen = false;
        this.confirmProductIdToDelete = null;
      }
    }
  }

  onCancelDelete() {
    this.isConfirmModalOpen = false;
    this.confirmProductIdToDelete = null;
  }
}
