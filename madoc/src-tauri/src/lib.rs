mod db;

use db::{
    Account, Contact, DbState, Document, DocumentDetails, DocumentLine, Item, JournalEntry,
    JournalLine,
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
fn db_get_document_details(
    state: State<'_, DbState>,
    id: i64,
) -> Result<DocumentDetails, String> {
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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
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
            db_get_documents,
            db_get_document_details,
            db_create_document,
            db_update_document_status,
            db_delete_document,
            db_get_accounts,
            db_create_account,
            db_get_journal_entries,
            db_create_journal_entry,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
