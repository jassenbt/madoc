mod db;

use db::{
    Account, Contact, DbState, Document, DocumentDetails, DocumentLine, Item, JournalEntry,
    JournalLine, ItemKpis, ContactKpis, VatReport, Expense, ProfitLossReport,
};
use tauri::{command, Manager, State};

// --- Contacts Commands ---

#[command]
fn db_get_contacts(state: State<'_, DbState>) -> Result<Vec<Contact>, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    db::get_contacts(&conn).map_err(|e| e.to_string())
}

#[command]
fn db_create_contact(state: State<'_, DbState>, contact: Contact) -> Result<Contact, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    db::create_contact(&conn, contact).map_err(|e| e.to_string())
}

#[command]
fn db_update_contact(state: State<'_, DbState>, contact: Contact) -> Result<(), String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    db::update_contact(&conn, contact).map_err(|e| e.to_string())
}

#[command]
fn db_delete_contact(state: State<'_, DbState>, id: i64) -> Result<(), String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    db::delete_contact(&conn, id).map_err(|e| e.to_string())
}

// --- Items Commands ---

#[command]
fn db_get_items(state: State<'_, DbState>) -> Result<Vec<Item>, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    db::get_items(&conn).map_err(|e| e.to_string())
}

#[command]
fn db_create_item(state: State<'_, DbState>, item: Item) -> Result<Item, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    db::create_item(&conn, item).map_err(|e| e.to_string())
}

#[command]
fn db_update_item(state: State<'_, DbState>, item: Item) -> Result<(), String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    db::update_item(&conn, item).map_err(|e| e.to_string())
}

#[command]
fn db_delete_item(state: State<'_, DbState>, id: i64) -> Result<(), String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    db::delete_item(&conn, id).map_err(|e| e.to_string())
}

#[command]
fn db_get_item_kpis(state: State<'_, DbState>, id: i64) -> Result<ItemKpis, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    db::get_item_kpis(&conn, id).map_err(|e| e.to_string())
}

#[command]
fn db_get_contact_kpis(state: State<'_, DbState>, id: i64) -> Result<ContactKpis, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    db::get_contact_kpis(&conn, id).map_err(|e| e.to_string())
}

// --- Documents Commands ---

#[command]
fn db_get_documents(
    state: State<'_, DbState>,
    doc_type: Option<String>,
) -> Result<Vec<Document>, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    db::get_documents(&conn, doc_type).map_err(|e| e.to_string())
}

#[command]
fn db_get_document_details(state: State<'_, DbState>, id: i64) -> Result<DocumentDetails, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    db::get_document_details(&conn, id).map_err(|e| e.to_string())
}

#[command]
fn db_create_document(
    state: State<'_, DbState>,
    document: Document,
    lines: Vec<DocumentLine>,
) -> Result<Document, String> {
    let mut conn = state.0.lock().map_err(|e| e.to_string())?;
    db::create_document(&mut conn, document, lines).map_err(|e| e.to_string())
}

#[command]
fn db_update_document_status(
    state: State<'_, DbState>,
    id: i64,
    status: String,
) -> Result<(), String> {
    let mut conn = state.0.lock().map_err(|e| e.to_string())?;
    db::update_document_status(&mut conn, id, status).map_err(|e| e.to_string())
}

#[command]
fn db_update_document(
    state: State<'_, DbState>,
    document: Document,
    lines: Vec<DocumentLine>,
) -> Result<(), String> {
    let mut conn = state.0.lock().map_err(|e| e.to_string())?;
    db::update_document(&mut conn, document, lines).map_err(|e| e.to_string())
}

#[command]
fn db_delete_document(state: State<'_, DbState>, id: i64) -> Result<(), String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    db::delete_document(&conn, id).map_err(|e| e.to_string())
}

// --- Accounts Commands ---

#[command]
fn db_get_accounts(state: State<'_, DbState>) -> Result<Vec<Account>, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    db::get_accounts(&conn).map_err(|e| e.to_string())
}

