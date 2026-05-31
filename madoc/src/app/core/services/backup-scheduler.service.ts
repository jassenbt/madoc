import { Injectable } from '@angular/core';
import { DbService } from './db.service';
import { GDriveService } from './gdrive.service';
import { ToastService } from './toast.service';

@Injectable({
  providedIn: 'root'
})
export class BackupSchedulerService {
  private sessionBackupDone = false;
  private checkIntervalId: any = null;

  constructor(
    private dbService: DbService,
    private gdriveService: GDriveService,
    private toastService: ToastService
  ) {}

  /**
   * Initializes the backup scheduler. Call this on application startup.
   */
  initScheduler() {
    // 1. Run startup check immediately
    this.checkAndRunBackup();

    // 2. Set up interval checking (every 15 minutes)
    if (this.checkIntervalId) {
      clearInterval(this.checkIntervalId);
    }
    this.checkIntervalId = setInterval(() => {
      this.checkAndRunBackup();
    }, 15 * 60 * 1000); // 15 minutes
  }

  /**
   * Evaluates configuration and triggers background backup if criteria are met.
   */
  async checkAndRunBackup() {
    const isEnabled = localStorage.getItem('madoc_backup_auto_enabled') === 'true';
    if (!isEnabled) {
      return;
    }

    const interval = localStorage.getItem('madoc_backup_auto_interval') || 'daily';
    const target = localStorage.getItem('madoc_backup_auto_target') || 'local';
    const lastBackupTimeStr = localStorage.getItem('madoc_backup_last_time');

    let shouldBackup = false;

    if (interval === 'startup') {
      if (!this.sessionBackupDone) {
        shouldBackup = true;
        this.sessionBackupDone = true;
      }
    } else {
      if (!lastBackupTimeStr) {
        // Never backed up before, trigger now
        shouldBackup = true;
      } else {
        const lastTime = new Date(lastBackupTimeStr).getTime();
        const now = Date.now();
        const diffMs = now - lastTime;

        if (interval === 'hourly' && diffMs >= 60 * 60 * 1000) {
          shouldBackup = true;
        } else if (interval === 'daily' && diffMs >= 24 * 60 * 60 * 1000) {
          shouldBackup = true;
        } else if (interval === 'weekly' && diffMs >= 7 * 24 * 60 * 60 * 1000) {
          shouldBackup = true;
        }
      }
    }

    if (shouldBackup) {
      try {
        console.log('[BackupScheduler] Triggering automatic backup...');
        await this.performAutoBackup(target);
      } catch (err) {
        console.error('[BackupScheduler] Error running automatic backup:', err);
      }
    }
  }

  /**
   * Executes the silent backup process locally and/or to Google Drive.
   */
  private async performAutoBackup(target: string) {
    // 1. Export database bytes
    const dbBytes = await this.dbService.exportDatabase();

    // 2. Scan localStorage for settings
    const settingsKeys = [
      'madoc_company_settings',
      'madoc_print_settings',
      'madoc_print_options',
      'madoc_document_metadata_settings',
      'madoc_gdrive_connected',
      'madoc_gdrive_email',
      'madoc_gdrive_refresh_token',
      'madoc_gdrive_client_id',
      'madoc_gdrive_client_secret',
      'madoc_backup_auto_enabled',
      'madoc_backup_auto_interval',
      'madoc_backup_auto_target',
      'madoc_backup_max_retention'
    ];

    const settings: { [key: string]: string | null } = {};
    for (const key of settingsKeys) {
      settings[key] = localStorage.getItem(key);
    }

    // Capture dynamic meta document values and attachment files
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

    // Format current date-time for auto backup filename
    const now = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    const filename = `madoc_auto_backup_${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}.madoc`;

    let localSuccess = false;
    let driveSuccess = false;

    // --- Save Locally Silently ---
    if (target === 'local' || target === 'both') {
      try {
        const maxRetentionStr = localStorage.getItem('madoc_backup_max_retention') || '10';
        const maxRetention = parseInt(maxRetentionStr, 10) || 10;
        const customPath = localStorage.getItem('madoc_backup_path') || undefined;

        const bundleString = JSON.stringify(backupBundle);
        const encoder = new TextEncoder();
        const bytesArray = Array.from(encoder.encode(bundleString));

        await this.dbService.saveAutoBackup(bytesArray, filename, maxRetention, customPath);
        localSuccess = true;
      } catch (e) {
        console.error('[BackupScheduler] Silent local auto backup failed:', e);
      }
    }

    // --- Save to Google Drive ---
    const isGDriveConnected = localStorage.getItem('madoc_gdrive_connected') === 'true';
    if ((target === 'gdrive' || target === 'both') && isGDriveConnected) {
      try {
        const clientId = localStorage.getItem('madoc_gdrive_client_id') || '';
        const clientSecret = localStorage.getItem('madoc_gdrive_client_secret') || '';
        const refreshToken = localStorage.getItem('madoc_gdrive_refresh_token');

        if (refreshToken && clientId && clientSecret) {
          const refreshData = await this.gdriveService.refreshAccessToken(refreshToken, clientId, clientSecret);
          const accessToken = refreshData.access_token;
          const folderId = await this.gdriveService.getOrCreateBackupsFolder(accessToken);
          
          await this.gdriveService.uploadBackup(accessToken, folderId, filename, backupBundle);
          driveSuccess = true;
        }
      } catch (e) {
        console.error('[BackupScheduler] Google Drive auto backup failed:', e);
      }
    }

    // --- Notification & State Update ---
    if (localSuccess || driveSuccess) {
      localStorage.setItem('madoc_backup_last_time', new Date().toISOString());
      
      let message = 'Sauvegarde automatique effectuée avec succès : ';
      if (localSuccess && driveSuccess) message += 'Local & Google Drive ☁';
      else if (localSuccess) message += 'Dossier Local 💾';
      else message += 'Google Drive ☁';

      this.toastService.info(message);
    } else {
      if (target === 'gdrive' && !isGDriveConnected) {
        // Silently do nothing if they chose GDrive but disconnected it
      } else {
        this.toastService.warning('La sauvegarde automatique planifiée a échoué.');
      }
    }
  }
}
