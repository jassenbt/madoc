import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { ToastService } from '../../core/services/toast.service';
import { DbService } from '../../core/services/db.service';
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
  icon?: string;
  category: 'embauche' | 'gestion' | 'conges' | 'depart' | 'commercial' | 'juridique' | 'fiscal' | 'courrier';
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
    { id: 'embauche',     label: '👥 RH — Embauche',  group: 'rh' },
    { id: 'gestion',      label: '📋 RH — Gestion',   group: 'rh' },
    { id: 'conges',       label: '🏖️ RH — Congés',    group: 'rh' },
    { id: 'depart',       label: '🚪 RH — Départ',    group: 'rh' },
    { id: 'commercial',   label: '💼 Commercial',       group: 'commercial' },
    { id: 'juridique',    label: '⚖️ Juridique',        group: 'juridique' },
    { id: 'fiscal',       label: '🧾 Fiscal',           group: 'fiscal' },
    { id: 'courrier',     label: '✉️ Courriers',        group: 'courrier' },
    { id: 'personnalise', label: '✍️ Rédaction Libre', group: 'personnalise' },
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
    },

    // ── Commercial & Ventes
    { id: 'attestation_bonne_execution', title: 'Attestation de Bonne Exécution',    description: 'Certifie qu\'une prestation a été réalisée conformément au contrat. Utile pour vos appels d\'offres.', category: 'commercial', icon: '✅' },
    { id: 'accord_partenariat',          title: 'Accord de Partenariat Commercial', description: 'Cadre de collaboration entre deux entreprises définissant engagements réciproques et conditions.', category: 'commercial', icon: '🤝' },
    { id: 'lettre_resiliation',          title: 'Lettre de Résiliation de Contrat', description: 'Notifie officiellement la fin d\'un contrat commercial avec un prestataire ou client.', category: 'commercial', icon: '🔚' },
    { id: 'procuration_commerciale',     title: 'Procuration Commerciale',          description: 'Délègue des pouvoirs de représentation ou de signature à un mandataire pour actes commerciaux.', category: 'commercial', icon: '📜' },
    { id: 'lettre_offre_prix',           title: 'Lettre d\'Offre de Prix',           description: 'Présente une proposition tarifaire structurée à un prospect avec conditions de validité.', category: 'commercial', icon: '💰' },
    { id: 'nda_commercial',              title: 'NDA Commercial (Accord B2B)',       description: 'Protège les informations sensibles échangées lors de négociations commerciales entre entreprises.', category: 'commercial', icon: '🔒' },

    // ── Juridique & Administratif
    { id: 'pv_ag',                title: 'Procès-Verbal d\'Assemblée Générale', description: 'PV officiel d\'une décision prise lors d\'une assemblée générale (SARL/SA).', category: 'juridique', icon: '📑' },
    { id: 'rapport_gerance',      title: 'Rapport de Gérance Annuel',         description: 'Rapport présenté par le gérant aux associés récapitulant l\'activité et situation financière.', category: 'juridique', icon: '📊' },
    { id: 'decision_nomination',  title: 'Décision de Nomination de Gérant', description: 'Acte formel de désignation d\'un gérant ou mandataire social par les associés.', category: 'juridique', icon: '👔' },
    { id: 'reconnaissance_dette', title: 'Reconnaissance de Dette',           description: 'Engagement écrit signé par le débiteur de rembourser une somme précise à une date convenue.', category: 'juridique', icon: '🤲' },
    { id: 'attestation_hebergement', title: 'Attestation d\'Hébergement de Société', description: 'Permet à une société d\'être domiciliée à l\'adresse d\'un tiers lors de la création.', category: 'juridique', icon: '🏠' },

    // ── Fiscal & Comptable
    { id: 'inventaire_caisse',          title: 'Inventaire de Caisse',                  description: 'Feuille de comptage de la caisse physique en fin de journée. Essentiel pour le contrôle interne.', category: 'fiscal', icon: '🏧' },
    { id: 'rapprochement_bancaire',     title: 'État de Rapprochement Bancaire',         description: 'Tableau de réconciliation entre le relevé bancaire et la comptabilité de l\'entreprise.', category: 'fiscal', icon: '🏦' },
    { id: 'declaration_resultat',       title: 'Déclaration de Résultat Simplifié',     description: 'Récapitulatif fiscal annuel (CA, charges, résultat net) pour l\'administration.', category: 'fiscal', icon: '📈' },
    { id: 'attestation_retenue_source', title: 'Attestation de Retenue à la Source IR', description: 'Certifie le montant des retenues IR sur honoraires versés à un prestataire personne physique.', category: 'fiscal', icon: '🧮' },

    // ── Courriers & Lettres
    { id: 'relance_impaye',          title: 'Lettre de Relance Impayé',           description: '1ère ou 2ème relance amiable avant mise en demeure pour une facture non réglée à échéance.', category: 'courrier', icon: '🔔' },
    { id: 'mise_en_demeure_client',  title: 'Mise en Demeure Client',              description: 'Sommation formelle de paiement avant recours judiciaire. Constitue une preuve légale.', category: 'courrier', icon: '⚠️' },
    { id: 'accuse_reception',        title: 'Accusé de Réception',                 description: 'Confirme formellement la bonne réception d\'un document, colis, ou courrier recommandé.', category: 'courrier', icon: '📬' },
    { id: 'introduction_commerciale', title: 'Lettre d\'Introduction Commerciale', description: 'Présente votre entreprise et votre offre à un nouveau prospect ou partenaire potentiel.', category: 'courrier', icon: '🤝' },
    { id: 'reponse_reclamation',     title: 'Lettre de Réponse à Réclamation',    description: 'Répond formellement et professionnellement à la plainte ou réclamation d\'un client.', category: 'courrier', icon: '💬' }
  ];

  activeCategory: string = 'embauche';
  activeModalDocType: string | null = null;
  activeDocTitle: string = '';
  activeDocCategory: string = 'embauche';

  // ── Custom Document Builder state
  customMode: 'lettre' | 'memo' | 'rapport' | 'vide' = 'lettre';
  customTitle = '';
  customSubject = '';
  customRecipientName = '';
  customRecipientAddress = '';
  customRef = '';
  customBody = '';
  isCustomGenerating = false;

  readonly customModes = [
    { id: 'lettre',  label: 'Lettre Formelle', icon: '📄' },
    { id: 'memo',    label: 'Mémo Interne',    icon: '📋' },
    { id: 'rapport', label: 'Rapport',          icon: '📊' },
    { id: 'vide',    label: 'Document Vide',   icon: '📃' },
  ] as const;

  readonly templateVariables = [
    '{nom_société}', '{date_du_jour}', '{adresse_société}',
    '{nom_destinataire}', '{objet}', '{référence}', '{titre}'
  ];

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

  // Database context lists
  contacts: any[] = [];
  unpaidInvoices: any[] = [];
  dbExpenses: any[] = [];

  constructor(
    private toastService: ToastService,
    private dbService: DbService
  ) { }

  async ngOnInit() {
    this.loadCompanySettings();
    await this.loadContextData();
  }

  async loadContextData() {
    try {
      this.contacts = await this.dbService.getContacts();
      const allInvoices = await this.dbService.getDocuments('invoice');
      this.unpaidInvoices = allInvoices.filter(i => i.status === 'pending' || i.status === 'overdue');
      this.dbExpenses = await this.dbService.getExpenses();
    } catch (e) {
      console.error('Failed to load DB context data:', e);
    }
  }

  onContactSelect(event: Event) {
    const select = event.target as HTMLSelectElement;
    const contactId = Number(select.value);
    if (!contactId) return;
    const contact = this.contacts.find(c => c.id === contactId);
    if (contact) {
      this.formData.employeeName = contact.name;
      this.formData.employeeAddress = contact.address || '';
      this.formData.employeeCin = contact.ice || contact.tax_id || '';
      this.toastService.success(`Données du contact ${contact.name} chargées.`);
      select.value = '';
    }
  }

  onUnpaidInvoiceSelect(event: Event) {
    const select = event.target as HTMLSelectElement;
    const invoiceId = Number(select.value);
    if (!invoiceId) return;
    const invoice = this.unpaidInvoices.find(i => i.id === invoiceId);
    if (invoice) {
      this.formData.employeeName = invoice.contact_name || '';
      this.formData.paymentReference = invoice.doc_number || '';
      this.formData.advanceAmount = invoice.total_amount || null;
      this.formData.letterDate = invoice.due_date || invoice.issue_date || '';
      
      const contact = this.contacts.find(c => c.id === invoice.contact_id);
      if (contact) {
        this.formData.employeeAddress = contact.address || '';
        if (!this.formData.employeeCin) {
          this.formData.employeeCin = contact.ice || contact.tax_id || '';
        }
      }
      this.toastService.success(`Données de la facture ${invoice.doc_number} chargées.`);
      select.value = '';
    }
  }

  async loadAccountingReportData() {
    const year = this.formData.year || new Date().getFullYear();
    const fromDate = `${year}-01-01`;
    const toDate = `${year}-12-31`;
    try {
      const report = await this.dbService.getProfitLossReport(fromDate, toDate);
      if (report) {
        this.formData.salaryDue = report.total_revenue; // CA HT
        this.formData.leavePay = report.total_revenue;   // Total Produits
        this.formData.severancePay = report.total_expenses; // Total Charges
        this.formData.monthlySalary = report.net_profit;   // Résultat avant Impôt
        
        const isRate = report.net_profit > 300000 ? 0.20 : 0.10;
        const tax = report.net_profit > 0 ? Math.round(report.net_profit * isRate) : 0;
        this.formData.netSalary = tax; // IS / IR
        
        this.formData.totalAmount = report.net_profit - tax; // Résultat Net
        this.toastService.success(`Données comptables de l'exercice ${year} importées.`);
      }
    } catch (e) {
      console.error('Failed to load accounting P&L report:', e);
      this.toastService.error('Impossible de charger les données de cet exercice.');
    }
  }

  onImportExpenseSelect(event: Event) {
    const select = event.target as HTMLSelectElement;
    const expenseId = Number(select.value);
    if (!expenseId) return;
    const exp = this.dbExpenses.find(e => e.id === expenseId);
    if (exp) {
      const firstLine = this.expenseLines[0];
      if (this.expenseLines.length === 1 && !firstLine.date && !firstLine.description && !firstLine.amount) {
        this.expenseLines[0] = { date: exp.date, description: `${exp.category} - ${exp.description}`, amount: exp.amount };
      } else {
        this.expenseLines.push({ date: exp.date, description: `${exp.category} - ${exp.description}`, amount: exp.amount });
      }
      this.calculateExpenseTotal();
      this.toastService.success('Dépense importée dans la note de frais.');
      select.value = '';
    }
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
      case 'embauche':   return 'var(--color-embauche)';
      case 'gestion':    return 'var(--color-gestion)';
      case 'conges':     return 'var(--color-conges)';
      case 'depart':     return 'var(--color-depart)';
      case 'commercial': return 'var(--color-commercial)';
      case 'juridique':  return 'var(--color-juridique)';
      case 'fiscal':     return 'var(--color-fiscal)';
      case 'courrier':   return 'var(--color-courrier)';
      default: return 'var(--primary-color)';
    }
  }

  getCategoryLightColor(catId: string): string {
    switch (catId) {
      case 'embauche':   return 'rgba(59, 130, 246, 0.08)';
      case 'gestion':    return 'rgba(16, 185, 129, 0.08)';
      case 'conges':     return 'rgba(245, 158, 11, 0.08)';
      case 'depart':     return 'rgba(139, 92, 246, 0.08)';
      case 'commercial': return 'rgba(14, 165, 233, 0.08)';
      case 'juridique':  return 'rgba(99, 102, 241, 0.08)';
      case 'fiscal':     return 'rgba(249, 115, 22, 0.08)';
      case 'courrier':   return 'rgba(20, 184, 166, 0.08)';
      default: return 'rgba(2, 52, 63, 0.08)';
    }
  }

  getCategoryShadowColor(catId: string): string {
    switch (catId) {
      case 'embauche':   return 'rgba(59, 130, 246, 0.15)';
      case 'gestion':    return 'rgba(16, 185, 129, 0.15)';
      case 'conges':     return 'rgba(245, 158, 11, 0.15)';
      case 'depart':     return 'rgba(139, 92, 246, 0.15)';
      case 'commercial': return 'rgba(14, 165, 233, 0.15)';
      case 'juridique':  return 'rgba(99, 102, 241, 0.15)';
      case 'fiscal':     return 'rgba(249, 115, 22, 0.15)';
      case 'courrier':   return 'rgba(20, 184, 166, 0.15)';
      default: return 'rgba(2, 52, 63, 0.15)';
    }
  }

  // ── Custom Builder helpers
  setCustomMode(mode: 'lettre' | 'memo' | 'rapport' | 'vide') {
    this.customMode = mode;
    if (!this.customBody.trim()) this.applyModeTemplate();
  }

  applyModeTemplate() {
    const c = this.companySettings;
    const today = new Date().toLocaleDateString('fr-FR');
    switch (this.customMode) {
      case 'lettre':
        this.customBody = `Madame, Monsieur,\n\nNous avons l'honneur de vous adresser la présente lettre afin de\n[Exposer l'objet principal].\n\nNous demeurons à votre disposition et vous prions d'agréer, Madame, Monsieur, l'expression de nos salutations distinguées.\n\nLa Direction`;
        break;
      case 'memo':
        this.customBody = `DE : ${c?.name || 'La Direction'}\nÀ : [Destinataire interne]\nDATE : ${today}\nOBJET : [Objet du mémo]\n\n---\n\n[Corps du mémo — instructions ou informations internes.]`;
        break;
      case 'rapport':
        this.customBody = `RÉSUMÉ EXÉCUTIF\n\n[Points clés.]\n\n1. INTRODUCTION\n\n[Contexte.]\n\n2. ANALYSE\n\n[Données et observations.]\n\n3. CONCLUSIONS\n\n[Actions proposées.]`;
        break;
      default:
        this.customBody = '';
    }
  }

  insertVariable(v: string) {
    const ta = document.getElementById('custom-body-ta') as HTMLTextAreaElement;
    if (!ta) { this.customBody += v; return; }
    const s = ta.selectionStart ?? this.customBody.length;
    const e = ta.selectionEnd   ?? this.customBody.length;
    this.customBody = this.customBody.slice(0, s) + v + this.customBody.slice(e);
    setTimeout(() => { ta.selectionStart = ta.selectionEnd = s + v.length; ta.focus(); }, 0);
  }

  resetCustomBuilder() {
    this.customMode = 'lettre'; this.customTitle = ''; this.customSubject = ''; this.customRecipientName = '';
    this.customRecipientAddress = ''; this.customRef = ''; this.customBody = '';
  }

  resolveVariables(text: string): string {
    const c = this.companySettings;
    return text
      .replace(/\{nom_société\}/g,      c?.name || '')
      .replace(/\{date_du_jour\}/g,     new Date().toLocaleDateString('fr-FR'))
      .replace(/\{adresse_société\}/g,  c?.address || '')
      .replace(/\{nom_destinataire\}/g, this.customRecipientName || '')
      .replace(/\{objet\}/g,            this.customSubject || '')
      .replace(/\{référence\}/g,        this.customRef || '')
      .replace(/\{titre\}/g,            this.customTitle || '');
  }

  async generateCustomDocument(mode: 'open' | 'download') {
    if (!this.customBody.trim()) { this.toastService.error('Le corps du document est vide.'); return; }
    this.isCustomGenerating = true;
    try {
      this.activeDocCategory = 'personnalise';
      const docDef = this.buildCustomDocDefinition();
      const filename = `document_libre_${Date.now()}.pdf`;
      const pdfGen = pdfMake.createPdf(docDef);
      const buffer: ArrayBuffer = await (pdfGen as any).getBuffer();
      const bytes = Array.from(new Uint8Array(buffer));
      const customPath = localStorage.getItem('madoc_download_path') || undefined;
      if (mode === 'open') {
        await invoke('open_pdf_file', { bytes, filename });
        this.toastService.success('Document ouvert dans la visionneuse.');
      } else {
        const p = await invoke<string>('save_pdf_file', { bytes, filename, customPath });
        this.toastService.success('Document enregistré dans vos Téléchargements.');
        try { const { openPath } = await import('@tauri-apps/plugin-opener'); await openPath(p); } catch (_) {}
      }
    } catch (e: any) {
      this.toastService.error('Erreur PDF : ' + (e.message || e));
    } finally { this.isCustomGenerating = false; }
  }

  buildCustomDocDefinition(): any {
    const c = this.companySettings;
    const today = new Date().toLocaleDateString('fr-FR');
    const city = c?.address ? (c.address.split(',').at(-2) || 'Casablanca').trim() : 'Casablanca';
    const body = this.resolveVariables(this.customBody);
    const acc  = '#02343F';
    const hdr  = this.buildLetterhead();
    const labels: Record<string, string> = { lettre: 'LETTRE', memo: 'MÉMORANDUM INTERNE', rapport: 'RAPPORT', vide: 'DOCUMENT' };
    const docTitleText = this.customTitle.trim() || (labels[this.customMode] || 'DOCUMENT');
    const content: any[] = [ ...hdr, { text: docTitleText.toUpperCase(), style: 'docTitle' } ];
    if (this.customMode === 'lettre' && (this.customRecipientName || this.customRecipientAddress)) {
      content.push({ columns: [ {text:''}, { stack: [ {text: this.customRecipientName, bold:true, fontSize:10}, {text: this.customRecipientAddress, fontSize:9, color:'#64748b'} ], alignment:'right', width:'45%'} ], margin:[0,0,0,18] });
    }
    const meta: string[] = [];
    if (this.customRef) meta.push('Réf : ' + this.customRef);
    if (this.customMode !== 'vide') meta.push(`${city}, le ${today}`);
    if (meta.length) content.push({ text: meta.join('   |   '), style: 'metaDate', margin:[0,0,0,14] });
    if (this.customSubject) content.push({ text: [{text:'Objet : ', bold:true}, this.customSubject], fontSize:10, margin:[0,0,0,20] });
    for (const line of body.split('\n')) {
      content.push({ text: line || ' ', fontSize:10, color:'#0f172a', margin:[0,0,0, line===''?6:3], alignment:'justify', lineHeight:1.55 });
    }
    content.push({ text: '\n' });
    content.push({ columns: [ {text:''}, { stack: [ {text:'La Direction', bold:true, fontSize:9, color:'#475569', alignment:'center'}, {text:'\n\n\n', fontSize:6}, {canvas:[{type:'line',x1:0,y1:0,x2:150,y2:0,lineWidth:0.5,strokeColor:'#cbd5e1'}]}, {text:'Signature & Cachet', fontSize:7.5, alignment:'center', color:'#94a3b8', italic:true, margin:[0,4,0,0]} ], fillColor:'#f8fafc', margin:[8,12,8,12], width:200} ], margin:[0,30,0,0] });
    return { content, footer: (cp:number,pc:number) => this.buildFooter(cp,pc), pageMargins:[40,40,40,60], styles:{ docTitle:{fontSize:14,bold:true,alignment:'center',color:'#0f172a',margin:[0,8,0,20]}, metaDate:{fontSize:9,alignment:'right',color:'#64748b'} }, defaultStyle:{font:'Roboto'} };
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

      // 20 new documents
      case 'attestation_bonne_execution':
        return !!(f.employeeName && f.warningReason && f.attestationDate);

      case 'accord_partenariat':
        return !!(f.employeeName && f.employeeAddress && f.startDate && f.trialPeriod);

      case 'lettre_resiliation':
        return !!(f.employeeName && f.employeeAddress && f.paymentReference && f.endDate);

      case 'procuration_commerciale':
        return !!(f.employeeName && f.employeeCin && f.jobTitle && f.warningReason && f.startDate && f.endDate);

      case 'lettre_offre_prix':
        return !!(f.employeeName && f.employeeAddress && f.avenantDescription && f.monthlySalary && f.endDate);

      case 'nda_commercial':
        return !!(f.employeeName && f.employeeAddress && f.trialPeriod);

      case 'pv_ag':
        return !!(f.warningType && f.letterDate && f.employeeName && f.validatorName && f.warningReason);

      case 'rapport_gerance':
        return !!(f.year && f.warningReason && f.salaryDue && f.leavePay && f.totalAmount);

      case 'decision_nomination':
        return !!(f.validatorName && f.employeeName && f.employeeCin && f.employeeAddress && f.startDate);

      case 'reconnaissance_dette':
        return !!(f.employeeName && f.employeeCin && f.employeeAddress && f.advanceAmount && f.warningReason && f.endDate);

      case 'attestation_hebergement':
        return !!(f.validatorName && f.employeeCin && f.employeeAddress && f.employeeName && f.avenantDescription && f.startDate);

      case 'inventaire_caisse':
        return !!(f.letterDate && f.employeeName && f.totalAmount);

      case 'rapprochement_bancaire':
        return !!(f.month && f.year && f.salaryDue);

      case 'declaration_resultat':
        return !!(f.year && f.salaryDue && f.leavePay && f.severancePay && f.totalAmount);

      case 'attestation_retenue_source':
        return !!(f.employeeName && f.employeeCin && f.monthlySalary && f.netSalary);

      case 'relance_impaye':
        return !!(f.employeeName && f.paymentReference && f.advanceAmount && f.letterDate);

      case 'mise_en_demeure_client':
        return !!(f.employeeName && f.advanceAmount && f.paymentReference);

      case 'accuse_reception':
        return !!(f.employeeName && f.warningReason && f.returnDate);

      case 'introduction_commerciale':
        return !!(f.employeeName && f.avenantDescription);

      case 'reponse_reclamation':
        return !!(f.employeeName && f.letterDate && f.warningReason && f.avenantDescription);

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
      case 'commercial': return '#0ea5e9';
      case 'juridique': return '#6366f1';
      case 'fiscal': return '#f97316';
      case 'courrier': return '#14b8a6';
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
        content = [];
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

      // ══════════════════════════════════════════
      // COMMERCIAL — ATTESTATION DE BONNE EXÉCUTION
      // ══════════════════════════════════════════
      if (this.activeModalDocType === 'attestation_bonne_execution' && content.length <= 1) {
        content = [
          ...header,
          { text: 'ATTESTATION DE BONNE EXÉCUTION', style: 'docTitle' },
          { text: `Fait à ${city}, le ${todayStr}`, style: 'metaDate' },
          { text: 'NOUS SOUSSIGNÉS :', style: 'sectionTitle' },
          { text: [{ text: 'La société : ', bold: true }, `${c.name || ''}, ${c.legalForm || 'S.A.R.L'}, sise à ${c.address || ''}.`], style: 'paragraph' },
          { text: 'ATTESTONS PAR LA PRÉSENTE :', style: 'sectionTitle' },
          { text: [`Que la société / le prestataire `, { text: f.employeeName || '[Nom du Prestataire]', bold: true }, ` a réalisé et livré conformément aux termes du contrat la prestation suivante :\n\n`, { text: f.warningReason || '[Description de la prestation réalisée]', italic: true }], style: 'paragraph', lineHeight: 1.6 },
          { text: [`Ladite prestation a été exécutée dans les délais convenus, selon les normes de qualité requises et à notre entière satisfaction. La présente attestation est délivrée le `, { text: this.formatFrenchDate(f.attestationDate || todayStr), bold: true }, ` pour servir et valoir ce que de droit.`], style: 'paragraph', lineHeight: 1.6 },
          this.buildSignatureSection('Signature du Prestataire', `Pour ${c.name || 'l\'Entreprise'}\n(Cachet et Signature)`)
        ];
      }

      // ══════════════════════════════════════════
      // COMMERCIAL — ACCORD DE PARTENARIAT
      // ══════════════════════════════════════════
      if (this.activeModalDocType === 'accord_partenariat' && content.length <= 1) {
        content = [
          ...header,
          { text: 'ACCORD DE PARTENARIAT COMMERCIAL', style: 'docTitle' },
          { text: `Fait à ${city}, le ${todayStr}`, style: 'metaDate' },
          { text: 'ENTRE LES SOUSSIGNÉS :', style: 'sectionTitle' },
          { text: [{ text: 'Partie A : ', bold: true }, `${c.name || ''}, ${c.legalForm || 'S.A.R.L'}, I.C.E : ${c.ice || '---'}, sise à ${c.address || ''}.\n`, { text: 'Partie B : ', bold: true }, `${f.employeeName || '[Nom du Partenaire]'}, sise à ${f.employeeAddress || '[Adresse du Partenaire]'}.`], style: 'paragraph' },
          { text: 'IL A ÉTÉ CONVENU CE QUI SUIT :', style: 'sectionTitle' },
          { text: [{ text: 'Article 1 : Objet du Partenariat\n', bold: true }, `Les parties conviennent d'établir un partenariat commercial dans le cadre de leurs activités respectives afin de réaliser des synergies mutuelles et développer conjointement de nouveaux marchés.`], style: 'paragraph' },
          { text: [{ text: 'Article 2 : Durée\n', bold: true }, `Le présent accord entre en vigueur à compter du `, { text: this.formatFrenchDate(f.startDate || todayStr), bold: true }, ` pour une durée de `, { text: f.trialPeriod || '12 mois', bold: true }, `, renouvelable par tacite reconduction.`], style: 'paragraph' },
          { text: [{ text: 'Article 3 : Confidentialité\n', bold: true }, `Les parties s'engagent mutuellement à préserver la confidentialité des informations échangées.`], style: 'paragraph' },
          { text: [{ text: 'Article 4 : Résiliation\n', bold: true }, `Chaque partie peut mettre fin au présent accord avec un préavis de 30 jours par lettre recommandée avec accusé de réception.`], style: 'paragraph' },
          this.buildSignatureSection('Partie A — Signature\n(Cachet et Signature)', 'Partie B — Signature\n(Cachet et Signature)')
        ];
      }

      // ══════════════════════════════════════════
      // COMMERCIAL — LETTRE DE RÉSILIATION
      // ══════════════════════════════════════════
      if (this.activeModalDocType === 'lettre_resiliation' && content.length <= 1) {
        content = [
          ...header,
          { text: 'LETTRE DE RÉSILIATION DE CONTRAT', style: 'docTitle' },
          { text: `${city}, le ${todayStr}`, style: 'metaDate' },
          { columns: [{ text: '' }, { stack: [{ text: f.employeeName || '[Destinataire]', bold: true, fontSize: 10 }, { text: f.employeeAddress || '[Adresse]', fontSize: 9, color: '#64748b' }], alignment: 'right', width: '45%' }], margin: [0, 0, 0, 20] },
          { text: [{ text: 'Objet : ', bold: true }, `Résiliation du contrat — Réf. ${f.paymentReference || '[Référence]'}`], fontSize: 10, margin: [0, 0, 0, 20] },
          { text: `Madame, Monsieur,\n\nNous vous informons par la présente de notre décision de mettre fin au contrat nous liant, référencé ci-dessus.\n\nCette résiliation prendra effet à compter du ${this.formatFrenchDate(f.endDate || '')}, soit à l'issue du préavis contractuel.\n\nNous vous remercions de la collaboration que nous avons pu avoir.\n\nVeuillez agréer, Madame, Monsieur, l'expression de nos salutations distinguées.`, style: 'paragraph', lineHeight: 1.6 },
          { text: `Pour ${c.name || ''} — La Direction`, bold: true, alignment: 'right', margin: [0, 50, 0, 0] }
        ];
      }

      // ══════════════════════════════════════════
      // COMMERCIAL — PROCURATION COMMERCIALE
      // ══════════════════════════════════════════
      if (this.activeModalDocType === 'procuration_commerciale' && content.length <= 1) {
        content = [
          ...header,
          { text: 'PROCURATION COMMERCIALE', style: 'docTitle' },
          { text: `Fait à ${city}, le ${todayStr}`, style: 'metaDate' },
          { text: 'JE SOUSSIGNÉ(E) :', style: 'sectionTitle' },
          { text: [`La société `, { text: c.name || '', bold: true }, `, ${c.legalForm || 'S.A.R.L'}, sise à ${c.address || ''}, représentée par son gérant légal.`], style: 'paragraph' },
          { text: 'DONNE PROCURATION À :', style: 'sectionTitle' },
          { text: [`M. / Mme `, { text: f.employeeName || '[Mandataire]', bold: true }, `, CIN n° `, { text: f.employeeCin || '[CIN]', bold: true }, `, en qualité de `, { text: f.jobTitle || '[Fonction]', bold: true }, `.`], style: 'paragraph' },
          { text: 'POUR ET AU NOM DE LA SOCIÉTÉ :', style: 'sectionTitle' },
          { text: f.warningReason || 'Représenter la société auprès de tiers, signer des documents commerciaux, négocier et conclure des accords.', style: 'paragraph', lineHeight: 1.6 },
          { text: [`Valable du `, { text: this.formatFrenchDate(f.startDate || todayStr), bold: true }, ` au `, { text: this.formatFrenchDate(f.endDate || ''), bold: true }, `.`], style: 'paragraph' },
          this.buildSignatureSection('Signature du Mandataire\n(« Lu et approuvé »)', 'Cachet et Signature du Mandant')
        ];
      }

      // ══════════════════════════════════════════
      // COMMERCIAL — LETTRE D'OFFRE DE PRIX
      // ══════════════════════════════════════════
      if (this.activeModalDocType === 'lettre_offre_prix' && content.length <= 1) {
        content = [
          ...header,
          { text: 'LETTRE D\'OFFRE DE PRIX', style: 'docTitle' },
          { text: `${city}, le ${todayStr}`, style: 'metaDate' },
          { columns: [{ text: '' }, { stack: [{ text: f.employeeName || '[Client]', bold: true, fontSize: 10 }, { text: f.employeeAddress || '[Adresse]', fontSize: 9, color: '#64748b' }], alignment: 'right', width: '45%' }], margin: [0, 0, 0, 20] },
          { text: [{ text: 'Objet : ', bold: true }, `Proposition commerciale — ${f.avenantDescription || '[Objet]'}`], fontSize: 10, margin: [0, 0, 0, 20] },
          { text: `Madame, Monsieur,\n\nSuite à votre demande, nous avons le plaisir de vous adresser notre offre de prix :`, style: 'paragraph', lineHeight: 1.6 },
          { table: { headerRows: 1, widths: ['60%', '20%', '20%'], body: [
            [{ text: 'Désignation', bold: true, fillColor: '#f1f5f9' }, { text: 'Qté', bold: true, fillColor: '#f1f5f9', alignment: 'center' }, { text: 'Prix HT (DHS)', bold: true, fillColor: '#f1f5f9', alignment: 'right' }],
            [f.avenantDescription || '[Produit/Service]', '1', { text: `${f.monthlySalary || '0'} DHS`, alignment: 'right' }],
            [{ text: 'TOTAL HT', bold: true, colSpan: 2, fillColor: '#f8fafc' }, {}, { text: `${f.monthlySalary || '0'} DHS`, bold: true, alignment: 'right', fillColor: '#f8fafc' }]
          ] }, margin: [0, 0, 0, 20] },
          { text: [`Cette offre est valable jusqu'au `, { text: this.formatFrenchDate(f.endDate || ''), bold: true }, `.\n\nDans l'attente de votre confirmation, veuillez agréer, Madame, Monsieur, nos salutations distinguées.`], style: 'paragraph', lineHeight: 1.6 },
          { text: `Pour ${c.name || ''} — Direction Commerciale`, bold: true, alignment: 'right', margin: [0, 40, 0, 0] }
        ];
      }

      // ══════════════════════════════════════════
      // COMMERCIAL — NDA COMMERCIAL B2B
      // ══════════════════════════════════════════
      if (this.activeModalDocType === 'nda_commercial' && content.length <= 1) {
        content = [
          ...header,
          { text: 'ACCORD DE CONFIDENTIALITÉ (NDA COMMERCIAL)', style: 'docTitle' },
          { text: `Fait à ${city}, le ${todayStr}`, style: 'metaDate' },
          { text: 'ENTRE LES PARTIES :', style: 'sectionTitle' },
          { text: [{ text: 'Partie divulgatrice : ', bold: true }, `${c.name || ''}, sise à ${c.address || ''}.\n`, { text: 'Partie réceptrice : ', bold: true }, `${f.employeeName || '[Partenaire]'}, sise à ${f.employeeAddress || '[Adresse]'}.`], style: 'paragraph' },
          { text: [{ text: 'Article 1 — Objet\n', bold: true }, `Les parties souhaitent explorer une collaboration nécessitant l'échange d'informations confidentielles.`], style: 'paragraph' },
          { text: [{ text: 'Article 2 — Informations Confidentielles\n', bold: true }, `Toutes informations commerciales, techniques, financières ou stratégiques échangées.`], style: 'paragraph' },
          { text: [{ text: 'Article 3 — Obligations\n', bold: true }, `La partie réceptrice s'engage à ne pas divulguer les informations à des tiers et à les protéger avec la même diligence que ses propres informations.`], style: 'paragraph' },
          { text: [{ text: 'Article 4 — Durée\n', bold: true }, `Valable pour une durée de `, { text: f.trialPeriod || '2 ans', bold: true }, ` à compter de la signature.`], style: 'paragraph' },
          this.buildSignatureSection('Partie Divulgatrice\n(Cachet et Signature)', 'Partie Réceptrice\n(Cachet et Signature)')
        ];
      }

      // ══════════════════════════════════════════
      // JURIDIQUE — PV D'ASSEMBLÉE GÉNÉRALE
      // ══════════════════════════════════════════
      if (this.activeModalDocType === 'pv_ag' && content.length <= 1) {
        content = [
          ...header,
          { text: 'PROCÈS-VERBAL D\'ASSEMBLÉE GÉNÉRALE', style: 'docTitle' },
          { text: `${c.name || ''} — ${c.legalForm || 'S.A.R.L'} — Capital : ${c.capitalSocial || ''} DHS\nSiège : ${c.address || ''} — R.C. : ${c.rc || ''}`, fontSize: 9, alignment: 'center', color: '#64748b', margin: [0, 0, 0, 20] },
          { text: 'ORDRE DU JOUR ET DÉROULEMENT :', style: 'sectionTitle' },
          { text: [`L'assemblée générale ${f.warningType || 'ordinaire'} des associés de la société ${c.name || ''} s'est réunie le `, { text: this.formatFrenchDate(f.letterDate || todayStr), bold: true }, ` au siège social.`], style: 'paragraph', lineHeight: 1.6 },
          { text: [{ text: 'Associés présents : ', bold: true }, f.employeeName || '[Noms des associés]'], style: 'paragraph' },
          { text: [{ text: 'Président de séance : ', bold: true }, f.validatorName || '[Nom du président]'], style: 'paragraph' },
          { text: 'RÉSOLUTIONS ADOPTÉES :', style: 'sectionTitle' },
          { text: [{ text: '1ère Résolution :\n', bold: true }, f.warningReason || '[Texte de la résolution adoptée]'], style: 'paragraph', lineHeight: 1.6 },
          { text: `L'ordre du jour étant épuisé, la séance est levée.`, style: 'paragraph', margin: [0, 20, 0, 0] },
          { text: `Le Président de Séance — ${f.validatorName || ''}`, bold: true, alignment: 'right', margin: [0, 50, 0, 0] }
        ];
      }

      // ══════════════════════════════════════════
      // JURIDIQUE — RAPPORT DE GÉRANCE
      // ══════════════════════════════════════════
      if (this.activeModalDocType === 'rapport_gerance' && content.length <= 1) {
        content = [
          ...header,
          { text: 'RAPPORT DE GÉRANCE ANNUEL', style: 'docTitle' },
          { text: `Exercice ${f.year || new Date().getFullYear()} — Présenté par la Gérance`, style: 'metaDate' },
          { text: '1. Présentation de la Société', style: 'sectionTitle' },
          { text: `La société ${c.name || ''}, ${c.legalForm || ''} au capital de ${c.capitalSocial || ''}, sise à ${c.address || ''}, R.C. : ${c.rc || ''}, I.F. : ${c.taxId || ''}, I.C.E. : ${c.ice || ''}.`, style: 'paragraph', lineHeight: 1.6 },
          { text: '2. Activité de l\'Exercice', style: 'sectionTitle' },
          { text: f.warningReason || '[Activités réalisées durant l\'exercice.]', style: 'paragraph', lineHeight: 1.6 },
          { text: '3. Résultat Financier', style: 'sectionTitle' },
          { table: { widths: ['65%', '35%'], body: [
            [{ text: 'Chiffre d\'Affaires HT', bold: true }, { text: `${f.salaryDue || '—'} DHS`, alignment: 'right' }],
            [{ text: 'Total des Charges', bold: true }, { text: `${f.leavePay || '—'} DHS`, alignment: 'right' }],
            [{ text: 'Résultat Net', bold: true, fillColor: '#f1f5f9' }, { text: `${f.totalAmount || '—'} DHS`, bold: true, alignment: 'right', fillColor: '#f1f5f9' }]
          ] }, margin: [0, 0, 0, 20] },
          { text: '4. Perspectives', style: 'sectionTitle' },
          { text: f.avenantDescription || '[Perspectives pour l\'exercice suivant.]', style: 'paragraph', lineHeight: 1.6 },
          { text: `Le Gérant — ${c.name || ''}`, bold: true, alignment: 'right', margin: [0, 50, 0, 0] }
        ];
      }

      // ══════════════════════════════════════════
      // JURIDIQUE — DÉCISION DE NOMINATION
      // ══════════════════════════════════════════
      if (this.activeModalDocType === 'decision_nomination' && content.length <= 1) {
        content = [
          ...header,
          { text: 'DÉCISION DE NOMINATION DE GÉRANT', style: 'docTitle' },
          { text: `Fait à ${city}, le ${todayStr}`, style: 'metaDate' },
          { text: `${c.name || ''} — ${c.legalForm || ''} au capital de ${c.capitalSocial || ''}\nR.C. : ${c.rc || ''} | I.C.E. : ${c.ice || ''}`, fontSize: 9, alignment: 'center', color: '#64748b', margin: [0, 0, 0, 20] },
          { text: 'LES ASSOCIÉS SOUSSIGNÉS :', style: 'sectionTitle' },
          { text: f.validatorName || '[Noms et qualités des associés]', style: 'paragraph' },
          { text: 'ONT PRIS LA DÉCISION SUIVANTE :', style: 'sectionTitle' },
          { text: [`Est nommé(e) en qualité de Gérant(e) de la société ${c.name || ''} :\n\n`, { text: 'M. / Mme : ', bold: true }, `${f.employeeName || ''}, CIN n° `, { text: f.employeeCin || '', bold: true }, `, demeurant à ${f.employeeAddress || ''}.\n\nCette nomination prend effet à compter du `, { text: this.formatFrenchDate(f.startDate || todayStr), bold: true }, `.`], style: 'paragraph', lineHeight: 1.6 },
          { text: 'Signature des Associés', bold: true, margin: [0, 50, 0, 5] },
          { text: f.validatorName || '[Signatures]', color: '#64748b', fontSize: 9, italic: true }
        ];
      }

      // ══════════════════════════════════════════
      // JURIDIQUE — RECONNAISSANCE DE DETTE
      // ══════════════════════════════════════════
      if (this.activeModalDocType === 'reconnaissance_dette' && content.length <= 1) {
        content = [
          ...header,
          { text: 'RECONNAISSANCE DE DETTE', style: 'docTitle' },
          { text: `Fait à ${city}, le ${todayStr}`, style: 'metaDate' },
          { text: 'JE SOUSSIGNÉ(E) :', style: 'sectionTitle' },
          { text: [`M. / Mme `, { text: f.employeeName || '[Débiteur]', bold: true }, `, CIN n° `, { text: f.employeeCin || '[CIN]', bold: true }, `, demeurant à ${f.employeeAddress || '[Adresse]'}.`], style: 'paragraph' },
          { text: 'RECONNAIS PAR LA PRÉSENTE DEVOIR :', style: 'sectionTitle' },
          { text: [`À la société ${c.name || ''}, la somme de `, { text: `${f.advanceAmount || '0'} DHS`, bold: true, fontSize: 13 }, ` au titre de `, { text: f.warningReason || '[motif]', italic: true }, `.\n\nJe m'engage à rembourser au plus tard le `, { text: this.formatFrenchDate(f.endDate || ''), bold: true }, `.`], style: 'paragraph', lineHeight: 1.7 },
          { text: `En cas de non-remboursement, la somme portera intérêt au taux légal en vigueur.`, style: 'paragraph', bold: true, margin: [0, 20, 0, 30] },
          this.buildSignatureSection('Signature du Débiteur\n(« Bon pour engagement »)', `Pour ${c.name || ''}\n(Cachet et Signature)`)
        ];
      }

      // ══════════════════════════════════════════
      // JURIDIQUE — ATTESTATION D'HÉBERGEMENT
      // ══════════════════════════════════════════
      if (this.activeModalDocType === 'attestation_hebergement' && content.length <= 1) {
        content = [
          ...header,
          { text: 'ATTESTATION D\'HÉBERGEMENT DE SOCIÉTÉ', style: 'docTitle' },
          { text: `Fait à ${city}, le ${todayStr}`, style: 'metaDate' },
          { text: 'JE SOUSSIGNÉ(E) :', style: 'sectionTitle' },
          { text: [`M. / Mme `, { text: f.validatorName || '[Hébergeant]', bold: true }, `, CIN n° `, { text: f.employeeCin || '[CIN]', bold: true }, `, propriétaire / locataire des locaux sis à ${f.employeeAddress || '[Adresse]'}.`], style: 'paragraph' },
          { text: 'CERTIFIE HÉBERGER :', style: 'sectionTitle' },
          { text: [`La société `, { text: f.employeeName || '[Nom de la Société]', bold: true }, `, ayant pour objet `, { text: f.avenantDescription || '[Objet social]', italic: true }, `, à l'adresse susmentionnée.\n\nCet hébergement est accordé à titre gracieux à compter du `, { text: this.formatFrenchDate(f.startDate || todayStr), bold: true }, `.`], style: 'paragraph', lineHeight: 1.6 },
          { text: `La présente attestation est établie pour servir et valoir ce que de droit, notamment auprès du CRI et des administrations fiscales.`, style: 'paragraph', italic: true, margin: [0, 20, 0, 30] },
          { text: `Signature de l'Hébergeant`, bold: true, alignment: 'right', margin: [0, 50, 0, 0] }
        ];
      }

      // ══════════════════════════════════════════
      // FISCAL — INVENTAIRE DE CAISSE
      // ══════════════════════════════════════════
      if (this.activeModalDocType === 'inventaire_caisse' && content.length <= 1) {
        content = [
          ...header,
          { text: 'INVENTAIRE DE CAISSE', style: 'docTitle' },
          { text: `Date : ${this.formatFrenchDate(f.letterDate || todayStr)} — Caissier(e) : ${f.employeeName || '[Nom]'}`, style: 'metaDate' },
          { text: 'Comptage Physique des Espèces', style: 'sectionTitle' },
          { table: { headerRows: 1, widths: ['40%', '20%', '20%', '20%'], body: [
            [{ text: 'Coupure / Pièce', bold: true, fillColor: '#f1f5f9' }, { text: 'Valeur', bold: true, fillColor: '#f1f5f9', alignment: 'center' }, { text: 'Quantité', bold: true, fillColor: '#f1f5f9', alignment: 'center' }, { text: 'Montant', bold: true, fillColor: '#f1f5f9', alignment: 'right' }],
            ['Billet 200 DHS', { text: '200', alignment: 'center' }, { text: '____', alignment: 'center' }, { text: '________', alignment: 'right' }],
            ['Billet 100 DHS', { text: '100', alignment: 'center' }, { text: '____', alignment: 'center' }, { text: '________', alignment: 'right' }],
            ['Billet 50 DHS', { text: '50', alignment: 'center' }, { text: '____', alignment: 'center' }, { text: '________', alignment: 'right' }],
            ['Billet 20 DHS', { text: '20', alignment: 'center' }, { text: '____', alignment: 'center' }, { text: '________', alignment: 'right' }],
            ['Pièce 10 DHS', { text: '10', alignment: 'center' }, { text: '____', alignment: 'center' }, { text: '________', alignment: 'right' }],
            ['Pièce 5 DHS', { text: '5', alignment: 'center' }, { text: '____', alignment: 'center' }, { text: '________', alignment: 'right' }],
            ['Pièce 2 DHS', { text: '2', alignment: 'center' }, { text: '____', alignment: 'center' }, { text: '________', alignment: 'right' }],
            ['Pièce 1 DHS', { text: '1', alignment: 'center' }, { text: '____', alignment: 'center' }, { text: '________', alignment: 'right' }],
            [{ text: 'TOTAL CAISSE', bold: true, colSpan: 3, fillColor: '#f1f5f9' }, {}, {}, { text: `${f.totalAmount || '________'} DHS`, bold: true, alignment: 'right', fillColor: '#f1f5f9' }]
          ] }, margin: [0, 0, 0, 20] },
          { text: [{ text: 'Solde comptable attendu : ', bold: true }, `${f.salaryDue || '___________'} DHS`], style: 'paragraph' },
          { text: [{ text: 'Écart (+/-) : ', bold: true }, `${f.severancePay || '___________'} DHS`], style: 'paragraph' },
          this.buildSignatureSection('Caissier(e)\n(Signature)', 'Contrôleur / Direction\n(Signature)')
        ];
      }

      // ══════════════════════════════════════════
      // FISCAL — RAPPROCHEMENT BANCAIRE
      // ══════════════════════════════════════════
      if (this.activeModalDocType === 'rapprochement_bancaire' && content.length <= 1) {
        content = [
          ...header,
          { text: 'ÉTAT DE RAPPROCHEMENT BANCAIRE', style: 'docTitle' },
          { text: `Période : ${this.getMonthNameInFrench(f.month)} ${f.year} — Établi le ${todayStr}`, style: 'metaDate' },
          { columns: [{ text: [{ text: 'Société : ', bold: true }, c.name || ''] }, { text: [{ text: 'Banque / RIB : ', bold: true }, c.rib || ''], alignment: 'right' }], margin: [0, 0, 0, 20] },
          { text: 'A. Solde Banque (Extrait)', style: 'sectionTitle' },
          { table: { widths: ['70%', '30%'], body: [
            [{ text: 'Solde relevé bancaire', bold: true }, { text: `${f.salaryDue || '_____'} DHS`, alignment: 'right' }],
            ['(+) Chèques émis non débités', { text: `${f.leavePay || '_____'} DHS`, alignment: 'right' }],
            ['(-) Dépôts non crédités', { text: `${f.severancePay || '_____'} DHS`, alignment: 'right' }],
            [{ text: 'Solde ajusté banque', bold: true, fillColor: '#f1f5f9' }, { text: `${f.totalAmount || '_____'} DHS`, bold: true, alignment: 'right', fillColor: '#f1f5f9' }]
          ] }, margin: [0, 0, 0, 20] },
          { text: 'B. Solde Comptabilité', style: 'sectionTitle' },
          { table: { widths: ['70%', '30%'], body: [
            [{ text: 'Solde en comptabilité', bold: true }, { text: `${f.monthlySalary || '_____'} DHS`, alignment: 'right' }],
            ['(-) Frais bancaires non comptabilisés', { text: '__________ DHS', alignment: 'right' }],
            [{ text: 'Solde ajusté comptabilité', bold: true, fillColor: '#f1f5f9' }, { text: '__________ DHS', bold: true, alignment: 'right', fillColor: '#f1f5f9' }]
          ] }, margin: [0, 0, 0, 20] },
          { text: 'Les deux soldes ajustés doivent être identiques. Tout écart doit être justifié.', style: 'paragraph', italic: true },
          this.buildSignatureSection('Comptable\n(Signature)', 'Directeur Financier\n(Signature)')
        ];
      }

      // ══════════════════════════════════════════
      // FISCAL — DÉCLARATION DE RÉSULTAT
      // ══════════════════════════════════════════
      if (this.activeModalDocType === 'declaration_resultat' && content.length <= 1) {
        content = [
          ...header,
          { text: 'DÉCLARATION DE RÉSULTAT SIMPLIFIÉ', style: 'docTitle' },
          { text: `Exercice ${f.year || new Date().getFullYear()} — ${c.name || ''}`, style: 'metaDate' },
          { text: 'Identification', style: 'sectionTitle' },
          { table: { widths: ['40%', '60%'], body: [
            [{ text: 'Raison Sociale', bold: true }, c.name || ''],
            [{ text: 'I.C.E.', bold: true }, c.ice || ''],
            [{ text: 'Identifiant Fiscal', bold: true }, c.taxId || ''],
            [{ text: 'Forme Juridique', bold: true }, c.legalForm || ''],
            [{ text: 'Exercice', bold: true }, `01/01/${f.year} au 31/12/${f.year}`]
          ] }, margin: [0, 0, 0, 20] },
          { text: 'Résultats de l\'Exercice', style: 'sectionTitle' },
          { table: { widths: ['60%', '40%'], body: [
            [{ text: 'Chiffre d\'Affaires HT', bold: true }, { text: `${f.salaryDue || '___'} DHS`, alignment: 'right' }],
            [{ text: 'Total Produits', bold: true }, { text: `${f.leavePay || '___'} DHS`, alignment: 'right' }],
            [{ text: 'Total Charges', bold: true }, { text: `${f.severancePay || '___'} DHS`, alignment: 'right' }],
            [{ text: 'Résultat Avant Impôt', bold: true }, { text: `${f.monthlySalary || '___'} DHS`, alignment: 'right' }],
            [{ text: 'IS / IR', bold: true }, { text: `${f.netSalary || '___'} DHS`, alignment: 'right' }],
            [{ text: 'RÉSULTAT NET', bold: true, fillColor: '#f1f5f9' }, { text: `${f.totalAmount || '___'} DHS`, bold: true, alignment: 'right', fillColor: '#f1f5f9', fontSize: 11, color: '#02343F' }]
          ] }, margin: [0, 0, 0, 20] },
          { text: 'Je certifie l\'exactitude des informations ci-dessus.', style: 'paragraph', italic: true },
          { text: `Le Gérant — ${c.name || ''}`, bold: true, alignment: 'right', margin: [0, 40, 0, 0] }
        ];
      }

      // ══════════════════════════════════════════
      // FISCAL — ATTESTATION RETENUE À LA SOURCE
      // ══════════════════════════════════════════
      if (this.activeModalDocType === 'attestation_retenue_source' && content.length <= 1) {
        content = [
          ...header,
          { text: 'ATTESTATION DE RETENUE À LA SOURCE (IR)', style: 'docTitle' },
          { text: `Délivrée le ${todayStr}`, style: 'metaDate' },
          { text: 'IDENTIFICATION DU RETENU :', style: 'sectionTitle' },
          { table: { widths: ['40%', '60%'], body: [
            [{ text: 'Nom / Raison Sociale', bold: true }, f.employeeName || ''],
            [{ text: 'CIN / Identifiant', bold: true }, f.employeeCin || ''],
            [{ text: 'Adresse', bold: true }, f.employeeAddress || '']
          ] }, margin: [0, 0, 0, 20] },
          { text: 'MONTANTS RETENUS :', style: 'sectionTitle' },
          { table: { widths: ['50%', '25%', '25%'], body: [
            [{ text: 'Période', bold: true, fillColor: '#f1f5f9' }, { text: 'Honoraires (DHS)', bold: true, fillColor: '#f1f5f9', alignment: 'right' }, { text: 'IR Retenu (DHS)', bold: true, fillColor: '#f1f5f9', alignment: 'right' }],
            [this.getMonthNameInFrench(f.month) + ' ' + f.year, { text: `${f.monthlySalary || '___'}`, alignment: 'right' }, { text: `${f.netSalary || '___'}`, alignment: 'right' }],
            [{ text: 'TOTAL', bold: true, fillColor: '#f8fafc' }, { text: `${f.salaryDue || '___'} DHS`, bold: true, alignment: 'right', fillColor: '#f8fafc' }, { text: `${f.netSalary || '___'} DHS`, bold: true, alignment: 'right', fillColor: '#f8fafc' }]
          ] }, margin: [0, 0, 0, 20] },
          { text: `Délivrée par ${c.name || ''}, I.F. : ${c.taxId || ''}, I.C.E. : ${c.ice || ''}, pour servir et valoir ce que de droit.`, style: 'paragraph', italic: true },
          { text: `Pour ${c.name || ''} — Direction Financière`, bold: true, alignment: 'right', margin: [0, 40, 0, 0] }
        ];
      }

      // ══════════════════════════════════════════
      // COURRIER — RELANCE IMPAYÉ
      // ══════════════════════════════════════════
      if (this.activeModalDocType === 'relance_impaye' && content.length <= 1) {
        content = [
          ...header,
          { text: 'LETTRE DE RELANCE — FACTURE IMPAYÉE', style: 'docTitle' },
          { text: `${city}, le ${todayStr}`, style: 'metaDate' },
          { columns: [{ text: '' }, { stack: [{ text: f.employeeName || '[Client]', bold: true, fontSize: 10 }, { text: f.employeeAddress || '[Adresse]', fontSize: 9, color: '#64748b' }], alignment: 'right', width: '45%' }], margin: [0, 0, 0, 20] },
          { text: [{ text: 'Objet : ', bold: true }, `Relance — Facture N° ${f.paymentReference || '[Réf.]'}`], fontSize: 10, margin: [0, 0, 0, 20] },
          { text: [`Madame, Monsieur,\n\nNous nous permettons de vous contacter au sujet de la facture N° `, { text: f.paymentReference || '[Réf.]', bold: true }, ` d'un montant de `, { text: `${f.advanceAmount || '0'} DHS`, bold: true }, ` échue le `, { text: this.formatFrenchDate(f.letterDate || ''), bold: true }, `, qui reste impayée.\n\nNous vous serions reconnaissants de procéder au règlement dans un délai de `, { text: '8 jours', bold: true }, `.\n\nÀ défaut, nous envisagerons un recours contentieux.\n\nVeuillez agréer, Madame, Monsieur, nos salutations distinguées.`], style: 'paragraph', lineHeight: 1.6 },
          { text: `Pour ${c.name || ''} — Service Comptabilité`, bold: true, alignment: 'right', margin: [0, 40, 0, 0] }
        ];
      }

      // ══════════════════════════════════════════
      // COURRIER — MISE EN DEMEURE CLIENT
      // ══════════════════════════════════════════
      if (this.activeModalDocType === 'mise_en_demeure_client' && content.length <= 1) {
        content = [
          ...header,
          { text: 'MISE EN DEMEURE', style: 'docTitle' },
          { text: `Lettre Recommandée avec A.R. — ${city}, le ${todayStr}`, style: 'metaDate' },
          { columns: [{ text: '' }, { stack: [{ text: f.employeeName || '[Débiteur]', bold: true, fontSize: 10 }, { text: f.employeeAddress || '[Adresse]', fontSize: 9, color: '#64748b' }], alignment: 'right', width: '45%' }], margin: [0, 0, 0, 20] },
          { text: [{ text: 'Objet : ', bold: true }, 'MISE EN DEMEURE de payer — Dernier avertissement'], fontSize: 10, bold: true, color: '#dc2626', margin: [0, 0, 0, 20] },
          { text: [`Madame, Monsieur,\n\nMalgré nos relances, la somme de `, { text: `${f.advanceAmount || '0'} DHS`, bold: true, fontSize: 12 }, ` (facture N° `, { text: f.paymentReference || '[Réf.]', bold: true }, `) demeure impayée.\n\nNous vous METTONS EN DEMEURE de régler intégralement cette somme dans un délai de `, { text: '15 jours', bold: true }, `.\n\nÀ défaut, nous saisirons les tribunaux compétents.\n\nLa présente vaut mise en demeure officielle.`], style: 'paragraph', lineHeight: 1.6 },
          { text: `Pour ${c.name || ''} — La Direction Générale`, bold: true, alignment: 'right', margin: [0, 40, 0, 0] }
        ];
      }

      // ══════════════════════════════════════════
      // COURRIER — ACCUSÉ DE RÉCEPTION
      // ══════════════════════════════════════════
      if (this.activeModalDocType === 'accuse_reception' && content.length <= 1) {
        content = [
          ...header,
          { text: 'ACCUSÉ DE RÉCEPTION', style: 'docTitle' },
          { text: `${city}, le ${todayStr}`, style: 'metaDate' },
          { text: 'NOUS CERTIFIONS AVOIR BIEN REÇU :', style: 'sectionTitle' },
          { table: { widths: ['35%', '65%'], body: [
            [{ text: 'Expéditeur', bold: true }, f.employeeName || '[Expéditeur]'],
            [{ text: 'Document / Objet reçu', bold: true }, f.warningReason || '[Description]'],
            [{ text: 'Date de réception', bold: true }, this.formatFrenchDate(f.returnDate || todayStr)],
            [{ text: 'Mode de réception', bold: true }, f.paymentMethod || 'Courrier recommandé'],
            [{ text: 'Référence', bold: true }, f.paymentReference || '—']
          ] }, margin: [0, 0, 0, 20] },
          { text: `La présente est délivrée à toutes fins utiles et constitue preuve de bonne réception.`, style: 'paragraph', italic: true, margin: [0, 20, 0, 30] },
          this.buildSignatureSection('Signature du Réceptionnaire', `Pour ${c.name || ''}\n(Cachet et Signature)`)
        ];
      }

      // ══════════════════════════════════════════
      // COURRIER — INTRODUCTION COMMERCIALE
      // ══════════════════════════════════════════
      if (this.activeModalDocType === 'introduction_commerciale' && content.length <= 1) {
        content = [
          ...header,
          { text: 'LETTRE D\'INTRODUCTION COMMERCIALE', style: 'docTitle' },
          { text: `${city}, le ${todayStr}`, style: 'metaDate' },
          { columns: [{ text: '' }, { stack: [{ text: f.employeeName || '[Prospect]', bold: true, fontSize: 10 }, { text: f.employeeAddress || '[Adresse]', fontSize: 9, color: '#64748b' }], alignment: 'right', width: '45%' }], margin: [0, 0, 0, 20] },
          { text: [{ text: 'Objet : ', bold: true }, `Présentation de ${c.name || ''} — Proposition de collaboration`], fontSize: 10, margin: [0, 0, 0, 20] },
          { text: `Madame, Monsieur,\n\nNous avons le plaisir de vous présenter notre société ${c.name || ''}, ${c.legalForm || ''}, spécialisée dans ${f.avenantDescription || '[domaine d\'activité]'}.\n\nForts d'une expérience avérée, nous proposons des solutions adaptées à vos besoins.\n\nNous serions honorés de vous rencontrer.\n\nVeuillez agréer, Madame, Monsieur, l'expression de nos salutations distinguées.`, style: 'paragraph', lineHeight: 1.6 },
          { text: `${c.name || ''} — La Direction\nTél : ${c.phone || ''}  |  Email : ${c.email || ''}`, bold: true, alignment: 'right', margin: [0, 40, 0, 0] }
        ];
      }

      // ══════════════════════════════════════════
      // COURRIER — RÉPONSE À RÉCLAMATION
      // ══════════════════════════════════════════
      if (this.activeModalDocType === 'reponse_reclamation' && content.length <= 1) {
        content = [
          ...header,
          { text: 'LETTRE DE RÉPONSE À RÉCLAMATION', style: 'docTitle' },
          { text: `${city}, le ${todayStr}`, style: 'metaDate' },
          { columns: [{ text: '' }, { stack: [{ text: f.employeeName || '[Client]', bold: true, fontSize: 10 }, { text: f.employeeAddress || '[Adresse]', fontSize: 9, color: '#64748b' }], alignment: 'right', width: '45%' }], margin: [0, 0, 0, 20] },
          { text: [{ text: 'Objet : ', bold: true }, `Réponse à votre réclamation du ${this.formatFrenchDate(f.letterDate || todayStr)}`], fontSize: 10, margin: [0, 0, 0, 20] },
          { text: `Madame, Monsieur,\n\nNous avons bien reçu votre réclamation concernant ${f.warningReason || '[objet]'} et nous vous remercions de nous en avoir informés.\n\nAprès examen attentif, ${f.avenantDescription || '[réponse apportée]'}.\n\nNous vous présentons nos excuses pour la gêne occasionnée.\n\nNous restons à votre entière disposition.\n\nVeuillez agréer, Madame, Monsieur, nos salutations distinguées.`, style: 'paragraph', lineHeight: 1.6 },
          { text: `Pour ${c.name || ''} — Service Client`, bold: true, alignment: 'right', margin: [0, 40, 0, 0] }
        ];
      }


    if (content.length === 0) {
      content = [...header, { text: 'Document' }];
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
