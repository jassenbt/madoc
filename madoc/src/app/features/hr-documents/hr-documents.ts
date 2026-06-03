import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { ToastService } from '../../core/services/toast.service';
import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';
import { invoke } from '@tauri-apps/api/core';

// Register pdfMake fonts exactly as done in invoicing-list.ts
let vfsObj = null;
if (pdfFonts) {
  if ((pdfFonts as any).pdfMake && (pdfFonts as any).pdfMake.vfs) {
    vfsObj = (pdfFonts as any).pdfMake.vfs;
  } else if ((pdfFonts as any).default && (pdfFonts as any).default.pdfMake && (pdfFonts as any).default.pdfMake.vfs) {
    vfsObj = (pdfFonts as any).default.pdfMake.vfs;
  } else if ((pdfFonts as any).default && (pdfFonts as any).default.vfs) {
    vfsObj = (pdfFonts as any).default.vfs;
  } else if ((pdfFonts as any).vfs) {
    vfsObj = (pdfFonts as any).vfs;
  } else {
    vfsObj = (pdfFonts as any);
  }
}

if (pdfMake) {
  (pdfMake as any).vfs = vfsObj;
  if ((pdfMake as any).default) {
    (pdfMake as any).default.vfs = vfsObj;
  }

  const fontsObj = {
    Roboto: {
      normal: 'Roboto-Regular.ttf',
      bold: 'Roboto-Medium.ttf',
      italic: 'Roboto-Italic.ttf',
      bolditalic: 'Roboto-MediumItalic.ttf',
      bolditalics: 'Roboto-MediumItalic.ttf'
    }
  };
  (pdfMake as any).fonts = fontsObj;
  if ((pdfMake as any).default) {
    (pdfMake as any).default.fonts = fontsObj;
  }
}

export interface DocumentMeta {
  id: string;
  title: string;
  description: string;
  category: 'embauche' | 'gestion' | 'conges' | 'depart';
}

@Component({
  selector: 'app-hr-documents',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './hr-documents.html',
  styleUrl: './hr-documents.css'
})
export class HrDocuments implements OnInit {
  // Category tabs definition
  categories = [
    { id: 'embauche', label: "L'Embauche" },
    { id: 'gestion', label: 'Gestion Quotidienne' },
    { id: 'conges', label: 'Les Congés' },
    { id: 'depart', label: 'Le Départ' }
  ];

  // List of all 13 supported Moroccan HR documents
  documents: DocumentMeta[] = [
    // 1. Embauche
    {
      id: 'contrat_cdi',
      title: 'Contrat de Travail CDI',
      description: 'Contrat de travail à durée indéterminée standard marocain avec clauses juridiques protectrices.',
      category: 'embauche'
    },
    {
      id: 'contrat_cdd',
      title: 'Contrat de Travail CDD',
      description: 'Contrat à durée déterminée avec motif spécifique légal et date de fin obligatoire.',
      category: 'embauche'
    },
    {
      id: 'contrat_anapec',
      title: 'Contrat de Travail ANAPEC',
      description: 'Modèle de contrat d\'insertion ANAPEC avec clauses spécifiques exonérées de charges.',
      category: 'embauche'
    },
    {
      id: 'fiche_renseignements',
      title: 'Fiche Salarié Renseignements',
      description: 'Fiche d\'onboarding collectant les coordonnées, RIB, CNSS, contact d\'urgence et groupe sanguin.',
      category: 'embauche'
    },
    {
      id: 'engagement_nda',
      title: 'Engagement de Confidentialité (NDA)',
      description: 'Accord de non-divulgation officiel signé par la recrue pour protéger les données de l\'entreprise.',
      category: 'embauche'
    },

    // 2. Gestion Quotidienne
    {
      id: 'recu_avance',
      title: 'Reçu d\'Avance sur Salaire',
      description: 'Reçu légal prouvant l\'octroi d\'une avance en espèces ou virement, autorisant la retenue future.',
      category: 'gestion'
    },
    {
      id: 'note_frais',
      title: 'Note de Frais Professionnels',
      description: 'Tableau récapitulatif des frais professionnels (carburant, repas, etc.) engagés pour remboursement.',
      category: 'gestion'
    },
    {
      id: 'feuille_presence',
      title: 'Feuille de Présence Mensuelle',
      description: 'Grille de pointage mensuelle avec cases AM/PM pour le suivi de présence d\'un collaborateur.',
      category: 'gestion'
    },

    // 3. Congés
    {
      id: 'titre_conge',
      title: 'Titre de Congé Officiel',
      description: 'Autorisation écrite spécifiant les dates de départ/retour, le type de congé et le solde restant.',
      category: 'conges'
    },
    {
      id: 'reprise_travail',
      title: 'Certificat de Reprise de Travail',
      description: 'Document officiel constatant la reprise physique du travail par le salarié après un congé ou arrêt.',
      category: 'conges'
    },
    {
      id: 'mise_demeure',
      title: 'Mise en Demeure Abandon',
      description: 'Courrier formel sommant un collaborateur absent injustifié de reprendre son poste sous 48h.',
      category: 'conges'
    },

    // 4. Départ
    {
      id: 'solde_tout_compte',
      title: 'Reçu Solde de Tout Compte (STC)',
      description: 'Décharge libératoire récapitulant les montants versés au départ (salaire dû, congés payés, etc.).',
      category: 'depart'
    },
    {
      id: 'certificat_travail',
      title: 'Certificat de Travail Légal',
      description: 'Attestation officielle remise au départ confirmant la période d\'emploi et le poste occupé.',
      category: 'depart'
    },

    // 5. Gestion - Documents supplémentaires
    {
      id: 'avertissement',
      title: 'Lettre d\'Avertissement',
      description: 'Courrier disciplinaire officiel adressant un avertissement écrit pour faute ou manquement professionnel.',
      category: 'gestion'
    },
    {
      id: 'attestation_salaire',
      title: 'Attestation de Salaire',
      description: 'Attestation officielle certifiant le salaire mensuel brut et net du salarié pour toute démarche administrative.',
      category: 'gestion'
    },
    {
      id: 'avenant_contrat',
      title: 'Avenant au Contrat de Travail',
      description: 'Modification contractuelle officielle du poste, de la rémunération ou des conditions de travail existantes.',
      category: 'gestion'
    },

    // 6. Départ - Documents supplémentaires
    {
      id: 'lettre_recommandation',
      title: 'Lettre de Recommandation',
      description: 'Lettre professionnelle valorisant les qualités et compétences d\'un ancien collaborateur auprès de futurs employeurs.',
      category: 'depart'
    }
  ];

  activeCategory: string = 'embauche';
  activeModalDocType: string | null = null;
  activeDocTitle: string = '';
  activeDocCategory: string = 'embauche';

  // Holds company settings retrieved from localStorage
  companySettings: any = null;

  // Generic forms data structure
  formData: any = {
    employeeName: '',
    employeeCin: '',
    employeeAddress: '',
    jobTitle: '',
    startDate: '',
    endDate: '',
    cddReason: '',
    anapecRegNo: '',
    monthlySalary: null,
    trialPeriod: '',
    workHours: '',
    birthDate: '',
    phone: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    bloodType: '',
    bankRib: '',
    cnssNo: '',
    ndaDate: '',
    scopeOfConfidentiality: '',
    advanceAmount: null,
    advanceDate: '',
    deductionMonth: '',
    paymentMethod: 'Espèces',
    paymentReference: '',
    periodStart: '',
    periodEnd: '',
    month: '6',
    year: 2026,
    validatorName: '',
    leaveType: 'Congé Annuel Payé',
    daysCount: null,
    remainingDays: null,
    absenceReason: '',
    returnDate: '',
    lastDayPresent: '',
    letterDate: '',
    departureDate: '',
    salaryDue: null,
    leavePay: null,
    severancePay: null,
    totalAmount: null,
    // New document form fields
    warningReason: '',
    warningDate: '',
    warningType: 'Premier Avertissement',
    attestationDate: '',
    netSalary: null,
    avenantDescription: '',
    newSalary: null,
    effectiveDate: '',
    qualities: '',
    recommendationDate: ''
  };

  // Dynamic rows for Note de Frais
  expenseLines: any[] = [
    { date: '', description: '', amount: null }
  ];
  expenseTotalAmount: number = 0;
  isGenerating: boolean = false;
  touched: { [field: string]: boolean } = {};

  constructor(private toastService: ToastService) { }

  ngOnInit() {
    this.loadCompanySettings();
  }

