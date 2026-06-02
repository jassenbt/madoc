import { Component, OnInit, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LicenceService } from '../../services/licence.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-activation-screen',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './activation-screen.html',
  styleUrl: './activation-screen.css',
})
export class ActivationScreen implements OnInit {
  fingerprint: string = '';
  licenseKey: string = '';
  isLoading: boolean = false;
  errorMessage: string = '';

  @Output() onActivated = new EventEmitter<void>();

  constructor(
    private licenceService: LicenceService,
    private toastService: ToastService
  ) {}

  async ngOnInit() {
    try {
      this.fingerprint = await this.licenceService.getMachineFingerprint();
    } catch (e: any) {
      this.errorMessage = e.message || "Erreur de génération de l'identifiant matériel.";
    }
  }

  async copyFingerprint() {
    if (!this.fingerprint) return;
    try {
      await navigator.clipboard.writeText(this.fingerprint);
      this.toastService.success("Code matériel copié dans le presse-papiers !");
    } catch (err) {
      this.toastService.error("Impossible de copier le code automatiquement.");
    }
  }

  async activate() {
    if (!this.licenseKey.trim() || !this.fingerprint) {
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    try {
      const result = await this.licenceService.validateLicense(this.licenseKey.trim(), this.fingerprint);

      if (result.valid) {
        // Option 1: License already bound to this machine
        this.licenceService.saveLocalActivation(this.licenseKey.trim());
        this.toastService.success("Madoc activé avec succès !");
        this.onActivated.emit();
        return;
      }

      if ((result.code === 'FINGERPRINT_REJECTED' || result.code === 'NO_MACHINES') && result.licenseId) {
        // Option 2: License valid but machine unknown or not associated yet - bind this machine to the license
        try {
          const registered = await this.licenceService.registerMachine(
            result.licenseId, 
            this.fingerprint, 
            this.licenseKey.trim()
          );
          if (registered) {
            this.licenceService.saveLocalActivation(this.licenseKey.trim());
            this.toastService.success("Appareil associé. Madoc activé avec succès !");
            this.onActivated.emit();
            return;
          }
        } catch (regError: any) {
          this.errorMessage = regError.message || "Échec d'association de l'appareil.";
        }
      } else {
        // Option 3: Invalid license
        this.errorMessage = "Cette clé de licence est invalide ou expirée. Veuillez vérifier la saisie.";
      }
    } catch (e: any) {
      this.errorMessage = e.message || "Erreur réseau. Impossible de contacter Keygen.sh.";
    } finally {
      this.isLoading = false;
    }
  }
}