#[command]
fn db_create_account(state: State<'_, DbState>, account: Account) -> Result<Account, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    db::create_account(&conn, account).map_err(|e| e.to_string())
}

// --- Journal Entries Commands ---

#[command]
fn db_get_journal_entries(state: State<'_, DbState>) -> Result<Vec<JournalEntry>, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    db::get_journal_entries(&conn).map_err(|e| e.to_string())
}

#[command]
fn db_create_journal_entry(
    state: State<'_, DbState>,
    entry: JournalEntry,
    lines: Vec<JournalLine>,
) -> Result<JournalEntry, String> {
    let mut conn = state.0.lock().map_err(|e| e.to_string())?;
    db::create_journal_entry(&mut conn, entry, lines).map_err(|e| e.to_string())
}

// --- VAT Report Command ---

#[command]
fn db_get_vat_report(
    state: State<'_, DbState>,
    from: Option<String>,
    to: Option<String>,
) -> Result<VatReport, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    db::get_vat_report(&conn, from, to).map_err(|e| e.to_string())
}

// --- Expenses Commands ---

#[command]
fn db_get_expenses(state: State<'_, DbState>) -> Result<Vec<Expense>, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    db::get_expenses(&conn).map_err(|e| e.to_string())
}

#[command]
fn db_create_expense(state: State<'_, DbState>, expense: Expense) -> Result<Expense, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    db::create_expense(&conn, expense).map_err(|e| e.to_string())
}

#[command]
fn db_update_expense(state: State<'_, DbState>, expense: Expense) -> Result<(), String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    db::update_expense(&conn, expense).map_err(|e| e.to_string())
}

#[command]
fn db_delete_expense(state: State<'_, DbState>, id: i64) -> Result<(), String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    db::delete_expense(&conn, id).map_err(|e| e.to_string())
}

#[command]
fn db_get_profit_loss_report(
    state: State<'_, DbState>,
    from: Option<String>,
    to: Option<String>,
) -> Result<ProfitLossReport, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    db::get_profit_loss_report(&conn, from, to).map_err(|e| e.to_string())
}

#[command]
fn save_pdf_file(
    app: tauri::AppHandle,
    bytes: Vec<u8>,
    filename: String,
    custom_path: Option<String>,
) -> Result<String, String> {
    let base_dir = if let Some(path) = custom_path {
        if !path.trim().is_empty() {
            std::path::PathBuf::from(path)
        } else {
            app.path()
                .download_dir()
                .map_err(|e| format!("Failed to get downloads folder: {}", e))?
        }
    } else {
        app.path()
            .download_dir()
            .map_err(|e| format!("Failed to get downloads folder: {}", e))?
    };
    let file_path = base_dir.join(&filename);
    std::fs::write(&file_path, &bytes).map_err(|e| format!("Failed to save PDF: {}", e))?;
    Ok(file_path.to_string_lossy().into_owned())
}

#[command]
fn open_pdf_file(app: tauri::AppHandle, bytes: Vec<u8>, filename: String) -> Result<(), String> {
    let temp_dir = app
        .path()
        .temp_dir()
        .map_err(|e| format!("Failed to get temp folder: {}", e))?;
    let file_path = temp_dir.join(&filename);
    std::fs::write(&file_path, &bytes)
        .map_err(|e| format!("Failed to write temporary PDF: {}", e))?;

    #[cfg(desktop)]
    {
        use tauri_plugin_opener::OpenerExt;
        app.opener()
            .open_path(file_path.to_string_lossy().into_owned(), None::<String>)
            .map_err(|e| format!("Failed to open PDF: {}", e))?;
    }
    Ok(())
}