  // Load company data from settings
  loadCompanySettings() {
    const saved = localStorage.getItem('madoc_company_settings');
    if (saved) {
      try {
        this.companySettings = JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse company settings', e);
      }
    }
    // Seed default if settings not configured yet
    if (!this.companySettings) {
      this.companySettings = {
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
    }
  }

  setActiveCategory(catId: string) {
    this.activeCategory = catId;
  }

  getFilteredDocuments(): DocumentMeta[] {
    return this.documents.filter(d => d.category === this.activeCategory);
  }

  getDocCountByCategory(catId: string): number {
    return this.documents.filter(d => d.category === catId).length;
  }

  getCategoryColor(catId: string): string {
    switch (catId) {
      case 'embauche': return 'var(--color-embauche)';
      case 'gestion': return 'var(--color-gestion)';
      case 'conges': return 'var(--color-conges)';
      case 'depart': return 'var(--color-depart)';
      default: return 'var(--primary-color)';
    }
  }

  getCategoryLightColor(catId: string): string {
    switch (catId) {
      case 'embauche': return 'rgba(59, 130, 246, 0.08)';
      case 'gestion': return 'rgba(16, 185, 129, 0.08)';
      case 'conges': return 'rgba(245, 158, 11, 0.08)';
      case 'depart': return 'rgba(139, 92, 246, 0.08)';
      default: return 'rgba(2, 52, 63, 0.08)';
    }
  }

  getCategoryShadowColor(catId: string): string {
    switch (catId) {
      case 'embauche': return 'rgba(59, 130, 246, 0.15)';
      case 'gestion': return 'rgba(16, 185, 129, 0.15)';
      case 'conges': return 'rgba(245, 158, 11, 0.15)';
      case 'depart': return 'rgba(139, 92, 246, 0.15)';
      default: return 'rgba(2, 52, 63, 0.15)';
    }
  }

  // Opens form modal for a document type
  openModal(docType: string) {
    const doc = this.documents.find(d => d.id === docType);
    if (!doc) return;

    this.activeModalDocType = docType;
    this.activeDocTitle = doc.title;
    this.activeDocCategory = doc.category;

    // Reset Form data
    this.resetForm();

    // Specific preset for Feuille de présence
    if (docType === 'feuille_presence') {
      const today = new Date();
      this.formData.month = String(today.getMonth() + 1);
      this.formData.year = today.getFullYear();
    }
  }

  closeModal() {
    this.activeModalDocType = null;
  }

  resetForm() {
    this.formData = {
      employeeName: '',
      employeeCin: '',
      employeeAddress: '',
      jobTitle: '',
      startDate: '',
      endDate: '',
      cddReason: '',
      anapecRegNo: '',
      monthlySalary: null,
      trialPeriod: '',
      workHours: '44 heures par semaine',
      birthDate: '',
      phone: '',
      emergencyContactName: '',
      emergencyContactPhone: '',
      bloodType: '',
      bankRib: '',
      cnssNo: '',
      ndaDate: new Date().toISOString().split('T')[0],
      scopeOfConfidentiality: 'Tous les codes sources de programmation, les informations financières confidentielles, les secrets de fabrication d\'ingénierie et les données stratégiques de l\'entreprise.',
      advanceAmount: null,
      advanceDate: new Date().toISOString().split('T')[0],
      deductionMonth: '',
      paymentMethod: 'Espèces',
      paymentReference: '',
      periodStart: '',
      periodEnd: '',
      month: '6',
      year: 2026,
      validatorName: '',
      leaveType: 'Congé Annuel Payé',
      daysCount: null,
      remainingDays: null,
      absenceReason: '',
      returnDate: '',
      lastDayPresent: '',
      letterDate: new Date().toISOString().split('T')[0],
      departureDate: '',
      salaryDue: null,
      leavePay: null,
      severancePay: null,
      totalAmount: null,
      // New document form fields
      warningReason: '',
      warningDate: new Date().toISOString().split('T')[0],
      warningType: 'Premier Avertissement',
      attestationDate: new Date().toISOString().split('T')[0],
      netSalary: null,
      avenantDescription: '',
      newSalary: null,
      effectiveDate: '',
      qualities: '',
      recommendationDate: new Date().toISOString().split('T')[0]
    };

    this.expenseLines = [{ date: '', description: '', amount: null }];
    this.expenseTotalAmount = 0;
    this.touched = {};
    this.isGenerating = false;
  }

  isContractType(type: string | null): boolean {
    if (!type) return false;
    return ['contrat_cdi', 'contrat_cdd', 'contrat_anapec'].includes(type);
  }

  // Note de frais dynamic items
  addExpenseLine() {
    this.expenseLines.push({ date: '', description: '', amount: null });
  }

  removeExpenseLine(index: number) {
    if (this.expenseLines.length > 1) {
      this.expenseLines.splice(index, 1);
      this.calculateExpenseTotal();
    } else {
      this.toastService.warning('Il faut au moins conserver une ligne de dépense.');
    }
  }

  calculateExpenseTotal() {
    this.expenseTotalAmount = this.expenseLines.reduce((acc, curr) => {
      return acc + (Number(curr.amount) || 0);
    }, 0);
  }

  // Solde de tout compte amount summing
  calculateStcTotal() {
    const salary = Number(this.formData.salaryDue) || 0;
    const leave = Number(this.formData.leavePay) || 0;
    const severance = Number(this.formData.severancePay) || 0;
    this.formData.totalAmount = salary + leave + severance;
  }

  // Validates if required fields are filled for active document type
  validateForm(): boolean {
    const f = this.formData;
    switch (this.activeModalDocType) {
      case 'contrat_cdi':
        return !!(f.employeeName && f.employeeCin && f.employeeAddress && f.jobTitle && f.startDate && f.monthlySalary && f.trialPeriod && f.workHours);

      case 'contrat_cdd':
        return !!(f.employeeName && f.employeeCin && f.employeeAddress && f.jobTitle && f.startDate && f.endDate && f.cddReason && f.monthlySalary && f.trialPeriod && f.workHours);

      case 'contrat_anapec':
        return !!(f.employeeName && f.employeeCin && f.employeeAddress && f.jobTitle && f.startDate && f.endDate && f.anapecRegNo && f.monthlySalary && f.trialPeriod && f.workHours);

      case 'fiche_renseignements':
        return !!(f.employeeName && f.employeeCin && f.birthDate && f.phone && f.employeeAddress && f.cnssNo && f.bankRib && f.emergencyContactName && f.emergencyContactPhone);

      case 'engagement_nda':
        return !!(f.employeeName && f.employeeCin && f.jobTitle && f.ndaDate);

      case 'recu_avance':
        return !!(f.employeeName && f.employeeCin && f.advanceAmount && f.advanceDate && f.deductionMonth);

      case 'note_frais':
        if (!f.employeeName || !f.jobTitle || !f.periodStart || !f.periodEnd) return false;
        return this.expenseLines.every(l => l.date && l.description && l.amount > 0);

      case 'feuille_presence':
        return !!(f.employeeName && f.month && f.year);

      case 'titre_conge':
        return !!(f.employeeName && f.employeeCin && f.jobTitle && f.leaveType && f.startDate && f.endDate && f.daysCount);

      case 'reprise_travail':
        return !!(f.employeeName && f.employeeCin && f.absenceReason && f.returnDate && f.jobTitle);

      case 'mise_demeure':
        return !!(f.employeeName && f.employeeCin && f.employeeAddress && f.lastDayPresent && f.letterDate);

      case 'solde_tout_compte':
        return !!(f.employeeName && f.employeeCin && f.departureDate && f.jobTitle && f.totalAmount);

      case 'certificat_travail':
        return !!(f.employeeName && f.employeeCin && f.startDate && f.endDate && f.jobTitle);

      // New document types
      case 'avertissement':
        return !!(f.employeeName && f.employeeCin && f.jobTitle && f.warningReason && f.warningDate);

      case 'attestation_salaire':
        return !!(f.employeeName && f.employeeCin && f.jobTitle && f.monthlySalary && f.attestationDate);

      case 'avenant_contrat':
        return !!(f.employeeName && f.employeeCin && f.jobTitle && f.effectiveDate && f.avenantDescription);

      case 'lettre_recommandation':
        return !!(f.employeeName && f.employeeCin && f.jobTitle && f.recommendationDate);

      default:
        return false;
    }
  }

  // ==========================================
  // FORM UX HELPERS
  // ==========================================

  onFieldBlur(field: string) {
    this.touched[field] = true;
  }

  isFieldInvalid(field: string): boolean {
    if (!this.touched[field]) return false;
    const val = this.formData[field];
    return val === null || val === undefined || val === '';
  }

  getCategoryAccentColor(category: string): string {
    switch (category) {
      case 'embauche': return '#3b82f6';
      case 'gestion': return '#10b981';
      case 'conges': return '#f59e0b';
      case 'depart': return '#8b5cf6';
      default: return '#02343F';
    }
  }

  generateAndOpen() {
    this.executePdfGeneration('open');
  }

  generateAndDownload() {
    this.executePdfGeneration('download');
  }

  private async executePdfGeneration(mode: 'open' | 'download') {
    if (!this.validateForm()) {
      this.toastService.error('Veuillez remplir tous les champs obligatoires.');
      return;
    }
    this.isGenerating = true;
    try {
      const docDefinition = this.buildDocDefinition();
      const safeName = (this.formData.employeeName || 'document').replace(/\s+/g, '_');
      const filename = `${this.activeModalDocType}_${safeName}_${Date.now()}.pdf`;
      const pdfDocGenerator = pdfMake.createPdf(docDefinition);
      const buffer: ArrayBuffer = await (pdfDocGenerator as any).getBuffer();
      const bytesArray = Array.from(new Uint8Array(buffer));
      const customPath = localStorage.getItem('madoc_download_path') || undefined;

      if (mode === 'open') {
        await invoke('open_pdf_file', { bytes: bytesArray, filename });
        this.toastService.success('PDF ouvert dans la visionneuse système.');
      } else {
        const filePath = await invoke<string>('save_pdf_file', { bytes: bytesArray, filename, customPath });
        this.toastService.success('PDF enregistré dans vos Téléchargements.');
        try {
          const { openPath } = await import('@tauri-apps/plugin-opener');
          await openPath(filePath);
        } catch (_) { /* viewer open is best-effort */ }
      }
      this.closeModal();
    } catch (e: any) {
      console.error(e);
      this.toastService.error('Erreur de génération PDF : ' + (e.message || e));
    } finally {
      this.isGenerating = false;
    }
  }

  // ==========================================
  // PDF GENERATION WITH pdfmake
  // ==========================================

  // High quality helper formatting date
  formatFrenchDate(dateStr: string): string {
    if (!dateStr) return '';
    try {
      const parts = dateStr.split('-');
      if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
      }
      const date = new Date(dateStr);
      return date.toLocaleDateString('fr-FR');
    } catch {
      return dateStr;
    }
  }

