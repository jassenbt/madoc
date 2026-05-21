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
    name: 'MADOC Enterprise SARL',
    taxId: 'IF-987654',
    ice: 'ICE-112233445566',
    email: 'contact@madoc.ma',
    phone: '+212 522-123456',
    address: 'Boulevard Anfa, Résidence Fleurs, Casablanca, Maroc',
    logoText: 'ME'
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
        this.company = JSON.parse(savedCompany);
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
}
