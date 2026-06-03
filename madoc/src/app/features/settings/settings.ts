import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { ToastService } from '../../core/services/toast.service';
import { DbService } from '../../core/services/db.service';
import { GDriveService, GDriveBackupFile } from '../../core/services/gdrive.service';

export interface CompanySettings {
  name: string;
  taxId: string;
  ice: string;
  email: string;
  phone: string;
  address: string;
  logoText: string;
  logoUrl: string;        // base64 data URL of the company logo
  legalForm: string;
  capitalSocial: string;
  rc: string;
  tp: string;
  rib: string;
}

export interface PrintSettings {
  template: 'classique' | 'moderne' | 'prestige';
  accentColor: string;
  letterhead: boolean; // "Avec en-tête" - hides header/footer, reserves space for pre-printed paper
}

export interface MetadataField {
  label: string;
  key: string;
  type: 'text' | 'number' | 'date';
  required: boolean;
  position?: 'top' | 'bottom';
}

export interface DocumentMetadataSetting {
  docType: string;
  fields: MetadataField[];
}

@Component({
  selector: 'app-settings',
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './settings.html',
  styleUrl: './settings.css',
})
export class Settings implements OnInit {
  company: CompanySettings = {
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

  print: PrintSettings = {
    template: 'classique',
    accentColor: 'indigo',
    letterhead: false
  };

  accentColors = [
    { value: 'indigo', label: 'Indigo Royal', hex: '#6366f1' },
    { value: 'blue', label: 'Bleu Maroc', hex: '#3b82f6' },
    { value: 'emerald', label: 'Émeraude', hex: '#10b981' },
    { value: 'slate', label: 'Graphite', hex: '#64748b' }
  ];

  // Custom Metadata Settings
  metadataSettings: DocumentMetadataSetting[] = [];
  activeMetaDocType: string = 'quote';
  newMetaLabel: string = '';
  newMetaType: 'text' | 'number' | 'date' = 'text';
  newMetaRequired: boolean = false;
  newMetaPosition: 'top' | 'bottom' = 'top';

  // Backup & Google Drive Sync State
  isGDriveConnected = false;
  gdriveEmail = '';
  authCode = '';
  clientId = ''; // Will load from localStorage or default
  clientSecret = ''; // Will load from localStorage or default
  showOAuthSettings = false;
  isGDriveBackingUp = false;
  isGDriveLoadingBackups = false;
  gdriveBackups: GDriveBackupFile[] = [];
  selectedGDriveBackupId = '';

  // Automatic Backup State
  autoBackupEnabled = false;
  autoBackupInterval: 'startup' | 'hourly' | 'daily' | 'weekly' = 'daily';
  autoBackupTarget: 'local' | 'gdrive' | 'both' = 'local';
  maxRetention = 10;
  lastBackupTimeStr = 'Jamais';
  localAutoBackups: any[] = [];

  // Custom paths
  downloadPath = '';
  backupPath = '';
  bypassEditing = false;

  // Tabbed Navigation
  activeTab: string = 'profile';

  setActiveTab(tab: string) {
    this.activeTab = tab;
    if (tab === 'backup') {
      this.loadLocalAutoBackups();
      if (this.isGDriveConnected) {
        this.listGDriveBackups();
      }
    }
  }

  ngOnInit() {
    this.loadSettings();
  }


  loadSettings() {
    const savedCompany = localStorage.getItem('madoc_company_settings');
    if (savedCompany) {
      try {
        const parsed = JSON.parse(savedCompany);
        this.company = {
          ...this.company,
          ...parsed
        };
      } catch (e) {
        console.error('Failed to parse company settings:', e);
      }
    } else {
      // Seed default
      localStorage.setItem('madoc_company_settings', JSON.stringify(this.company));
    }

    const savedPrint = localStorage.getItem('madoc_print_settings');
    if (savedPrint) {
      try {
        this.print = JSON.parse(savedPrint);
      } catch (e) {
        console.error('Failed to parse print settings:', e);
      }
    } else {
      // Seed default
      localStorage.setItem('madoc_print_settings', JSON.stringify(this.print));
    }

    const savedMeta = localStorage.getItem('madoc_document_metadata_settings');
    if (savedMeta) {
      try {
        this.metadataSettings = JSON.parse(savedMeta);
        // Ensure all 7 document types exist and have the 'Objet' field
        const docTypes = ['quote', 'bc', 'bl', 'invoice', 'purchase_order', 'receipt', 'bill'];
        let updated = false;
        for (const type of docTypes) {
          let setting = this.metadataSettings.find(s => s.docType === type);
          if (!setting) {
            setting = { docType: type, fields: [] };
            this.metadataSettings.push(setting);
            updated = true;
          }
          const hasObjet = setting.fields.some(f => f.key === 'objet');
          if (!hasObjet) {
            setting.fields.unshift({
              label: 'Objet',
              key: 'objet',
              type: 'text',
              required: false,
              position: 'top'
            });
            updated = true;
          }
        }
        if (updated) {
          localStorage.setItem('madoc_document_metadata_settings', JSON.stringify(this.metadataSettings));
        }
      } catch (e) {
        console.error('Failed to parse metadata settings:', e);
      }
    } else {
      // Seed default metadata settings for all 7 types with 'Objet' as first field
      this.metadataSettings = [
        {
          docType: 'quote',
          fields: [
            { label: 'Objet', key: 'objet', type: 'text', required: false, position: 'top' },
            { label: 'Agent Commercial', key: 'agent_commercial', type: 'text', required: false, position: 'top' }
          ]
        },
        {
          docType: 'bc',
          fields: [
            { label: 'Objet', key: 'objet', type: 'text', required: false, position: 'top' },
            { label: 'N° Commande Externe', key: 'no_commande_externe', type: 'text', required: false, position: 'top' }
          ]
        },
        {
          docType: 'bl',
          fields: [
            { label: 'Objet', key: 'objet', type: 'text', required: false, position: 'top' },
            { label: 'Livreur', key: 'livreur', type: 'text', required: false, position: 'top' }
          ]
        },
        {
          docType: 'invoice',
          fields: [
            { label: 'Objet', key: 'objet', type: 'text', required: false, position: 'top' },
            { label: 'N° Contrat', key: 'no_contrat', type: 'text', required: false, position: 'top' }
          ]
        },
        {
          docType: 'purchase_order',
          fields: [
            { label: 'Objet', key: 'objet', type: 'text', required: false, position: 'top' }
          ]
        },
        {
          docType: 'receipt',
          fields: [
            { label: 'Objet', key: 'objet', type: 'text', required: false, position: 'top' }
          ]
        },
        {
          docType: 'bill',
          fields: [
            { label: 'Objet', key: 'objet', type: 'text', required: false, position: 'top' }
          ]
        }
      ];
      localStorage.setItem('madoc_document_metadata_settings', JSON.stringify(this.metadataSettings));
    }

    // Load Google Drive & OAuth Settings
    this.clientId = localStorage.getItem('madoc_gdrive_client_id') || '364807490284-9r0j39a09s8f0a9sf80saf8saf8safas.apps.googleusercontent.com';
    this.clientSecret = localStorage.getItem('madoc_gdrive_client_secret') || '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f';
    this.isGDriveConnected = localStorage.getItem('madoc_gdrive_connected') === 'true';
    this.gdriveEmail = localStorage.getItem('madoc_gdrive_email') || '';

    if (this.isGDriveConnected) {
      this.listGDriveBackups();
    }

    // Load Automatic Backup Settings
    this.autoBackupEnabled = localStorage.getItem('madoc_backup_auto_enabled') === 'true';
    this.autoBackupInterval = (localStorage.getItem('madoc_backup_auto_interval') as any) || 'daily';
    this.autoBackupTarget = (localStorage.getItem('madoc_backup_auto_target') as any) || 'local';
    const retentionVal = localStorage.getItem('madoc_backup_max_retention');
    this.maxRetention = retentionVal ? parseInt(retentionVal, 10) : 10;
    const lastTime = localStorage.getItem('madoc_backup_last_time');
    this.lastBackupTimeStr = lastTime ? new Date(lastTime).toLocaleString() : 'Jamais';

    // Load Custom storage paths
    this.downloadPath = localStorage.getItem('madoc_download_path') || '';
    this.backupPath = localStorage.getItem('madoc_backup_path') || '';
    this.bypassEditing = localStorage.getItem('madoc_bypass_editing') === 'true';

    this.loadLocalAutoBackups();
  }

  constructor(
    private toastService: ToastService,
    private dbService: DbService,
    private gdriveService: GDriveService
  ) { }

  saveSettings() {
    // Validate Moroccan Legal IDs
    // 1. ICE: 15 digits
    const cleanIce = this.company.ice ? this.company.ice.replace(/[\s-]/g, '') : '';
    if (!/^\d{15}$/.test(cleanIce)) {
      this.toastService.error("L'I.C.E. doit contenir exactement 15 chiffres.");
      return;
    }

    // 2. IF: Up to 8 digits
    const cleanTax = this.company.taxId ? this.company.taxId.replace(/[\s-]/g, '') : '';
    if (!/^\d{1,8}$/.test(cleanTax)) {
      this.toastService.error("L'Identifiant Fiscal (I.F.) doit contenir entre 1 et 8 chiffres.");
      return;
    }

    // 3. TP: 8 digits
    const cleanTp = this.company.tp ? this.company.tp.replace(/[\s-]/g, '') : '';
    if (!/^\d{8}$/.test(cleanTp)) {
      this.toastService.error("La Taxe Professionnelle (T.P.) doit contenir exactement 8 chiffres.");
      return;
    }

    // 4. RIB: 24 digits
    const cleanRib = this.company.rib ? this.company.rib.replace(/[\s-]/g, '') : '';
    if (!/^\d{24}$/.test(cleanRib)) {
      this.toastService.error("Le R.I.B. doit contenir exactement 24 chiffres.");
      return;
    }

    try {
      localStorage.setItem('madoc_company_settings', JSON.stringify(this.company));
      localStorage.setItem('madoc_print_settings', JSON.stringify(this.print));
      localStorage.setItem('madoc_document_metadata_settings', JSON.stringify(this.metadataSettings));

      // Save Automatic Backup Settings
      localStorage.setItem('madoc_backup_auto_enabled', String(this.autoBackupEnabled));
      localStorage.setItem('madoc_backup_auto_interval', this.autoBackupInterval);
      localStorage.setItem('madoc_backup_auto_target', this.autoBackupTarget);
      localStorage.setItem('madoc_backup_max_retention', String(this.maxRetention));

      // Save Custom storage paths
      localStorage.setItem('madoc_download_path', this.downloadPath);
      localStorage.setItem('madoc_backup_path', this.backupPath);
      localStorage.setItem('madoc_bypass_editing', String(this.bypassEditing));

      this.toastService.success('Paramètres enregistrés avec succès !');
    } catch (e) {
      this.toastService.error('Erreur lors de la sauvegarde: ' + e);
    }
  }

  selectTemplate(tmpl: 'classique' | 'moderne' | 'prestige') {
    this.print.template = tmpl;
  }

  selectAccentColor(color: string) {
    this.print.accentColor = color;
  }

  /** Reads an image file from a file-input and stores it as base64 in logoUrl */
  uploadLogo(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.toastService.error('Veuillez sélectionner un fichier image (PNG, JPG, SVG…)');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e: ProgressEvent<FileReader>) => {
      this.company.logoUrl = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  }

  removeLogo() {
    this.company.logoUrl = '';
  }

  getActiveMetaFields(): MetadataField[] {
    const setting = this.metadataSettings.find(s => s.docType === this.activeMetaDocType);
    return setting ? setting.fields : [];
  }

  addMetadataField() {
    if (!this.newMetaLabel.trim()) {
      this.toastService.error("Veuillez saisir un libellé de champ.");
      return;
    }

    let setting = this.metadataSettings.find(s => s.docType === this.activeMetaDocType);
    if (!setting) {
      setting = { docType: this.activeMetaDocType, fields: [] };
      this.metadataSettings.push(setting);
    }

    const key = this.newMetaLabel.toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '') // remove accents
      .replace(/[^a-z0-9]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '');

    if (setting.fields.some(f => f.key === key)) {
      this.toastService.error("Un champ avec ce libellé existe déjà.");
      return;
    }

    setting.fields.push({
      label: this.newMetaLabel.trim(),
      key,
      type: this.newMetaType,
      required: this.newMetaRequired,
      position: this.newMetaPosition
    });

    this.newMetaLabel = '';
    this.newMetaType = 'text';
    this.newMetaRequired = false;
    this.newMetaPosition = 'top';
    this.toastService.success("Champ de métadonnée ajouté.");
  }