  getMonthNameInFrench(monthStr: string): string {
    const idx = parseInt(monthStr, 10);
    const months = [
      'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
      'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
    ];
    return months[idx - 1] || 'Mois';
  }

  // Build standard PDF Header & Letterhead — with category accent bar
  buildLetterhead(): any {
    const c = this.companySettings;
    const accentColor = this.getCategoryAccentColor(this.activeDocCategory);
    return [
      // Colored top accent bar
      {
        canvas: [
          { type: 'rect', x: 0, y: 0, w: 515, h: 4, color: accentColor }
        ],
        margin: [0, 0, 0, 10]
      },
      {
        columns: [
          // Logo or brand text
          c.logoUrl
            ? { image: c.logoUrl, width: 72, margin: [0, 0, 0, 0] }
            : {
                stack: [
                  { text: c.logoText || 'MADOC', fontSize: 20, bold: true, color: accentColor },
                  { text: c.legalForm || '', fontSize: 7.5, color: '#94a3b8', margin: [0, 2, 0, 0] }
                ],
                width: 'auto'
              },
          // Company info block
          {
            stack: [
              { text: (c.name || 'Entreprise').toUpperCase(), bold: true, fontSize: 11, color: '#0f172a', alignment: 'right' },
              { text: c.address || '', fontSize: 8, color: '#64748b', alignment: 'right', margin: [0, 2, 0, 0] },
              { text: `Tél : ${c.phone || ''}   |   Email : ${c.email || ''}`, fontSize: 8, color: '#64748b', alignment: 'right', margin: [0, 2, 0, 0] },
              { text: `ICE : ${c.ice || '---'}   |   I.F : ${c.taxId || '---'}`, fontSize: 7.5, color: '#94a3b8', alignment: 'right', margin: [0, 2, 0, 0] }
            ]
          }
        ]
      },
      {
        canvas: [
          { type: 'line', x1: 0, y1: 8, x2: 515, y2: 8, lineWidth: 0.5, strokeColor: '#e2e8f0' }
        ],
        margin: [0, 4, 0, 18]
      }
    ];
  }

  // Build Moroccan Legal IDs Footer with page numbers
  buildFooter(currentPage: number = 1, pageCount: number = 1): any {
    const c = this.companySettings;
    return {
      stack: [
        {
          canvas: [
            { type: 'line', x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 0.5, strokeColor: '#e2e8f0' }
          ],
          margin: [0, 0, 0, 4]
        },
        {
          columns: [
            {
              text: `${c.name || ''} — ${c.legalForm || 'S.A.R.L'} au capital de ${c.capitalSocial || '10 000.00'} DHS\n` +
                `R.C : ${c.rc || '-'} | I.F : ${c.taxId || '-'} | I.C.E : ${c.ice || '-'}   |   RIB : ${c.rib || '-'}`,
              alignment: 'center',
              fontSize: 7.5,
              color: '#94a3b8',
              lineHeight: 1.35
            }
          ]
        },
        {
          text: `Page ${currentPage} / ${pageCount}`,
          alignment: 'right',
          fontSize: 7.5,
          color: '#cbd5e1',
          margin: [0, 2, 0, 0]
        }
      ],
      margin: [40, 8, 40, 0]
    };
  }

  generatePDF() {
    // Delegate to the new Tauri-native download method
    this.generateAndDownload();
  }

