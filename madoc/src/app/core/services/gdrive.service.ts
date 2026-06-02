import { Injectable } from '@angular/core';

export interface GDriveBackupFile {
  id: string;
  name: string;
  createdTime: string;
  size?: string;
}

@Injectable({
  providedIn: 'root'
})
export class GDriveService {
  constructor() { }

  /**
   * Exchanges authorization code for Access & Refresh tokens.
   */
  async exchangeAuthCode(
    code: string,
    clientId: string,
    clientSecret: string
  ): Promise<any> {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: 'http://localhost',
        grant_type: 'authorization_code'
      })
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Google OAuth error: ${errText}`);
    }

    return res.json();
  }

  /**
   * Exchanges a refresh token for a fresh access token.
   */
  async refreshAccessToken(
    refreshToken: string,
    clientId: string,
    clientSecret: string
  ): Promise<any> {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token'
      })
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Google Token Refresh error: ${errText}`);
    }

    return res.json();
  }

  /**
   * Fetches the user profile info to display connected email/name.
   */
  async getUserInfo(accessToken: string): Promise<any> {
    const res = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: {
        'Authorization': `Bearer ${accessToken}`
      }
    });

    if (!res.ok) {
      throw new Error(`Failed to fetch Google user profile`);
    }

    return res.json();
  }

  /**
   * Finds or creates the folder named 'MADOC_Backups' on Google Drive.
   */
  async getOrCreateBackupsFolder(accessToken: string): Promise<string> {
    // 1. Search for existing folder
    const searchUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      "name='MADOC_Backups' and mimeType='application/vnd.google-apps.folder' and trashed=false"
    )}`;

    const searchRes = await fetch(searchUrl, {
      headers: {
        'Authorization': `Bearer ${accessToken}`
      }
    });

    if (!searchRes.ok) {
      throw new Error(`Failed to query Google Drive folder`);
    }

    const searchData = await searchRes.json();
    if (searchData.files && searchData.files.length > 0) {
      return searchData.files[0].id;
    }

    // 2. Create folder if not found
    const createRes = await fetch('https://www.googleapis.com/drive/v3/files', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        name: 'MADOC_Backups',
        mimeType: 'application/vnd.google-apps.folder'
      })
    });

    if (!createRes.ok) {
      throw new Error(`Failed to create MADOC_Backups folder on Google Drive`);
    }

    const createData = await createRes.json();
    return createData.id;
  }

  /**
   * Lists all backup files (.madoc) inside the backups folder on Google Drive.
   */
  async listBackups(accessToken: string, folderId: string): Promise<GDriveBackupFile[]> {
    const q = `'${folderId}' in parents and name contains 'madoc_backup_' and trashed=false`;
    const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&orderBy=createdTime desc&fields=files(id,name,createdTime,size)`;

    const res = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${accessToken}`
      }
    });

    if (!res.ok) {
      throw new Error(`Failed to list backup files on Google Drive`);
    }

    const data = await res.json();
    return data.files || [];
  }

  /**
   * Uploads a JSON backup bundle to the backups folder on Google Drive.
   */
  async uploadBackup(
    accessToken: string,
    folderId: string,
    fileName: string,
    backupBundle: any
  ): Promise<any> {
    const metadata = {
      name: fileName,
      mimeType: 'application/json',
      parents: [folderId]
    };

    const fileContent = JSON.stringify(backupBundle);

    const boundary = 'madoc_sync_boundary';
    const delimiter = `\r\n--${boundary}\r\n`;
    const closeDelimiter = `\r\n--${boundary}--`;

    const multipartBody =
      delimiter +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
      JSON.stringify(metadata) +
      delimiter +
      'Content-Type: application/json\r\n\r\n' +
      fileContent +
      closeDelimiter;

    const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`
      },
      body: multipartBody
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Failed to upload backup to Google Drive: ${errText}`);
    }

    return res.json();
  }

  /**
   * Downloads a backup file and returns the backup JSON bundle.
   */
  async downloadBackup(accessToken: string, fileId: string): Promise<any> {
    const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
      headers: {
        'Authorization': `Bearer ${accessToken}`
      }
    });

    if (!res.ok) {
      throw new Error(`Failed to download backup from Google Drive`);
    }

    return res.json();
  }
}