#[command]
fn show_in_folder(path: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        use std::process::Command;
        Command::new("explorer")
            .arg(format!("/select,{}", path))
            .spawn()
            .map_err(|e| format!("Failed to open explorer: {}", e))?;
    }
    #[cfg(target_os = "macos")]
    {
        use std::process::Command;
        Command::new("open")
            .args(&["-R", &path])
            .spawn()
            .map_err(|e| format!("Failed to open finder: {}", e))?;
    }
    #[cfg(target_os = "linux")]
    {
        use std::path::Path;
        use std::process::Command;
        if let Some(parent) = Path::new(&path).parent() {
            Command::new("xdg-open")
                .arg(parent)
                .spawn()
                .map_err(|e| format!("Failed to open file manager: {}", e))?;
        }
    }
    Ok(())
}

#[command]
fn db_export_database(app_handle: tauri::AppHandle) -> Result<Vec<u8>, String> {
    let mut app_dir = app_handle.path().app_local_data_dir().map_err(|e| e.to_string())?;
    app_dir.push("madoc.db");
    std::fs::read(&app_dir).map_err(|e| format!("Impossible de lire la base de données : {}", e))
}

#[command]
fn db_import_database(
    state: State<'_, DbState>,
    app_handle: tauri::AppHandle,
    bytes: Vec<u8>,
) -> Result<(), String> {
    let mut conn_lock = state.0.lock().map_err(|e| e.to_string())?;
    let mut app_dir = app_handle.path().app_local_data_dir().map_err(|e| e.to_string())?;
    app_dir.push("madoc.db");

    // Close database by replacing with dummy in-memory connection
    let dummy_conn = rusqlite::Connection::open_in_memory().map_err(|e| e.to_string())?;
    let old_conn = std::mem::replace(&mut *conn_lock, dummy_conn);
    drop(old_conn); // Explicitly close active file handles

    // Overwrite database file
    std::fs::write(&app_dir, bytes).map_err(|e| format!("Impossible d'écrire la base de données : {}", e))?;

    // Reopen connection
    let new_conn = rusqlite::Connection::open(&app_dir).map_err(|e| e.to_string())?;
    new_conn.execute("PRAGMA foreign_keys = ON;", []).map_err(|e| e.to_string())?;
    *conn_lock = new_conn;

    Ok(())
}

#[command]
fn db_save_backup_file(path: String, bytes: Vec<u8>) -> Result<(), String> {
    std::fs::write(&path, bytes).map_err(|e| format!("Impossible d'enregistrer la sauvegarde : {}", e))
}

#[command]
fn db_read_backup_file(path: String) -> Result<Vec<u8>, String> {
    std::fs::read(&path).map_err(|e| format!("Impossible de lire la sauvegarde : {}", e))
}

#[command]
fn db_delete_backup_file(path: String) -> Result<(), String> {
    std::fs::remove_file(&path).map_err(|e| format!("Impossible de supprimer le fichier de sauvegarde : {}", e))
}


#[derive(serde::Serialize)]
struct AutoBackupFileInfo {
    name: String,
    path: String,
    size: u64,
    modified_time: u64,
}

#[command]
fn db_save_auto_backup(
    app_handle: tauri::AppHandle,
    bytes: Vec<u8>,
    filename: String,
    max_backups: usize,
    custom_path: Option<String>,
) -> Result<String, String> {
    let backup_dir = if let Some(path) = custom_path {
        if !path.trim().is_empty() {
            std::path::PathBuf::from(path)
        } else {
            let mut default_dir = app_handle.path().app_local_data_dir().map_err(|e| e.to_string())?;
            default_dir.push("auto_backups");
            default_dir
        }
    } else {
        let mut default_dir = app_handle.path().app_local_data_dir().map_err(|e| e.to_string())?;
        default_dir.push("auto_backups");
        default_dir
    };
    
    std::fs::create_dir_all(&backup_dir).map_err(|e| format!("Impossible de créer le dossier d'auto-sauvegarde : {}", e))?;
    let file_path = backup_dir.join(&filename);
    
    std::fs::write(&file_path, bytes).map_err(|e| format!("Impossible d'enregistrer la sauvegarde automatique : {}", e))?;
    
    if max_backups > 0 {
        if let Ok(entries) = std::fs::read_dir(&backup_dir) {
            let mut files = entries
                .filter_map(|res| res.ok())
                .filter(|entry| entry.path().is_file())
                .map(|entry| {
                    let path = entry.path();
                    let mtime = entry.metadata().ok()
                        .and_then(|m| m.modified().ok())
                        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                        .map(|d| d.as_secs())
                        .unwrap_or(0);
                    (path, mtime)
                })
                .collect::<Vec<_>>();
                
            files.sort_by_key(|x| x.1); // Oldest first
            
            if files.len() > max_backups {
                let to_delete = files.len() - max_backups;
                for i in 0..to_delete {
                    let _ = std::fs::remove_file(&files[i].0);
                }
            }
        }
    }
    
    Ok(file_path.to_string_lossy().into_owned())
}

