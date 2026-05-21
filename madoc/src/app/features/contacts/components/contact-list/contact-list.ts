import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { DbService, Contact } from '../../../../core/services/db.service';
import { ToastService } from '../../../../core/services/toast.service';

@Component({
  selector: 'app-contact-list',
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './contact-list.html',
  styleUrl: './contact-list.css',
})
export class ContactList implements OnInit {
  contacts: Contact[] = [];
  filteredContacts: Contact[] = [];
  contactType: 'client' | 'supplier' = 'client';

  // Dynamic Headings
  pageTitle: string = 'Clients';
  pageSubtitle: string = 'Gérez vos clients, coordonnées et identifiants fiscaux.';
  newButtonLabel: string = '+ Nouveau Client';

  // Search & Filter
  searchTerm: string = '';

  // KPI calculations
  totalCount = 0;
  activeCount = 0; // has email
  taxCount = 0;   // has tax id
  locatedCount = 0; // has address

  // Modal control
  showModal = false;
  editingContact: Contact | null = null;

  // Form bindings
  name: string = '';
  tax_id: string = '';
  email: string = '';
  address: string = '';

  constructor(
    private dbService: DbService, 
    private route: ActivatedRoute,
    private toastService: ToastService
  ) {}

  async ngOnInit() {
    this.route.url.subscribe(async () => {
      const fullUrl = this.route.snapshot.pathFromRoot
        .map(segment => segment.url.map(s => s.path).join('/'))
        .filter(p => p !== '')
        .join('/');

      if (fullUrl.includes('suppliers')) {
        this.contactType = 'supplier';
        this.pageTitle = 'Fournisseurs';
        this.pageSubtitle = 'Gérez vos fournisseurs, prestataires de service et coordonnées.';
        this.newButtonLabel = '+ Nouveau Fournisseur';
      } else {
        this.contactType = 'client';
        this.pageTitle = 'Clients';
        this.pageSubtitle = 'Gérez vos clients, coordonnées et identifiants fiscaux.';
        this.newButtonLabel = '+ Nouveau Client';
      }

      await this.loadContacts();
    });
  }

  async loadContacts() {
    try {
      const allContacts = await this.dbService.getContacts();
      this.contacts = allContacts.filter(c => c.type === this.contactType);
      this.calculateStats();
      this.filterContacts();
    } catch (e) {
      console.error(`Failed to load ${this.contactType}s from SQLite:`, e);
      this.toastService.error(`Erreur de chargement des contacts : ${e}`);
    }
  }

  calculateStats() {
    this.totalCount = this.contacts.length;
    this.activeCount = this.contacts.filter(c => c.email && c.email.trim() !== '').length;
    this.taxCount = this.contacts.filter(c => c.tax_id && c.tax_id.trim() !== '').length;
    this.locatedCount = this.contacts.filter(c => c.address && c.address.trim() !== '').length;
  }

  filterContacts() {
    this.filteredContacts = this.contacts.filter(c => {
      const matchesSearch = !this.searchTerm ||
        c.name.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        (c.email && c.email.toLowerCase().includes(this.searchTerm.toLowerCase())) ||
        (c.tax_id && c.tax_id.toLowerCase().includes(this.searchTerm.toLowerCase())) ||
        (c.address && c.address.toLowerCase().includes(this.searchTerm.toLowerCase()));

      return matchesSearch;
    });
  }

  openCreateModal() {
    this.editingContact = null;
    this.name = '';
    this.tax_id = '';
    this.email = '';
    this.address = '';
    this.showModal = true;
  }

  openEditModal(contact: Contact) {
    this.editingContact = contact;
    this.name = contact.name;
    this.tax_id = contact.tax_id || '';
    this.email = contact.email || '';
    this.address = contact.address || '';
    this.showModal = true;
  }

  closeModal() {
    this.showModal = false;
  }

  async saveContact() {
    if (!this.name || this.name.trim() === '') {
      this.toastService.warning('Veuillez renseigner le nom du contact.');
      return;
    }

    const payload: Contact = {
      name: this.name.trim(),
      type: this.contactType,
      tax_id: this.tax_id.trim() !== '' ? this.tax_id.trim() : undefined,
      email: this.email.trim() !== '' ? this.email.trim() : undefined,
      address: this.address.trim() !== '' ? this.address.trim() : undefined,
    };

    try {
      if (this.editingContact && this.editingContact.id) {
        payload.id = this.editingContact.id;
        await this.dbService.updateContact(payload);
        this.toastService.success('Contact mis à jour avec succès.');
      } else {
        await this.dbService.createContact(payload);
        this.toastService.success('Contact créé avec succès.');
      }
      this.closeModal();
      await this.loadContacts();
    } catch (e) {
      this.toastService.error('Erreur lors de l\'enregistrement du contact: ' + e);
    }
  }

  async deleteContact(contact: Contact) {
    if (!contact.id) return;
    
    const label = this.contactType === 'client' ? 'ce client' : 'ce fournisseur';
    if (confirm(`Voulez-vous vraiment supprimer ${label} "${contact.name}" ?`)) {
      try {
        await this.dbService.deleteContact(contact.id);
        this.toastService.success('Contact supprimé avec succès.');
        await this.loadContacts();
      } catch (e) {
        this.toastService.error('Erreur lors de la suppression: ' + e);
      }
    }
  }
}