  removeMetadataField(key: string) {
    const setting = this.metadataSettings.find(s => s.docType === this.activeMetaDocType);
    if (setting) {
      setting.fields = setting.fields.filter(f => f.key !== key);
      this.toastService.success("Champ de métadonnée supprimé.");
    }
  }

  // ==========================================
  // LOCAL BACKUP & RESTORE METHODS
  // ==========================================

  async exportLocalBackup() {
    try {
      this.toastService.success('Préparation de la sauvegarde...');
      // 1. Export database bytes from SQLite
      const dbBytes = await this.dbService.exportDatabase();

      // 2. Scan localStorage for any madoc settings
      const settingsKeys = [
        'madoc_company_settings',
        'madoc_print_settings',
        'madoc_print_options',
        'madoc_document_metadata_settings',
        'madoc_gdrive_connected',
        'madoc_gdrive_email',
        'madoc_gdrive_refresh_token',
        'madoc_gdrive_client_id',
        'madoc_gdrive_client_secret'
      ];

      const settings: { [key: string]: string | null } = {};
      for (const key of settingsKeys) {
        settings[key] = localStorage.getItem(key);
      }

      // Add dynamic metadata document values and attachments
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.startsWith('madoc_doc_metadata_values_') || key.startsWith('madoc_bill_attachment_'))) {
          settings[key] = localStorage.getItem(key);
        }
      }

      const backupBundle = {
        version: '1.0',
        backup_date: new Date().toISOString(),
        db_bytes: dbBytes,
        settings: settings
      };

      // 3. Open save dialog
      const { save } = await import('@tauri-apps/plugin-dialog');
      const filePath = await save({
        title: 'Enregistrer la Sauvegarde',
        defaultPath: `madoc_backup_${new Date().toISOString().split('T')[0]}_${Date.now()}.madoc`,
        filters: [{ name: 'MADOC Backup', extensions: ['madoc'] }]
      });

      if (!filePath) {
        this.toastService.warning('Sauvegarde annulée.');
        return;
      }

      // 4. Convert bundle to string/bytes and write file
      const bundleString = JSON.stringify(backupBundle);
      const encoder = new TextEncoder();
      const bytesArray = Array.from(encoder.encode(bundleString));

      await this.dbService.saveBackupFile(filePath, bytesArray);
      this.toastService.success('Sauvegarde locale créée avec succès !');
    } catch (e: any) {
      console.error(e);
      this.toastService.error('Erreur lors de la sauvegarde : ' + (e.message || e));
    }
  }

  async importLocalBackup() {
    try {
      const { open } = await import('@tauri-apps/plugin-dialog');
      const selected = await open({
        title: 'Sélectionner une Sauvegarde',
        multiple: false,
        filters: [{ name: 'MADOC Backup', extensions: ['madoc'] }]
      });

      if (!selected) {
        this.toastService.warning('Restauration annulée.');
        return;
      }

      const filePath = typeof selected === 'string' ? selected : (selected as any).path ?? '';
      this.toastService.success('Lecture de la sauvegarde...');

      const bytesArray = await this.dbService.readBackupFile(filePath);
      const decoder = new TextDecoder();
      const bundleString = decoder.decode(new Uint8Array(bytesArray));
      const backupBundle = JSON.parse(bundleString);

      if (backupBundle.version !== '1.0' || !backupBundle.db_bytes || !backupBundle.settings) {
        throw new Error('Format de sauvegarde invalide.');
      }

      this.toastService.success('Restauration des données locales et configurations...');

      // 1. Restore localStorage keys
      const settings = backupBundle.settings;
      for (const key of Object.keys(settings)) {
        if (settings[key] !== null) {
          localStorage.setItem(key, settings[key]);
        } else {
          localStorage.removeItem(key);
        }
      }

      // 2. Restore database in Rust
      await this.dbService.importDatabase(backupBundle.db_bytes);

      this.toastService.success('Données restaurées ! Rechargement de l\'application...');
      setTimeout(() => {
        window.location.reload();
      }, 1500);

    } catch (e: any) {
      console.error(e);
      this.toastService.error('Échec de la restauration : ' + (e.message || e));
    }
  }

  // ==========================================
  // GOOGLE DRIVE SYNC METHODS
  // ==========================================

  getGoogleAuthUrl() {
    const scope = encodeURIComponent('https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.email');
    const redirectUri = encodeURIComponent('http://localhost');
    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${this.clientId}&redirect_uri=${redirectUri}&response_type=code&scope=${scope}&access_type=offline&prompt=select_account`;

    // Open in browser
    import('@tauri-apps/plugin-opener').then(m => {
      m.openUrl(authUrl);
      this.toastService.success('Page d\'autorisation ouverte dans votre navigateur.');
    }).catch(e => {
      console.error(e);
      window.open(authUrl, '_blank');
    });
  }

  async connectGDrive() {
    if (!this.authCode.trim()) {
      this.toastService.error('Veuillez saisir le code d\'autorisation Google ou l\'adresse URL complète.');
      return;
    }

    try {
      this.toastService.success('Connexion à Google Drive en cours...');

      let code = this.authCode.trim();
      if (code.includes('code=')) {
        try {
          const urlParams = new URLSearchParams(code.split('?')[1]);
          code = urlParams.get('code') || code;
        } catch (e) {
          console.error('Failed to parse URL query params', e);
        }
      }

      // Save OAuth config in localStorage
      localStorage.setItem('madoc_gdrive_client_id', this.clientId);
      localStorage.setItem('madoc_gdrive_client_secret', this.clientSecret);

      // Exchange code for tokens
      const tokenData = await this.gdriveService.exchangeAuthCode(code, this.clientId, this.clientSecret);
      const refreshToken = tokenData.refresh_token;
      const accessToken = tokenData.access_token;

      if (!refreshToken) {
        throw new Error('Aucun Refresh Token reçu. Si vous vous êtes déjà connecté auparavant, révoquez d\'abord l\'accès dans vos paramètres Google ou utilisez une fenêtre privée.');
      }

      // Fetch user profile email
      const userInfo = await this.gdriveService.getUserInfo(accessToken);
      const email = userInfo.email || 'Utilisateur Google';

      // Persist credentials
      localStorage.setItem('madoc_gdrive_connected', 'true');
      localStorage.setItem('madoc_gdrive_email', email);
      localStorage.setItem('madoc_gdrive_refresh_token', refreshToken);

      this.isGDriveConnected = true;
      this.gdriveEmail = email;
      this.authCode = '';

      this.toastService.success(`Connecté avec succès en tant que ${email} !`);

      // Auto list backups
      await this.listGDriveBackups();

    } catch (e: any) {
      console.error(e);
      this.toastService.error('Erreur de connexion : ' + (e.message || e));
    }
  }

  disconnectGDrive() {
    localStorage.removeItem('madoc_gdrive_connected');
    localStorage.removeItem('madoc_gdrive_email');
    localStorage.removeItem('madoc_gdrive_refresh_token');

    this.isGDriveConnected = false;
    this.gdriveEmail = '';
    this.gdriveBackups = [];
    this.selectedGDriveBackupId = '';

    this.toastService.success('Déconnecté de Google Drive.');
  }

  async getActiveAccessToken(): Promise<string> {
    const refreshToken = localStorage.getItem('madoc_gdrive_refresh_token');
    if (!refreshToken) {
      throw new Error('Non connecté à Google Drive.');
    }

    const refreshData = await this.gdriveService.refreshAccessToken(refreshToken, this.clientId, this.clientSecret);
    return refreshData.access_token;
  }

  async backupToGDrive() {
    this.isGDriveBackingUp = true;
    this.toastService.success('Préparation et envoi de la sauvegarde...');

    try {
      const accessToken = await this.getActiveAccessToken();
      const folderId = await this.gdriveService.getOrCreateBackupsFolder(accessToken);

      // 1. Export database bytes
      const dbBytes = await this.dbService.exportDatabase();

      // 2. Scan localStorage settings
      const settingsKeys = [
        'madoc_company_settings',
        'madoc_print_settings',
        'madoc_print_options',
        'madoc_document_metadata_settings',
        'madoc_gdrive_connected',
        'madoc_gdrive_email',
        'madoc_gdrive_refresh_token',
        'madoc_gdrive_client_id',
        'madoc_gdrive_client_secret'
      ];

      const settings: { [key: string]: string | null } = {};
      for (const key of settingsKeys) {
        settings[key] = localStorage.getItem(key);
      }

      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.startsWith('madoc_doc_metadata_values_') || key.startsWith('madoc_bill_attachment_'))) {
          settings[key] = localStorage.getItem(key);
        }
      }

      const backupBundle = {
        version: '1.0',
        backup_date: new Date().toISOString(),
        db_bytes: dbBytes,
        settings: settings
      };

      const fileName = `madoc_backup_${new Date().toISOString().split('T')[0]}_${Date.now()}.madoc`;

      // 3. Upload file
      await this.gdriveService.uploadBackup(accessToken, folderId, fileName, backupBundle);

      this.toastService.success('Sauvegarde synchronisée sur votre Google Drive !');
      await this.listGDriveBackups();

    } catch (e: any) {
      console.error(e);
      this.toastService.error('Échec de la sauvegarde Google Drive : ' + (e.message || e));
    } finally {
      this.isGDriveBackingUp = false;
    }
  }

  async listGDriveBackups() {
    this.isGDriveLoadingBackups = true;
    try {
      const accessToken = await this.getActiveAccessToken();
      const folderId = await this.gdriveService.getOrCreateBackupsFolder(accessToken);
      this.gdriveBackups = await this.gdriveService.listBackups(accessToken, folderId);
    } catch (e: any) {
      console.error('Failed to list backups:', e);
    } finally {
      this.isGDriveLoadingBackups = false;
    }
  }

  async restoreFromGDrive() {
    if (!this.selectedGDriveBackupId) {
      this.toastService.error('Veuillez sélectionner un fichier de sauvegarde à restaurer.');
      return;
    }

    if (!confirm('Attention : Cette opération écrasera toutes vos données actuelles (base de données locale et paramètres). Voulez-vous continuer ?')) {
      return;
    }

    try {
      this.toastService.success('Téléchargement de la sauvegarde depuis Google Drive...');
      const accessToken = await this.getActiveAccessToken();
      const backupBundle = await this.gdriveService.downloadBackup(accessToken, this.selectedGDriveBackupId);

      if (backupBundle.version !== '1.0' || !backupBundle.db_bytes || !backupBundle.settings) {
        throw new Error('Format de sauvegarde Google Drive invalide.');
      }

      this.toastService.success('Restauration des données locales et configurations...');

      // 1. Restore settings
      const settings = backupBundle.settings;
      for (const key of Object.keys(settings)) {
        if (settings[key] !== null) {
          localStorage.setItem(key, settings[key]);
        } else {
          localStorage.removeItem(key);
        }
      }

      // 2. Restore database in Rust
      await this.dbService.importDatabase(backupBundle.db_bytes);

      this.toastService.success('Données Google Drive restaurées avec succès ! Rechargement...');
      setTimeout(() => {
        window.location.reload();
      }, 1500);

    } catch (e: any) {
      console.error(e);
      this.toastService.error('Échec de la restauration Cloud : ' + (e.message || e));
    }
  }

  // ==========================================
  // AUTOMATED BACKUP MANAGEMENT
  // ==========================================

  async loadLocalAutoBackups() {
    try {
      this.localAutoBackups = await this.dbService.listAutoBackups(this.backupPath || undefined);
    } catch (e) {
      console.error('Failed to load local auto backups:', e);
    }
  }

  async chooseDownloadPath() {
    try {
      const { open } = await import('@tauri-apps/plugin-dialog');
      const selected = await open({
        directory: true,
        multiple: false,
        title: 'Sélectionner le dossier de téléchargement'
      });
      if (selected) {
        this.downloadPath = typeof selected === 'string' ? selected : (selected as any).path ?? '';
      }
    } catch (e: any) {
      this.toastService.error('Erreur lors de la sélection du dossier : ' + (e.message || e));
    }
  }

  resetDownloadPath() {
    this.downloadPath = '';
  }

  async chooseBackupPath() {
    try {
      const { open } = await import('@tauri-apps/plugin-dialog');
      const selected = await open({
        directory: true,
        multiple: false,
        title: 'Sélectionner le dossier de sauvegarde'
      });
      if (selected) {
        this.backupPath = typeof selected === 'string' ? selected : (selected as any).path ?? '';
        await this.loadLocalAutoBackups();
      }
    } catch (e: any) {
      this.toastService.error('Erreur lors de la sélection du dossier : ' + (e.message || e));
    }
  }

  async resetBackupPath() {
    this.backupPath = '';
    await this.loadLocalAutoBackups();
  }

  async deleteLocalAutoBackup(filePath: string) {
    if (!confirm('Voulez-vous vraiment supprimer définitivement cette sauvegarde automatique ?')) {
      return;
    }

    try {
      await this.dbService.deleteBackupFile(filePath);
      this.toastService.success('Sauvegarde automatique supprimée.');
      await this.loadLocalAutoBackups();
    } catch (e: any) {
      console.error(e);
      this.toastService.error('Erreur lors de la suppression : ' + (e.message || e));
    }
  }

  async restoreLocalAutoBackup(filePath: string) {
    if (!confirm('Attention : Cette opération écrasera toutes vos données actuelles (base de données locale et paramètres). Voulez-vous continuer ?')) {
      return;
    }

    try {
      this.toastService.success('Restauration depuis la sauvegarde automatique locale...');

      const bytesArray = await this.dbService.readBackupFile(filePath);
      const decoder = new TextDecoder();
      const bundleString = decoder.decode(new Uint8Array(bytesArray));
      const backupBundle = JSON.parse(bundleString);

      if (backupBundle.version !== '1.0' || !backupBundle.db_bytes || !backupBundle.settings) {
        throw new Error('Format de sauvegarde automatique invalide.');
      }

      // 1. Restore localStorage keys
      const settings = backupBundle.settings;
      for (const key of Object.keys(settings)) {
        if (settings[key] !== null) {
          localStorage.setItem(key, settings[key]);
        } else {
          localStorage.removeItem(key);
        }
      }

      // 2. Restore database in Rust
      await this.dbService.importDatabase(backupBundle.db_bytes);

      this.toastService.success('Données restaurées avec succès ! Rechargement de l\'application...');
      setTimeout(() => {
        window.location.reload();
      }, 1500);

    } catch (e: any) {
      console.error(e);
      this.toastService.error('Échec de la restauration : ' + (e.message || e));
    }
  }
}
