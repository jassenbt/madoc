import { Injectable } from '@angular/core';
import { invoke } from '@tauri-apps/api/core';

export interface KeygenValidationResult {
  valid: boolean;
  code: string; // Ex: "VALID", "FINGERPRINT_REJECTED", "EXPIRED", "NO_MACHINES"
  licenseId?: string;
}

@Injectable({
  providedIn: 'root',
})
export class LicenceService {
  // Keygen Account ID placeholder - user will replace this with their actual Keygen.sh account id
  private keygenAccountId = "7b64548b-8b27-4a01-a735-e7ded08ffa11";

  constructor() { }

  /** Récupère le fingerprint matériel unique du PC en invoquant la commande Rust */
  async getMachineFingerprint(): Promise<string> {
    try {
      return await invoke<string>('get_machine_fingerprint');
    } catch (e) {
      console.error('Failed to retrieve hardware fingerprint:', e);
      throw new Error("Impossible de générer le code d'empreinte matérielle de cet appareil.");
    }
  }

  /** Étape 1 : Valider la clé de licence avec l'empreinte machine */
  async validateLicense(licenseKey: string, fingerprint: string): Promise<KeygenValidationResult> {
    try {
      const response = await fetch(`https://api.keygen.sh/v1/accounts/${this.keygenAccountId}/licenses/actions/validate-key`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/vnd.api+json',
          'Accept': 'application/vnd.api+json'
        },
        body: JSON.stringify({
          meta: {
            key: licenseKey,
            scope: { fingerprint: fingerprint }
          }
        })
      });

      const json = await response.json();

      // Si la clé est valide et que la machine courante correspond déjà
      if (response.status === 200 && json.meta && json.meta.valid) {
        return { valid: true, code: 'VALID', licenseId: json.data.id };
      }

      // Si la machine n'est pas encore liée à cette licence ou s'il n'y a pas encore de machine associée
      const code = json.meta?.code;
      if (code === 'FINGERPRINT_REJECTED' || code === 'NO_MACHINES') {
        return { valid: false, code: code, licenseId: json.data?.id };
      }

      return { valid: false, code: code || 'INVALID' };
    } catch (e) {
      console.error('Network or validation error:', e);
      throw new Error("Erreur de connexion : impossible de joindre le serveur d'activation. Vérifiez votre accès internet.");
    }
  }

  /** Étape 2 : Lier cette machine à la licence (Node-Locking) */
  async registerMachine(licenseId: string, fingerprint: string, licenseKey: string): Promise<boolean> {
    try {
      const response = await fetch(`https://api.keygen.sh/v1/accounts/${this.keygenAccountId}/machines`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/vnd.api+json',
          'Accept': 'application/vnd.api+json',
          'Authorization': `License ${licenseKey}` // Authentification via la clé
        },
        body: JSON.stringify({
          data: {
            type: 'machines',
            attributes: {
              fingerprint: fingerprint,
              name: `PC Utilisateur - Madoc ERP`
            },
            relationships: {
              license: {
                data: { type: 'licenses', id: licenseId }
              }
            }
          }
        })
      });

      const json = await response.json();

      if (response.status === 201) {
        return true;
      }

      // Gestion de la limite de machines atteinte
      if (json.errors && json.errors[0] && json.errors[0].code === 'MACHINE_LIMIT_EXCEEDED') {
        throw new Error("Limite de postes atteinte. Cette licence est déjà active sur un autre appareil.");
      }

      throw new Error(json.errors?.[0]?.detail || "Erreur lors de l'enregistrement de l'appareil.");
    } catch (e: any) {
      throw new Error(e.message || "Échec d'enregistrement matériel.");
    }
  }

  /** Étape 3 : Sauvegarde locale de l'activation réussie */
  saveLocalActivation(licenseKey: string) {
    localStorage.setItem('madoc_license_key', licenseKey);
    localStorage.setItem('madoc_is_activated', 'true');
    // Save locally validated timestamp
    localStorage.setItem('madoc_last_validated', String(Date.now()));
  }

  /** Étape 4 : Vérification au démarrage de l'application */
  async checkStartupActivation(): Promise<boolean> {
    const isActivated = localStorage.getItem('madoc_is_activated') === 'true';
    const savedKey = localStorage.getItem('madoc_license_key');

    if (!isActivated || !savedKey) {
      return false;
    }

    try {
      const fingerprint = await this.getMachineFingerprint();
      const result = await this.validateLicense(savedKey, fingerprint);
      if (result.valid) {
        this.saveLocalActivation(savedKey); // Refresh timestamp
        return true;
      }
      // If validation explicitly fails (e.g. license expired or revoked)
      localStorage.setItem('madoc_is_activated', 'false');
      return false;
    } catch (e) {
      // Tolérance Hors-Ligne : Si pas d'internet au lancement, on autorise l'accès si activé précédemment,
      // pour éviter de bloquer l'ERP local en cas de panne réseau temporaire.
      console.warn("Keygen server unreachable on startup. Falling back to offline tolerance.", e);
      return isActivated;
    }
  }
}
