import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { invoke } from '@tauri-apps/api/core';
import { DbService, Contact } from '../../../../core/services/db.service';
import { ToastService } from '../../../../core/services/toast.service';
import { ConfirmModal } from '../../../../shared/components/confirm-modal/confirm-modal';

@Component({
  selector: 'app-contact-list',
  imports: [CommonModule, RouterModule, FormsModule, ConfirmModal],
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

  isConfirmModalOpen = false;
  confirmModalTitle = '';
  confirmModalMessage = '';
  confirmContactToDelete: Contact | null = null;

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
  ice: string = '';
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
    this.ice = '';
    this.email = '';
    this.address = '';
    this.showModal = true;
  }

  openEditModal(contact: Contact) {
    this.editingContact = contact;
    this.name = contact.name;
    this.tax_id = contact.tax_id || '';
    this.ice = contact.ice || '';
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

    const cleanIce = this.ice ? this.ice.replace(/[\s-]/g, '') : '';
    if (cleanIce && !/^\d{15}$/.test(cleanIce)) {
      this.toastService.warning("L'I.C.E. doit contenir exactement 15 chiffres.");
      return;
    }

    const cleanTax = this.tax_id ? this.tax_id.replace(/[\s-]/g, '') : '';
    if (cleanTax && !/^\d{1,8}$/.test(cleanTax)) {
      this.toastService.warning("L'Identifiant Fiscal (I.F.) doit contenir entre 1 et 8 chiffres.");
      return;
    }

    const payload: Contact = {
      name: this.name.trim(),
      type: this.contactType,
      tax_id: cleanTax !== '' ? cleanTax : undefined,
      ice: cleanIce !== '' ? cleanIce : undefined,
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

  deleteContact(contact: Contact) {
    if (!contact.id) return;
    
    const label = this.contactType === 'client' ? 'ce client' : 'ce fournisseur';
    this.confirmModalTitle = 'Supprimer le contact';
    this.confirmModalMessage = `Voulez-vous vraiment supprimer ${label} "${contact.name}" ? Cette action est irréversible.`;
    this.confirmContactToDelete = contact;
    this.isConfirmModalOpen = true;
  }

  async onConfirmDelete() {
    if (this.confirmContactToDelete && this.confirmContactToDelete.id) {
      try {
        await this.dbService.deleteContact(this.confirmContactToDelete.id);
        this.toastService.success('Contact supprimé avec succès.');
        await this.loadContacts();
      } catch (e) {
        this.toastService.error('Erreur lors de la suppression (ce contact est probablement lié à des documents existants) : ' + e);
      } finally {
        this.isConfirmModalOpen = false;
        this.confirmContactToDelete = null;
      }
    }
  }

  onCancelDelete() {
    this.isConfirmModalOpen = false;
    this.confirmContactToDelete = null;
  }

  exportCsv() {
    const typeLabel = this.contactType === 'client' ? 'clients' : 'fournisseurs';
    const rows: string[] = [
      'Nom / Raison Sociale,Email,Identifiant Fiscal (IF),ICE,Adresse'
    ];

    for (const c of this.filteredContacts) {
      rows.push([
        `"${(c.name || '').replace(/"/g, '""')}"`,
        `"${(c.email || '').replace(/"/g, '""')}"`,
        c.tax_id || '',
        c.ice || '',
        `"${(c.address || '').replace(/"/g, '""')}"`,
      ].join(','));
    }

    const csvContent = rows.join('\n');
    const bytes = new TextEncoder().encode(csvContent);
    const bytesArray = Array.from(bytes);
    const filename = `${typeLabel}-${new Date().toISOString().substring(0, 10)}.csv`;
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
}