#[command]
fn db_list_auto_backups(
    app_handle: tauri::AppHandle,
    custom_path: Option<String>,
) -> Result<Vec<AutoBackupFileInfo>, String> {
    let backup_dir = if let Some(path) = custom_path {
        if !path.trim().is_empty() {
            std::path::PathBuf::from(path)
        } else {
            let mut default_dir = app_handle.path().app_local_data_dir().map_err(|e| e.to_string())?;
            default_dir.push("auto_backups");
            default_dir
        }
    } else {
        let mut default_dir = app_handle.path().app_local_data_dir().map_err(|e| e.to_string())?;
        default_dir.push("auto_backups");
        default_dir
    };
    
    if !backup_dir.exists() {
        return Ok(Vec::new());
    }
    
    let mut files = Vec::new();
    if let Ok(entries) = std::fs::read_dir(&backup_dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_file() && path.extension().map_or(false, |ext| ext == "madoc") {
                let name = entry.file_name().to_string_lossy().into_owned();
                if let Ok(metadata) = entry.metadata() {
                    let size = metadata.len();
                    let modified_time = metadata.modified().ok()
                        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                        .map(|d| d.as_secs())
                        .unwrap_or(0);
                    files.push(AutoBackupFileInfo {
                        name,
                        path: path.to_string_lossy().into_owned(),
                        size,
                        modified_time,
                    });
                }
            }
        }
    }
    
    files.sort_by(|a, b| b.modified_time.cmp(&a.modified_time)); // Newest first
    Ok(files)
}

#[command]
fn log_js(message: String) {
    println!("[JS LOG] {}", message);
}

use sha2::{Sha256, Digest};

#[command]
fn get_machine_fingerprint() -> Result<String, String> {
    let uid = machine_uid::get().map_err(|e| format!("Impossible de lire l'identifiant matériel : {}", e))?;
    let mut hasher = Sha256::new();
    hasher.update(uid.as_bytes());
    let hash = hasher.finalize();
    Ok(format!("{:x}", hash))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            // Initialize Database Connection
            let conn = db::init_db(app.handle())?;
            app.manage(DbState(std::sync::Mutex::new(conn)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            db_get_contacts,
            db_create_contact,
            db_update_contact,
            db_delete_contact,
            db_get_items,
            db_create_item,
            db_update_item,
            db_delete_item,
            db_get_item_kpis,
            db_get_contact_kpis,
            db_get_documents,
            db_get_document_details,
            db_create_document,
            db_update_document_status,
            db_update_document,
            db_delete_document,
            db_get_accounts,
            db_create_account,
            db_get_journal_entries,
            db_create_journal_entry,
            db_get_vat_report,
            db_get_expenses,
            db_create_expense,
            db_update_expense,
            db_delete_expense,
            db_get_profit_loss_report,
            db_export_database,
            db_import_database,
            db_save_backup_file,
            db_read_backup_file,
            db_delete_backup_file,
            db_save_auto_backup,
            db_list_auto_backups,
            save_pdf_file,
            open_pdf_file,
            show_in_folder,
            log_js,
            get_machine_fingerprint,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

