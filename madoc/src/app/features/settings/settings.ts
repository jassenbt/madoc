import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { ToastService } from '../../core/services/toast.service';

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
  template: 'classic' | 'modern' | 'minimalist';
  accentColor: string;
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
    template: 'modern',
    accentColor: 'indigo'
  };

  accentColors = [
    { value: 'indigo', label: 'Indigo Royal', hex: '#6366f1' },
    { value: 'blue', label: 'Bleu Maroc', hex: '#3b82f6' },
    { value: 'emerald', label: 'Émeraude', hex: '#10b981' },
    { value: 'slate', label: 'Graphite', hex: '#64748b' }
  ];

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
  }

  constructor(private toastService: ToastService) {}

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
      this.toastService.success('Paramètres enregistrés avec succès !');
    } catch (e) {
      this.toastService.error('Erreur lors de la sauvegarde: ' + e);
    }
  }

  selectTemplate(tmpl: 'classic' | 'modern' | 'minimalist') {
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
}