  // Router for definitions
  buildDocDefinition(): any {
    const header = this.buildLetterhead();
    const footer = (currentPage: number, pageCount: number) => this.buildFooter(currentPage, pageCount);

    let content: any[] = [];
    const f = this.formData;
    const c = this.companySettings;
    const todayStr = this.formatFrenchDate(new Date().toISOString().split('T')[0]);

    // Format local city
    const city = c.address ? c.address.split(',')[c.address.split(',').length - 2]?.trim() || 'Casablanca' : 'Casablanca';

    switch (this.activeModalDocType) {

      // ==========================================
      // CDI CONTRACT
      // ==========================================
      case 'contrat_cdi':
        content = [
          ...header,
          { text: 'CONTRAT DE TRAVAIL À DURÉE INDÉTERMINÉE', style: 'docTitle' },
          { text: `Fait à ${city}, le ${todayStr}`, style: 'metaDate' },

          { text: 'ENTRE LES SOUSSIGNÉS :', style: 'sectionTitle' },
          {
            text: [
              { text: `La société : `, bold: true }, `${c.name || ''}, ${c.legalForm || 'S.A.R.L'} au capital de ${c.capitalSocial || ''}, dont le siège social est situé à ${c.address || ''}, représentée par son gérant / représentant légal.\n`,
              { text: 'Ci-après désignée "l\'Employeur",', italic: true, bold: true }
            ],
            style: 'paragraph'
          },
          { text: 'ET :', style: 'sectionTitle' },
          {
            text: [
              { text: `M. / Mme : `, bold: true }, `${f.employeeName}, de nationalité marocaine, titulaire de la CIN n° `,
              { text: f.employeeCin, bold: true }, `, demeurant à l'adresse : ${f.employeeAddress}.\n`,
              { text: 'Ci-après désigné "le Salarié",', italic: true, bold: true }
            ],
            style: 'paragraph'
          },

          { text: 'IL A ÉTÉ CONVENU ET ARRÊTÉ CE QUI SUIT :', style: 'sectionTitle' },

          {
            text: [
              { text: 'Article 1 : Engagement et Fonctions\n', bold: true },
              `L'Employeur engage le Salarié à compter du `,
              { text: this.formatFrenchDate(f.startDate), bold: true },
              ` en qualité de `,
              { text: f.jobTitle, bold: true },
              `. Le Salarié s'engage à accomplir consciencieusement toutes les tâches inhérentes à sa fonction et à respecter le règlement intérieur de l'entreprise.`
            ],
            style: 'paragraph'
          },

          {
            text: [
              { text: 'Article 2 : Période d\'Essai\n', bold: true },
              `Le présent contrat de travail ne deviendra définitif qu'à l'issue d'une période d'essai de `,
              { text: f.trialPeriod, bold: true },
              `. Durant cette période, chacune des parties pourra rompre le contrat à tout moment, sans indemnité ni préavis, conformément aux dispositions du Code du Travail marocain.`
            ],
            style: 'paragraph'
          },

          {
            text: [
              { text: 'Article 3 : Rémunération\n', bold: true },
              `En contrepartie de ses services, le Salarié percevra une rémunération mensuelle globale brute de `,
              { text: `${f.monthlySalary} DHS`, bold: true },
              ` (Dirhams marocains). Les prélèvements sociaux et fiscaux obligatoires (CNSS, AMO, I.R.) seront retenus à la source conformément à la législation en vigueur.`
            ],
            style: 'paragraph'
          },

          {
            text: [
              { text: 'Article 4 : Durée du Travail\n', bold: true },
              `Le Salarié sera soumis à la durée hebdomadaire de travail applicable dans l'entreprise, soit `,
              { text: f.workHours, bold: true },
              `, selon les horaires définis par l'Employeur et dans les limites autorisées par le Code du Travail.`
            ],
            style: 'paragraph'
          },

          {
            text: [
              { text: 'Article 5 : Secret Professionnel et Confidentialité\n', bold: true },
              `Le Salarié s'engage à conserver le secret professionnel le plus absolu sur toutes les affaires concernant l'entreprise, ses clients et ses procédés, tant durant l'exécution du contrat qu'après sa rupture.`
            ],
            style: 'paragraph'
          },

          this.buildSignatureSection('Signature du Salarié\n(Précédée de la mention manuscrite\n"Lu et approuvé")', 'Signature de l\'Employeur\n(Cachet et Signature)')
        ];
        break;

      // ==========================================
      // CDD CONTRACT
      // ==========================================
      case 'contrat_cdd':
        content = [
          ...header,
          { text: 'CONTRAT DE TRAVAIL À DURÉE DÉTERMINÉE', style: 'docTitle' },
          { text: `Fait à ${city}, le ${todayStr}`, style: 'metaDate' },

          { text: 'ENTRE LES SOUSSIGNÉS :', style: 'sectionTitle' },
          {
            text: [
              { text: `La société : `, bold: true }, `${c.name || ''}, ${c.legalForm || 'S.A.R.L'} au capital de ${c.capitalSocial || ''}, dont le siège social est situé à ${c.address || ''}, représentée par son représentant légal.\n`,
              { text: 'Ci-après désignée "l\'Employeur",', italic: true, bold: true }
            ],
            style: 'paragraph'
          },
          { text: 'ET :', style: 'sectionTitle' },
          {
            text: [
              { text: `M. / Mme : `, bold: true }, `${f.employeeName}, titulaire de la CIN n° `,
              { text: f.employeeCin, bold: true }, `, demeurant à l'adresse : ${f.employeeAddress}.\n`,
              { text: 'Ci-après désigné "le Salarié",', italic: true, bold: true }
            ],
            style: 'paragraph'
          },

          { text: 'IL A ÉTÉ CONVENU ET ARRÊTÉ CE QUI SUIT :', style: 'sectionTitle' },

          {
            text: [
              { text: 'Article 1 : Motif et Durée de l\'Engagement\n', bold: true },
              `Le présent contrat de travail à durée déterminée est expressément conclu au titre de l'article 16 du Code du Travail pour le motif légitime suivant : `,
              { text: f.cddReason, bold: true },
              `. Le contrat débutera le `,
              { text: this.formatFrenchDate(f.startDate), bold: true },
              ` et prendra fin de plein droit, sans formalité particulière, le `,
              { text: this.formatFrenchDate(f.endDate), bold: true },
              `.`
            ],
            style: 'paragraph'
          },

          {
            text: [
              { text: 'Article 2 : Fonctions et Période d\'Essai\n', bold: true },
              `Le Salarié est engagé en tant que `,
              { text: f.jobTitle, bold: true },
              `. Le contrat comportera une période d'essai de `,
              { text: f.trialPeriod, bold: true },
              ` durant laquelle chaque partie pourra y mettre fin sans indemnité ni préavis.`
            ],
            style: 'paragraph'
          },

          {
            text: [
              { text: 'Article 3 : Rémunération et Horaires\n', bold: true },
              `La rémunération mensuelle globale brute du Salarié est fixée à `,
              { text: `${f.monthlySalary} DHS`, bold: true },
              ` soumise aux prélèvements sociaux et fiscaux en vigueur. La durée hebdomadaire de travail est de `,
              { text: f.workHours, bold: true },
              `.`
            ],
            style: 'paragraph'
          },

          {
            text: [
              { text: 'Article 4 : Fin de Contrat\n', bold: true },
              `Le contrat prend fin à l'échéance du terme. Une rupture anticipée ne peut intervenir que d'un commun accord ou en cas de faute grave, sous peine de dommages et intérêts conformément au Code du Travail marocain.`
            ],
            style: 'paragraph'
          },

          this.buildSignatureSection('Signature du Salarié\n(Précédée de la mention manuscrite\n"Lu et approuvé")', 'Signature de l\'Employeur\n(Cachet et Signature)')
        ];
        break;

      // ==========================================
      // ANAPEC CONTRACT
      // ==========================================
      case 'contrat_anapec':
        content = [
          ...header,
          { text: 'CONTRAT DE TRAVAIL D\'INSERTION (ANAPEC)', style: 'docTitle' },
          { text: `Fait à ${city}, le ${todayStr}`, style: 'metaDate' },

          { text: 'ENTRE LES SOUSSIGNÉS :', style: 'sectionTitle' },
          {
            text: [
              { text: `L'Employeur : `, bold: true }, `${c.name || ''}, représentée par son gérant légal, immatriculée auprès de l'ANAPEC sous le numéro d'établissement immatriculé.\n`
            ],
            style: 'paragraph'
          },
          { text: 'ET :', style: 'sectionTitle' },
          {
            text: [
              { text: `Le Stagiaire/Salarié : `, bold: true }, `${f.employeeName}, de nationalité marocaine, titulaire de la CIN n° `,
              { text: f.employeeCin, bold: true }, `, inscrit à l'ANAPEC sous l'identifiant n° `,
              { text: f.anapecRegNo, bold: true }, `.`
            ],
            style: 'paragraph'
          },

          { text: 'CADRE JURIDIQUE & CONVENANCES :', style: 'sectionTitle' },
          {
            text: `Le présent contrat s'inscrit dans le cadre du programme gouvernemental d'aide à l'insertion professionnelle (Contrat de formation-insertion ANAPEC), conformément aux dispositions légales régissant les exonérations de cotisations CNSS, AMO et de l'IR pour le jeune diplômé d'enseignement supérieur ou de formation professionnelle.`,
            style: 'paragraph',
            italic: true
          },

          {
            text: [
              { text: 'Article 1 : Objet et Durée\n', bold: true },
              `Le Stagiaire est affecté à des missions d'apprentissage professionnel en qualité de `,
              { text: f.jobTitle, bold: true },
              `. Le contrat est conclu pour une durée déterminée de `,
              { text: '24 mois', bold: true },
              `, débutant le `,
              { text: this.formatFrenchDate(f.startDate), bold: true },
              ` et expirant le `,
              { text: this.formatFrenchDate(f.endDate), bold: true },
              `.`
            ],
            style: 'paragraph'
          },

          {
            text: [
              { text: 'Article 2 : Indemnité d\'Insertion Mensuelle\n', bold: true },
              `L'Employeur s'engage à verser mensuellement au Stagiaire une indemnité d'insertion brute globale exonérée de charges de `,
              { text: `${f.monthlySalary} DHS`, bold: true },
              `. Aucun prélèvement de charges CNSS ou I.R. n'est opéré sur cette somme pendant la durée légale de l'exonération.`
            ],
            style: 'paragraph'
          },

          {
            text: [
              { text: 'Article 3 : Période d\'Essai et Assurances\n', bold: true },
              `La période d'essai est fixée à `,
              { text: f.trialPeriod, bold: true },
              `. L'Employeur s'engage à souscrire une assurance accident du travail couvrant le stagiaire pendant toute la durée de sa présence au sein de l'établissement.`
            ],
            style: 'paragraph'
          },

          this.buildSignatureSection('Signature du Salarié/Stagiaire\n(Précédée de la mention manuscrite\n"Lu et approuvé")', 'Signature de l\'Employeur\n(Cachet et Signature)')
        ];
        break;

      // ==========================================
      // FICHE RENSEIGNEMENTS SALARIE
      // ==========================================
      case 'fiche_renseignements':
        content = [
          ...header,
          { text: 'FICHE D\'ONBOARDING ET DE RENSEIGNEMENTS SALARIÉ', style: 'docTitle' },
          { text: `Date d'entrée en vigueur : ${todayStr}`, style: 'metaDate' },

          { text: '1. Renseignements Personnels', style: 'sectionTitle' },
          {
            table: {
              widths: ['35%', '65%'],
              body: [
                [{ text: 'Nom complet du salarié', bold: true }, f.employeeName],
                [{ text: 'Numéro de C.I.N', bold: true }, f.employeeCin],
                [{ text: 'Date de naissance', bold: true }, this.formatFrenchDate(f.birthDate)],
                [{ text: 'Numéro de téléphone', bold: true }, f.phone],
                [{ text: 'Adresse résidentielle', bold: true }, f.employeeAddress]
              ]
            },
            margin: [0, 0, 0, 20]
          },

          { text: '2. Données Administratives & Médicales', style: 'sectionTitle' },
          {
            table: {
              widths: ['35%', '65%'],
              body: [
                [{ text: 'Numéro d\'immatriculation CNSS', bold: true }, f.cnssNo],
                [{ text: 'Groupe Sanguin', bold: true }, f.bloodType || 'Non spécifié'],
                [{ text: 'Relevé d\'Identité Bancaire (RIB)', bold: true }, { text: f.bankRib, font: 'Roboto', bold: true, letterSpacing: 0.5 }]
              ]
            },
            margin: [0, 0, 0, 20]
          },

          { text: '3. Contact en Cas d\'Urgence', style: 'sectionTitle' },
          {
            table: {
              widths: ['35%', '65%'],
              body: [
                [{ text: 'Nom du contact d\'urgence', bold: true }, f.emergencyContactName],
                [{ text: 'Téléphone de secours', bold: true }, f.emergencyContactPhone]
              ]
            },
            margin: [0, 0, 0, 20]
          },

          {
            text: 'Je certifie sur l\'honneur l\'exactitude des renseignements fournis ci-dessus et m\'engage à informer le département RH de tout changement ultérieur.',
            style: 'paragraph',
            italic: true,
            margin: [0, 20, 0, 30]
          },

          {
            columns: [
              { text: 'Signature du Salarié :', bold: true, alignment: 'left' },
              { text: 'Date de dépôt :', bold: true, alignment: 'right' }
            ]
          }
        ];
        break;

      // ==========================================
      // NDA ENGAGEMENT
      // ==========================================
      case 'engagement_nda':
        content = [
          ...header,
          { text: 'ENGAGEMENT DE CONFIDENTIALITÉ ET DE NON-DIVULGATION', style: 'docTitle' },
          { text: `Fait le ${this.formatFrenchDate(f.ndaDate)}`, style: 'metaDate' },

          { text: 'JE SOUSSIGNÉ(E) :', style: 'sectionTitle' },
          {
            text: [
              { text: `M. / Mme : `, bold: true }, `${f.employeeName}, titulaire de la CIN n° `,
              { text: f.employeeCin, bold: true }, `, demeurant à l'adresse indiquée sur mon dossier personnel, agissant en qualité de `,
              { text: f.jobTitle, bold: true }, ` au sein de la société ${c.name || ''}.\n`
            ],
            style: 'paragraph'
          },

          { text: 'M\'ENGAGE PAR LA PRÉSENTE À :', style: 'sectionTitle' },

          {
            text: '1. Conserver la confidentialité la plus absolue sur l\'ensemble des secrets de fabrication, technologies, codes informatiques, informations financières, stratégies marketing, données de clientèle, fichiers prospects, et de manière générale, sur toutes les données internes dont je pourrais avoir connaissance ou d\'accès dans le cadre de mes fonctions.',
            style: 'bulletParagraph'
          },
          {
            text: `2. Le périmètre de confidentialité porte expressément sur : ${f.scopeOfConfidentiality || 'toutes les données internes de l\'entreprise'}.`,
            style: 'bulletParagraph'
          },
          {
            text: '3. Ne divulguer ces informations confidentielles à aucun tiers, direct ou indirect, sous quelque forme que ce soit (copie, support physique, e-mail, réseaux sociaux ou transfert informatique) sans l\'autorisation écrite, expresse et préalable de la direction de la société.',
            style: 'bulletParagraph'
          },
          {
            text: '4. Restituer immédiatement à l\'entreprise tout document, matériel ou fichier appartenant à celle-ci dès la fin de ma période d\'emploi ou à tout moment à la demande de l\'employeur.',
            style: 'bulletParagraph'
          },

          {
            text: 'Tout manquement à cet engagement constitue une faute professionnelle lourde susceptible d\'entraîner mon licenciement immédiat sans indemnité ni préavis, sous réserve de poursuites judiciaires pénales ou civiles pour dommages et intérêts.',
            style: 'paragraph',
            bold: true,
            margin: [0, 20, 0, 30]
          },

          this.buildSignatureSection('Signature du Salarié\n(Précédée de la mention manuscrite\n"Lu et approuvé")', 'Cachet de l\'Employeur')
        ];
        break;

      // ==========================================
      // RECU D'AVANCE SUR SALAIRE
      // ==========================================
      case 'recu_avance':
        content = [
          ...header,
          { text: 'REÇU D\'AVANCE SUR SALAIRE', style: 'docTitle' },
          { text: `Fait le ${this.formatFrenchDate(f.advanceDate)}`, style: 'metaDate' },

          {
            text: [
              { text: `Je soussigné(e) M. / Mme : `, bold: true }, `${f.employeeName}, titulaire de la CIN n° `,
              { text: f.employeeCin, bold: true }, `, employé(e) au sein de la société ${c.name || ''},\n\n`,
              { text: `Reconnais avoir reçu ce jour de mon employeur, la somme de : `, bold: true },
              { text: `${f.advanceAmount} DHS`, bold: true, fontSize: 13 },
              ` (Dirhams marocains) au titre d'une avance sur mon salaire.\n\n`,
              `Cette avance a été perçue par le moyen de paiement suivant : `,
              { text: f.paymentMethod, bold: true }, f.paymentReference ? ` (Réf: ${f.paymentReference})` : '', `.\n\n`,
              `Par conséquent, j'autorise expressément la société ${c.name || ''} à opérer une retenue directe correspondante de `,
              { text: `${f.advanceAmount} DHS`, bold: true },
              ` sur ma fiche de paie du mois de `,
              { text: f.deductionMonth, bold: true },
              `, conformément aux dispositions de l'article 387 du Code du Travail marocain fixant les limites de saisie-arrêt sur les salaires.`
            ],
            style: 'paragraph',
            lineHeight: 1.6
          },

          this.buildSignatureSection('Signature du Salarié\n(Précédée de la mention manuscrite\n"Bon pour accord de retenue")', 'Pour l\'Employeur\n(Cachet et Signature)')
        ];
        break;

      // ==========================================
      // NOTE DE FRAIS
      // ==========================================
      case 'note_frais':
        const expenseRows = this.expenseLines.map(l => [
          this.formatFrenchDate(l.date),
          l.description,
          { text: `${l.amount} DHS`, alignment: 'right' }
        ]);

        content = [
          ...header,
          { text: 'NOTE DE FRAIS PROFESSIONNELS', style: 'docTitle' },
          { text: `Période : Du ${this.formatFrenchDate(f.periodStart)} Au ${this.formatFrenchDate(f.periodEnd)}`, style: 'metaDate' },

          {
            columns: [
              {
                text: [
                  { text: 'Salarié Déclarant : ', bold: true }, `${f.employeeName}\n`,
                  { text: 'Poste / Service : ', bold: true }, `${f.jobTitle}`
                ]
              },
              {
                text: [
                  { text: 'Date de Déclaration : ', bold: true }, `${todayStr}\n`,
                  { text: 'Devise : ', bold: true }, 'MAD (DHS)'
                ],
                alignment: 'right'
              }
            ],
            margin: [0, 0, 0, 20]
          },

          { text: 'Détail des Frais Engagés', style: 'sectionTitle' },
          {
            table: {
              headerRows: 1,
              widths: ['20%', '55%', '25%'],
              body: [
                [
                  { text: 'Date', bold: true, fillColor: '#f1f5f9' },
                  { text: 'Désignation / Justificatif', bold: true, fillColor: '#f1f5f9' },
                  { text: 'Montant TTC', bold: true, alignment: 'right', fillColor: '#f1f5f9' }
                ],
                ...expenseRows,
                [
                  { text: 'TOTAL À REMBOURSER', bold: true, colSpan: 2, fillColor: '#f1f5f9' },
                  {},
                  { text: `${this.expenseTotalAmount.toFixed(2)} DHS`, bold: true, alignment: 'right', fillColor: '#f1f5f9', fontSize: 11, color: '#02343F' }
                ]
              ]
            },
            margin: [0, 0, 0, 30]
          },

          {
            text: 'Je certifie que ces frais ont été réellement engagés dans l\'intérêt exclusif de l\'entreprise et que les justificatifs originaux correspondants sont annexés à la présente note de frais.',
            style: 'paragraph',
            italic: true
          },

          this.buildSignatureSection('Signature du Salarié', 'Approbation Direction\n(Cachet et Signature)')
        ];
        break;

      // ==========================================
      // FEUILLE DE PRESENCE
      // ==========================================
      case 'feuille_presence':
        const monthNum = parseInt(f.month, 10);
        const yearNum = parseInt(f.year, 10);
        const daysInMonth = new Date(yearNum, monthNum, 0).getDate();

        const presenceRows = [];
        const daysOfWeek = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

        for (let day = 1; day <= daysInMonth; day++) {
          const dateObj = new Date(yearNum, monthNum - 1, day);
          const dayName = daysOfWeek[dateObj.getDay()];
          const isWeekend = dateObj.getDay() === 0 || dateObj.getDay() === 6;
          const bg = isWeekend ? '#f8fafc' : undefined;

          presenceRows.push([
            { text: `${day < 10 ? '0' + day : day}/${f.month < 10 ? '0' + f.month : f.month}/${yearNum}`, fillColor: bg },
            { text: dayName, fillColor: bg, bold: !isWeekend },
            { text: isWeekend ? 'Repos' : '[  ] Présent  [  ] Absent', fillColor: bg, fontSize: 8 },
            { text: isWeekend ? 'Repos' : '[  ] Présent  [  ] Absent', fillColor: bg, fontSize: 8 },
            { text: '', fillColor: bg }
          ]);
        }

        content = [
          ...header,
          { text: `FEUILLE DE PRÉSENCE MENSUELLE - ${this.getMonthNameInFrench(f.month).toUpperCase()} ${yearNum}`, style: 'docTitle' },

          {
            columns: [
              {
                text: [
                  { text: 'Nom du Collaborateur : ', bold: true }, `${f.employeeName}\n`,
                  { text: 'Période : ', bold: true }, `${this.getMonthNameInFrench(f.month)} ${yearNum}`
                ]
              },
              {
                text: [
                  { text: 'Contrôleur / RH : ', bold: true }, `${f.validatorName || 'Direction'}\n`
                ],
                alignment: 'right'
              }
            ],
            margin: [0, 0, 0, 15]
          },

          {
            table: {
              headerRows: 1,
              widths: ['15%', '18%', '27%', '27%', '13%'],
              body: [
                [
                  { text: 'Date', bold: true, fillColor: '#02343F', color: 'white' },
                  { text: 'Jour', bold: true, fillColor: '#02343F', color: 'white' },
                  { text: 'Présence Matin', bold: true, fillColor: '#02343F', color: 'white' },
                  { text: 'Présence Après-midi', bold: true, fillColor: '#02343F', color: 'white' },
                  { text: 'Visa/Obs', bold: true, fillColor: '#02343F', color: 'white' }
                ],
                ...presenceRows
              ]
            }
          },

          {
            columns: [
              { text: 'Visa du Salarié :', bold: true, margin: [0, 20, 0, 0] },
              { text: 'Validation Direction / RH :', bold: true, alignment: 'right', margin: [0, 20, 0, 0] }
            ],
            pageBreak: 'before' // Place signatures on next page if it spills, but here we just push standard bottom spacing
          }
        ];
        break;

      // ==========================================
      // TITRE DE CONGE
      // ==========================================
      case 'titre_conge':
        content = [
          ...header,
          { text: 'TITRE DE CONGÉ / AUTORISATION D\'ABSENCE', style: 'docTitle' },
          { text: `Fait le ${todayStr}`, style: 'metaDate' },

          {
            text: [
              { text: 'La direction de la société ', bold: true }, `${c.name || ''} autorise par la présente :\n\n`,
              { text: 'M. / Mme : ', bold: true }, `${f.employeeName}\n`,
              { text: 'Numéro C.I.N : ', bold: true }, `${f.employeeCin}\n`,
              { text: 'Poste Occupé : ', bold: true }, `${f.jobTitle}\n\n`,
              `À s'absenter de son poste de travail dans le cadre d'un `,
              { text: f.leaveType, bold: true }, `, aux dates indiquées ci-dessous :\n\n`
            ],
            style: 'paragraph'
          },

          {
            table: {
              widths: ['40%', '60%'],
              body: [
                [{ text: 'Date de départ en congé', bold: true, fillColor: '#f8fafc' }, this.formatFrenchDate(f.startDate)],
                [{ text: 'Date de retour au travail', bold: true, fillColor: '#f8fafc' }, this.formatFrenchDate(f.endDate)],
                [{ text: 'Nombre de jours ouvrables', bold: true, fillColor: '#f8fafc' }, `${f.daysCount} jours`],
                [{ text: 'Solde restant de congés', bold: true, fillColor: '#f8fafc' }, f.remainingDays !== null ? `${f.remainingDays} jours` : 'Non renseigné']
              ]
            },
            margin: [0, 10, 0, 20]
          },

          {
            text: 'Le bénéficiaire s\'engage à reprendre son service de manière effective à la date de reprise mentionnée ci-dessus. Tout retard non justifié fera l\'objet de sanctions disciplinaires prévues par le Code du Travail.',
            style: 'paragraph',
            italic: true
          },

          this.buildSignatureSection('Signature du Salarié', 'Accord Direction / RH\n(Cachet et Signature)')
        ];
        break;

      // ==========================================
      // CERTIFICAT DE REPRISE DE TRAVAIL
      // ==========================================
      case 'reprise_travail':
        content = [
          ...header,
          { text: 'CERTIFICAT DE REPRISE DE TRAVAIL', style: 'docTitle' },
          { text: `Fait le ${todayStr}`, style: 'metaDate' },

          {
            text: [
              { text: 'Nous soussignés, société ', bold: true }, `${c.name || ''}, certifions par la présente que :\n\n`,
              { text: 'M. / Mme : ', bold: true }, `${f.employeeName}\n`,
              { text: 'Numéro C.I.N : ', bold: true }, `${f.employeeCin}\n`,
              { text: 'Poste Occupé : ', bold: true }, `${f.jobTitle}\n\n`,
              `A repris de manière effective et régulière ses fonctions au sein de l'établissement en date du `,
              { text: this.formatFrenchDate(f.returnDate), bold: true },
              `.\n\n`,
              `Cette reprise intervient à la suite d'une absence justifiée pour le motif de : `,
              { text: f.absenceReason, bold: true }, `.\n\n`,
              `En foi de quoi, ce certificat lui est délivré pour servir et valoir ce que de droit.`
            ],
            style: 'paragraph',
            lineHeight: 1.7
          },

          this.buildSignatureSection('Signature du Salarié', 'Département RH / Direction\n(Cachet et Signature)')
        ];
        break;

      // ==========================================
      // MISE EN DEMEURE
      // ==========================================
      case 'mise_demeure':
        content = [
          ...header,
          { text: 'COURRIER DE MISE EN DEMEURE POUR ABANDON DE POSTE', style: 'docTitle' },
          { text: `Fait à ${city}, le ${this.formatFrenchDate(f.letterDate)}`, style: 'metaDate' },

          {
            columns: [
              { text: '' }, // empty left side to align recipient right
              {
                text: [
                  { text: 'DESTINATAIRE :\n', bold: true, fontSize: 10, color: '#475569' },
                  { text: `M. / Mme : ${f.employeeName}\n`, bold: true, fontSize: 11 },
                  { text: `C.I.N : ${f.employeeCin}\n`, fontSize: 10 },
                  { text: `${f.employeeAddress}`, fontSize: 10 }
                ],
                alignment: 'left',
                width: '50%',
                margin: [0, 0, 0, 30]
              }
            ]
          },

          { text: 'Objet : Mise en demeure pour absence injustifiée et abandon de poste', bold: true, style: 'paragraph' },
          { text: 'Lettre recommandée avec accusé de réception / Remise en main propre', italic: true, style: 'paragraph', color: '#64748b' },

          {
            text: [
              `M. / Mme,\n\n`,
              `Nous constatons avec regret votre absence injustifiée à votre poste de travail en tant que `,
              { text: f.jobTitle || 'salarié(e)', bold: true },
              ` depuis le `,
              { text: this.formatFrenchDate(f.lastDayPresent), bold: true },
              `, sans que vous ne nous ayez fourni la moindre justification médicale ou légale dans les délais légaux de 48 heures.\n\n`,
              `Par la présente, nous vous mettons formellement en demeure de reprendre immédiatement votre travail ou de nous faire parvenir vos justifications valables dans un délai de `,
              { text: '48 heures', bold: true },
              ` à compter de la réception de cette lettre.\n\n`,
              `À défaut de reprise ou de justification valable dans ce délai, nous serons dans l'obligation de considérer votre comportement comme un `,
              { text: 'Abandon de Poste constitutif d\'une Faute Grave', bold: true, color: '#991b1b' },
              `, et nous engagerons à votre encontre la procédure de licenciement disciplinaire conformément aux dispositions de l'article 61 et suivants du Code du Travail marocain.\n\n`,
              `Veuillez agréer, M. / Mme, nos salutations distinguées.`
            ],
            style: 'paragraph',
            lineHeight: 1.5
          },

          { text: 'Pour la Société / Direction générale :', bold: true, alignment: 'right', margin: [0, 30, 0, 0] }
        ];
        break;

      // ==========================================
      // SOLDE DE TOUT COMPTE (STC)
      // ==========================================
      case 'solde_tout_compte':
        content = [
          ...header,
          { text: 'REÇU POUR SOLDE DE TOUT COMPTE', style: 'docTitle' },
          { text: `Fait le ${this.formatFrenchDate(f.departureDate)}`, style: 'metaDate' },

          {
            text: [
              { text: `Je soussigné(e) M. / Mme : `, bold: true }, `${f.employeeName}, titulaire de la CIN n° `,
              { text: f.employeeCin, bold: true }, `, demeurant à l'adresse indiquée sur mon contrat de travail, reconnais avoir reçu de mon employeur, la société ${c.name || ''}, la somme nette de :\n\n`,
              { text: `     ${f.totalAmount.toFixed(2)} DHS     `, bold: true, fontSize: 15, background: '#f1f5f9', color: '#02343F' },
              `  (Dirhams marocains)\n\n`,
              `Cette somme m'est versée en règlement définitif et pour solde de tout compte, à l'occasion de la cessation de mes fonctions de `,
              { text: f.jobTitle, bold: true },
              ` le `,
              { text: this.formatFrenchDate(f.departureDate), bold: true },
              `.\n\n`,
              `Ce montant global net se décompose comme suit :`
            ],
            style: 'paragraph',
            lineHeight: 1.5
          },

          {
            table: {
              widths: ['60%', '40%'],
              body: [
                [{ text: 'Salaire restant dû sur période active', fillColor: '#f8fafc' }, `${Number(f.salaryDue || 0).toFixed(2)} DHS`],
                [{ text: 'Indemnité compensatrice de congés payés non pris', fillColor: '#f8fafc' }, `${Number(f.leavePay || 0).toFixed(2)} DHS`],
                [{ text: 'Indemnité de préavis / licenciement / autre', fillColor: '#f8fafc' }, `${Number(f.severancePay || 0).toFixed(2)} DHS`],
                [{ text: 'MONTANT TOTAL NET REÇU', bold: true, fillColor: '#e2e8f0' }, { text: `${Number(f.totalAmount || 0).toFixed(2)} DHS`, bold: true }]
              ]
            },
            margin: [0, 5, 0, 20]
          },

          {
            text: [
              `Le présent reçu pour solde de tout compte est établi en double exemplaire conformément à l'article 73 du Code du Travail marocain. `,
              `Je reconnais qu'en signant ce document, et moyennant le versement effectif de la somme précitée par `,
              { text: f.paymentMethod, bold: true }, f.paymentReference ? ` (Réf: ${f.paymentReference})` : '',
              `, je libère l'employeur de toute obligation à mon égard concernant l'exécution et la rupture de mon contrat de travail, sous réserve de mon droit de dénonciation légal sous 60 jours.`
            ],
            style: 'paragraph',
            fontSize: 9,
            color: '#475569',
            italic: true
          },

          this.buildSignatureSection('Signature du Salarié Sortant\n(Précédée de la mention manuscrite\n"Lu et approuvé pour solde de tout compte")', 'Pour l\'Employeur\n(Cachet et Signature)')
        ];
        break;

      // ==========================================
      // CERTIFICAT DE TRAVAIL
      // ==========================================
      case 'certificat_travail':
        content = [
          ...header,
          { text: 'CERTIFICAT DE TRAVAIL', style: 'docTitle' },
          { text: `Délivré le ${todayStr}`, style: 'metaDate' },

          {
            text: [
              { text: 'Nous soussignés, la direction de la société ', bold: true }, `${c.name || ''}, certifions par la présente que :\n\n`,
              { text: 'M. / Mme : ', bold: true }, `${f.employeeName}\n`,
              { text: 'Titulaire de la C.I.N n° : ', bold: true }, `${f.employeeCin}\n\n`,
              `A fait partie du personnel de notre entreprise du `,
              { text: this.formatFrenchDate(f.startDate), bold: true },
              ` au `,
              { text: this.formatFrenchDate(f.endDate), bold: true },
              ` en qualité de :\n\n`,
              { text: `     ${f.jobTitle}     `, bold: true, fontSize: 13, background: '#f8fafc', color: '#02343F' },
              `\n\n`,
              `Durant toute cette période, M. / Mme ${f.employeeName} a exercé ses fonctions avec dévouement, professionnalisme et entière satisfaction.\n\n`,
              `Par conséquent, il/elle nous quitte ce jour libre de tout engagement ou dette à notre égard.\n\n`,
              `Ce certificat lui est délivré pour servir et valoir ce que de droit.`
            ],
            style: 'paragraph',
            lineHeight: 1.7
          },

          { text: 'Pour la Société / Direction générale :', bold: true, alignment: 'right', margin: [0, 40, 0, 0] }
        ];
        break;

      default:
        content = [...header, { text: 'Document RH' }];
    }

      // ==========================================
      // LETTRE D'AVERTISSEMENT
      // ==========================================
      if (this.activeModalDocType === 'avertissement' && content.length <= 1) {
        content = [
          ...header,
          { text: 'LETTRE D\'AVERTISSEMENT', style: 'docTitle' },
          { text: `Fait \u00e0 ${city}, le ${this.formatFrenchDate(f.warningDate || todayStr)}`, style: 'metaDate' },

          {
            columns: [
              { text: '' },
              {
                stack: [
                  { text: 'DESTINATAIRE :\n', bold: true, fontSize: 10, color: '#475569' },
                  { text: `M. / Mme\u00a0: ${f.employeeName}`, bold: true, fontSize: 11, margin: [0, 2, 0, 0] },
                  { text: `C.I.N\u00a0: ${f.employeeCin}   |   Poste\u00a0: ${f.jobTitle}`, fontSize: 9, color: '#64748b', margin: [0, 2, 0, 0] }
                ],
                width: '55%',
                margin: [0, 0, 0, 24]
              }
            ]
          },

          { text: `Objet\u00a0: ${f.warningType}`, bold: true, fontSize: 11, color: '#0f172a', margin: [0, 0, 0, 4] },
          { text: 'Lettre remise en main propre contre d\u00e9charge / Courrier recommand\u00e9', italic: true, fontSize: 9, color: '#94a3b8', margin: [0, 0, 0, 20] },

          {
            text: [
              `M. / Mme,\n\n`,
              `Nous avons constat\u00e9 de votre part un manquement \u00e0 vos obligations professionnelles au sein de la soci\u00e9t\u00e9 ${c.name || ''}, et ce \u00e0 la date du ${this.formatFrenchDate(f.warningDate)}.\n\n`,
              { text: 'Les faits reproch\u00e9s sont les suivants :\n', bold: true }
            ],
            style: 'paragraph'
          },

          {
            text: f.warningReason,
            fontSize: 10,
            color: '#0f172a',
            background: '#fef9c3',
            margin: [16, 0, 16, 16],
            lineHeight: 1.5,
            alignment: 'justify'
          },

          {
            text: [
              `Ces agissements constituent une violation de vos obligations contractuelles et du r\u00e8glement int\u00e9rieur de l\u2019entreprise, conform\u00e9ment aux dispositions du Code du Travail marocain.\n\n`,
              `Par la pr\u00e9sente, nous vous adressons formellement un `,
              { text: f.warningType, bold: true, color: '#991b1b' },
              `. Nous vous demandons de mettre fin imm\u00e9diatement \u00e0 ces comportements et de vous y conformer strictement.\n\n`,
              `Sachez que toute r\u00e9cidive sera susceptible d\u2019entra\u00eener des sanctions disciplinaires plus s\u00e9v\u00e8res, pouvant aller jusqu\u2019au licenciement pour faute grave sans indemnit\u00e9 ni pr\u00e9avis.\n\n`,
              `Nous esp\u00e9rons que ce rappel vous incitera \u00e0 corriger votre comportement pour le bien de notre collaboration.\n\n`,
              `Veuillez agr\u00e9er, M. / Mme, nos salutations distingu\u00e9es.`
            ],
            style: 'paragraph',
            lineHeight: 1.55
          },

          this.buildSignatureSection('Salari\u00e9(e) \u2014 Signature\n(Lu et pris connaissance)', 'Pour la Direction\n(Cachet et Signature)')
        ];
      }

      // ==========================================
      // ATTESTATION DE SALAIRE
      // ==========================================
      if (this.activeModalDocType === 'attestation_salaire' && content.length <= 1) {
        content = [
          ...header,
          { text: 'ATTESTATION DE SALAIRE', style: 'docTitle' },
          { text: `D\u00e9livr\u00e9e le ${this.formatFrenchDate(f.attestationDate || todayStr)}`, style: 'metaDate' },

          {
            text: [
              { text: 'Nous soussign\u00e9s, la direction de la soci\u00e9t\u00e9 ', bold: true }, `${c.name || ''}, certifions par la pr\u00e9sente que :\n\n`,
              { text: 'M. / Mme\u00a0: ', bold: true }, `${f.employeeName}\n`,
              { text: 'Num\u00e9ro C.I.N\u00a0: ', bold: true }, `${f.employeeCin}\n`,
              { text: 'Poste Occup\u00e9\u00a0: ', bold: true }, `${f.jobTitle}`,
              f.startDate ? ['\n', { text: 'En poste depuis le\u00a0: ', bold: true }, this.formatFrenchDate(f.startDate)] : '',
              `\n\nPerçoit une r\u00e9mun\u00e9ration mensuelle comme suit :`
            ],
            style: 'paragraph',
            lineHeight: 1.7
          },

          {
            table: {
              widths: ['65%', '35%'],
              body: [
                [
                  { text: 'Salaire Mensuel Brut', bold: true, fillColor: '#f1f5f9', margin: [6, 6, 6, 6] },
                  { text: `${f.monthlySalary || 0}\u00a0DHS`, bold: true, alignment: 'right', fillColor: '#f1f5f9', margin: [6, 6, 6, 6], color: '#02343F' }
                ],
                [
                  { text: 'Salaire Mensuel Net (estim\u00e9)', fillColor: '#ffffff', margin: [6, 6, 6, 6] },
                  { text: f.netSalary ? `${f.netSalary}\u00a0DHS` : 'Non renseign\u00e9', alignment: 'right', fillColor: '#ffffff', margin: [6, 6, 6, 6] }
                ]
              ]
            },
            layout: {
              hLineWidth: () => 1,
              vLineWidth: () => 1,
              hLineColor: () => '#e2e8f0',
              vLineColor: () => '#e2e8f0'
            },
            margin: [0, 8, 0, 24]
          },

          {
            text: `Cette attestation est \u00e9tablie \u00e0 la demande de l\u2019int\u00e9ress\u00e9(e) et lui est remise pour servir et valoir ce que de droit.`,
            style: 'paragraph',
            italic: true
          },

          { text: 'Pour la Soci\u00e9t\u00e9 / Direction g\u00e9n\u00e9rale\u00a0:', bold: true, alignment: 'right', margin: [0, 50, 0, 0] }
        ];
      }

      // ==========================================
      // AVENANT AU CONTRAT DE TRAVAIL
      // ==========================================
      if (this.activeModalDocType === 'avenant_contrat' && content.length <= 1) {
        content = [
          ...header,
          { text: 'AVENANT AU CONTRAT DE TRAVAIL', style: 'docTitle' },
          { text: `Fait \u00e0 ${city}, le ${this.formatFrenchDate(f.effectiveDate || todayStr)}`, style: 'metaDate' },

          { text: 'ENTRE LES SOUSSIGN\u00c9S\u00a0:', style: 'sectionTitle' },
          {
            text: [
              { text: 'La soci\u00e9t\u00e9\u00a0: ', bold: true }, `${c.name || ''}, ${c.legalForm || 'S.A.R.L'} au capital de ${c.capitalSocial || ''}, dont le si\u00e8ge social est situ\u00e9 \u00e0 ${c.address || ''}, repr\u00e9sent\u00e9e par son g\u00e9rant / repr\u00e9sentant l\u00e9gal.\n`,
              { text: 'Ci-apr\u00e8s d\u00e9sign\u00e9e \u00abl\u2019Employeur\u00bb,', italic: true, bold: true }
            ],
            style: 'paragraph'
          },
          { text: 'ET\u00a0:', style: 'sectionTitle' },
          {
            text: [
              { text: 'M. / Mme\u00a0: ', bold: true }, `${f.employeeName}, titulaire de la CIN n\u00b0 `,
              { text: f.employeeCin, bold: true }, `.\n`,
              { text: 'Ci-apr\u00e8s d\u00e9sign\u00e9(e) \u00able Salari\u00e9\u00bb,', italic: true, bold: true }
            ],
            style: 'paragraph'
          },

          { text: 'IL A \u00c9T\u00c9 CONVENU CE QUI SUIT\u00a0:', style: 'sectionTitle' },

          {
            text: [
              { text: `Article 1\u00a0: Objet de l\u2019Avenant\n`, bold: true },
              `Les parties conviennent de modifier les conditions du contrat de travail initial en qualit\u00e9 de `,
              { text: f.jobTitle, bold: true },
              `. Les modifications sont les suivantes\u00a0:\n\n`,
              f.avenantDescription
            ],
            style: 'paragraph'
          },

          f.newSalary ? {
            text: [
              { text: `Article 2\u00a0: Nouvelle R\u00e9mun\u00e9ration\n`, bold: true },
              `\u00c0 compter du `,
              { text: this.formatFrenchDate(f.effectiveDate), bold: true },
              `, la r\u00e9mun\u00e9ration mensuelle brute est port\u00e9e \u00e0 `,
              { text: `${f.newSalary}\u00a0DHS`, bold: true },
              ` (Dirhams marocains). Les pr\u00e9l\u00e8vements sociaux et fiscaux obligatoires demeurent applicables conform\u00e9ment \u00e0 la l\u00e9gislation en vigueur.`
            ],
            style: 'paragraph'
          } : { text: '' },

          {
            text: `Toutes les autres clauses et conditions du contrat de travail initial, non affect\u00e9es par le pr\u00e9sent avenant, demeurent inchang\u00e9es et continuent \u00e0 produire leurs effets.`,
            style: 'paragraph',
            italic: true,
            margin: [0, 0, 0, 20]
          },

          this.buildSignatureSection('Signature du Salari\u00e9\n(\u00abu et approuv\u00e9\u00bb)', 'Pour l\u2019Employeur\n(Cachet et Signature)')
        ];
      }

      // ==========================================
      // LETTRE DE RECOMMANDATION
      // ==========================================
      if (this.activeModalDocType === 'lettre_recommandation' && content.length <= 1) {
        content = [
          ...header,
          { text: 'LETTRE DE RECOMMANDATION', style: 'docTitle' },
          { text: `D\u00e9livr\u00e9e le ${this.formatFrenchDate(f.recommendationDate || todayStr)}`, style: 'metaDate' },

          {
            text: [
              `\u00c0 qui de droit,\n\n`,
              `Nous soussign\u00e9s, la direction de la soci\u00e9t\u00e9 `,
              { text: c.name || '', bold: true },
              `, avons le plaisir de recommander chaleureusement\u00a0:\n`
            ],
            style: 'paragraph',
            lineHeight: 1.6
          },

          {
            table: {
              widths: ['100%'],
              body: [
                [{
                  stack: [
                    { text: `${f.employeeName}`, bold: true, fontSize: 13, color: '#02343F', alignment: 'center' },
                    { text: `C.I.N\u00a0: ${f.employeeCin}   \u2014   Poste occup\u00e9\u00a0: ${f.jobTitle}`, fontSize: 9, color: '#64748b', alignment: 'center', margin: [0, 4, 0, 0] }
                  ],
                  margin: [10, 10, 10, 10],
                  fillColor: '#f8fafc'
                }]
              ]
            },
            layout: {
              hLineWidth: () => 1,
              vLineWidth: () => 1,
              hLineColor: () => '#e2e8f0',
              vLineColor: () => '#e2e8f0'
            },
            margin: [0, 4, 0, 20]
          },

          (f.startDate || f.endDate) ? {
            text: [
              `M. / Mme ${f.employeeName} a fait partie de notre \u00e9quipe`,
              f.startDate ? [` du `, { text: this.formatFrenchDate(f.startDate), bold: true }] : '',
              f.endDate ? [` au `, { text: this.formatFrenchDate(f.endDate), bold: true }] : '',
              `. Durant toute cette p\u00e9riode, il / elle a toujours fait preuve d\u2019un grand professionnalisme, d\u2019une rigueur exemplaire et d\u2019un sens aigu des responsabilit\u00e9s.`
            ],
            style: 'paragraph',
            lineHeight: 1.5
          } : { text: '' },

          f.qualities ? {
            text: [
              { text: 'Qualit\u00e9s et comp\u00e9tences notables\u00a0:\n', bold: true },
              f.qualities
            ],
            style: 'paragraph',
            lineHeight: 1.5
          } : { text: '' },

          {
            text: [
              `Nous le / la recommandons sans r\u00e9serve \u00e0 tout employeur ou partenaire qui pourrait b\u00e9n\u00e9ficier de ses qualit\u00e9s professionnelles et humaines exceptionnelles.\n\n`,
              `Cette lettre lui est remise pour servir et valoir ce que de droit.`
            ],
            style: 'paragraph',
            lineHeight: 1.5
          },

          { text: 'Pour la Soci\u00e9t\u00e9 / Direction g\u00e9n\u00e9rale\u00a0:', bold: true, alignment: 'right', margin: [0, 50, 0, 0] }
        ];
      }


    return {
      content,
      footer,
      pageMargins: [40, 40, 40, 60],
      styles: {
        docTitle: {
          fontSize: 15,
          bold: true,
          alignment: 'center',
          color: '#0f172a',
          margin: [0, 8, 0, 16]
        },
        metaDate: {
          fontSize: 9,
          alignment: 'right',
          color: '#64748b',
          margin: [0, 0, 0, 22]
        },
        sectionTitle: {
          fontSize: 10,
          bold: true,
          color: '#02343F',
          margin: [0, 14, 0, 6],
          textTransform: 'uppercase'
        },
        paragraph: {
          fontSize: 10,
          color: '#0f172a',
          margin: [0, 0, 0, 12],
          alignment: 'justify',
          lineHeight: 1.5
        },
        bulletParagraph: {
          fontSize: 10,
          color: '#0f172a',
          margin: [15, 0, 0, 8],
          alignment: 'justify',
          lineHeight: 1.45
        }
      },
      defaultStyle: {
        font: 'Roboto'
      }
    };
  }

  // Professional boxed dual-signature section
  buildSignatureSection(salariedText: string, employerText: string): any {
    return {
      table: {
        widths: ['48%', '4%', '48%'],
        body: [
          [
            {
              stack: [
                { text: salariedText, bold: true, fontSize: 9, alignment: 'center', color: '#475569' },
                { text: '\n\n\n\n', fontSize: 6 },
                { canvas: [{ type: 'line', x1: 20, y1: 0, x2: 170, y2: 0, lineWidth: 0.5, strokeColor: '#cbd5e1' }] },
                { text: 'Date et Signature', fontSize: 7.5, alignment: 'center', color: '#94a3b8', italic: true, margin: [0, 4, 0, 0] }
              ],
              fillColor: '#f8fafc',
              margin: [8, 12, 8, 12]
            },
            { text: '', border: [false, false, false, false] },
            {
              stack: [
                { text: employerText, bold: true, fontSize: 9, alignment: 'center', color: '#475569' },
                { text: '\n\n\n\n', fontSize: 6 },
                { canvas: [{ type: 'line', x1: 20, y1: 0, x2: 170, y2: 0, lineWidth: 0.5, strokeColor: '#cbd5e1' }] },
                { text: 'Date, Cachet et Signature', fontSize: 7.5, alignment: 'center', color: '#94a3b8', italic: true, margin: [0, 4, 0, 0] }
              ],
              fillColor: '#f8fafc',
              margin: [8, 12, 8, 12]
            }
          ]
        ]
      },
      layout: {
        hLineWidth: (i: number, node: any) => 1,
        vLineWidth: (i: number, node: any) => (i === 0 || i === node.table.widths.length) ? 1 : 0,
        hLineColor: () => '#e2e8f0',
        vLineColor: () => '#e2e8f0'
      },
      margin: [0, 40, 0, 10]
    };
  }
}
