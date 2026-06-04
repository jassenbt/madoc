use rusqlite::{params, Connection, Result};
use serde::{Deserialize, Serialize};
use tauri::Manager;

pub struct DbState(pub std::sync::Mutex<Connection>);

// --- Data Structs ---

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Contact {
    pub id: Option<i64>,
    pub name: String,
    pub r#type: String, // 'client' or 'supplier'
    pub tax_id: Option<String>,
    pub email: Option<String>,
    pub address: Option<String>,
    pub ice: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Item {
    pub id: Option<i64>,
    pub sku: String,
    pub description: Option<String>,
    pub price: f64,
    pub tax_rate_id: Option<String>,
    pub r#type: String, // 'good' or 'service'
    pub unit: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Document {
    pub id: Option<i64>,
    pub r#type: String, // 'quote', 'invoice', 'bl'
    pub contact_id: i64,
    pub contact_name: Option<String>, // Join helper
    pub issue_date: String,
    pub due_date: Option<String>,
    pub status: String,
    pub total_amount: f64,
    pub is_avoir: Option<i32>,
    pub corrected_invoice_ref: Option<String>,
    pub devis_ref: Option<String>,
    pub bc_ref: Option<String>,
    pub bl_ref: Option<String>,
    pub doc_number: Option<String>, // Generated & persisted by backend
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DocumentLine {
    pub id: Option<i64>,
    pub document_id: Option<i64>,
    pub item_id: i64,
    pub item_sku: Option<String>,         // Join helper
    pub item_description: Option<String>, // Join helper
    pub description: Option<String>,      // Custom line description
    pub quantity: f64,
    pub unit_price: f64,
    pub discount: f64,
    pub tax_amount: f64,
    pub unit: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DocumentDetails {
    pub document: Document,
    pub lines: Vec<DocumentLine>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Account {
    pub id: Option<i64>,
    pub code: String,
    pub name: String,
    pub r#type: String, // 'asset', 'liability', 'revenue', 'expense'
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct JournalEntry {
    pub id: Option<i64>,
    pub date: String,
    pub description: Option<String>,
    pub reference_document_id: Option<i64>,
    pub lines: Option<Vec<JournalLine>>, // Included in detail queries
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct JournalLine {
    pub id: Option<i64>,
    pub journal_entry_id: Option<i64>,
    pub account_id: i64,
    pub account_code: Option<String>, // Join helper
    pub account_name: Option<String>, // Join helper
    pub debit_amount: f64,
    pub credit_amount: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ItemKpis {
    pub total_revenue: f64,
    pub total_quantity_sold: f64,
    pub last_sale_date: Option<String>,
    pub last_sale_amount: f64,
    pub last_sale_customer: Option<String>,
    pub sales_trend: Vec<SalesTrendPoint>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SalesTrendPoint {
    pub date: String,
    pub revenue: f64,
    pub quantity: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ContactKpis {
    pub total_billed: f64,
    pub total_unpaid: f64,
    pub document_count: i64,
    pub quote_count: i64,
    pub last_doc_date: Option<String>,
    pub last_doc_amount: f64,
    pub last_doc_type: Option<String>,
    pub billing_trend: Vec<ContactTrendPoint>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ContactTrendPoint {
    pub date: String,
    pub amount: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VatPeriodEntry {
    pub month: String,
    pub tva_collected: f64,
    pub tva_deductible: f64,
    pub tva_net: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VatReport {
    pub period_from: Option<String>,
    pub period_to: Option<String>,
    pub tva_collected: f64,
    pub tva_deductible: f64,
    pub tva_net: f64,
    pub monthly_breakdown: Vec<VatPeriodEntry>,
    pub invoice_count: i64,
    pub bill_count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Expense {
    pub id: Option<i64>,
    pub date: String,
    pub description: String,
    pub category: String,
    pub amount: f64,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProfitLossReport {
    pub total_revenue: f64,
    pub total_cogs: f64,
    pub total_expenses: f64,
    pub gross_profit: f64,
    pub net_profit: f64,
}

// --- Database Initialization and Schema ---

pub fn init_db(
    app_handle: &tauri::AppHandle,
) -> std::result::Result<Connection, Box<dyn std::error::Error>> {
    // Resolve app data directory
    let mut app_dir = app_handle.path().app_local_data_dir()?;

    // Ensure directory exists
    std::fs::create_dir_all(&app_dir)?;

    // Database file path
    app_dir.push("madoc.db");

    let conn = Connection::open(&app_dir)?;

    // Enable Foreign Keys
    conn.execute("PRAGMA foreign_keys = ON;", [])?;

    // Create Tables
    conn.execute(
        "CREATE TABLE IF NOT EXISTS contacts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            type TEXT NOT NULL CHECK(type IN ('client', 'supplier')),
            tax_id TEXT,
            email TEXT,
            address TEXT
        );",
        [],
    )?;

    conn.execute(
        "CREATE TABLE IF NOT EXISTS items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            sku TEXT NOT NULL UNIQUE,
            description TEXT,
            price REAL NOT NULL,
            tax_rate_id TEXT,
            type TEXT NOT NULL CHECK(type IN ('good', 'service')),
            unit TEXT
        );",
        [],
    )?;

    conn.execute(
        "CREATE TABLE IF NOT EXISTS documents (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            type TEXT NOT NULL CHECK(type IN ('quote', 'invoice', 'bl', 'purchase_order', 'receipt', 'bill', 'bc')),
            contact_id INTEGER NOT NULL,
            issue_date TEXT NOT NULL,
            due_date TEXT,
            status TEXT NOT NULL,
            total_amount REAL NOT NULL DEFAULT 0.0,
            is_avoir INTEGER DEFAULT 0,
            corrected_invoice_ref TEXT,
            devis_ref TEXT,
            bc_ref TEXT,
            bl_ref TEXT,
            doc_number TEXT,
            FOREIGN KEY(contact_id) REFERENCES contacts(id)
        );",
        [],
    )?;

    conn.execute(
        "CREATE TABLE IF NOT EXISTS document_lines (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            document_id INTEGER NOT NULL,
            item_id INTEGER NOT NULL,
            description TEXT,
            quantity REAL NOT NULL,
            unit_price REAL NOT NULL,
            discount REAL NOT NULL DEFAULT 0.0,
            tax_amount REAL NOT NULL DEFAULT 0.0,
            unit TEXT,
            FOREIGN KEY(document_id) REFERENCES documents(id) ON DELETE CASCADE,
            FOREIGN KEY(item_id) REFERENCES items(id)
        );",
        [],
    )?;

    conn.execute(
        "CREATE TABLE IF NOT EXISTS accounts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            code TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL,
            type TEXT NOT NULL CHECK(type IN ('asset', 'liability', 'revenue', 'expense'))
        );",
        [],
    )?;

    conn.execute(
        "CREATE TABLE IF NOT EXISTS journal_entries (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            date TEXT NOT NULL,
            description TEXT,
            reference_document_id INTEGER,
            FOREIGN KEY(reference_document_id) REFERENCES documents(id) ON DELETE SET NULL
        );",
        [],
    )?;

    conn.execute(
        "CREATE TABLE IF NOT EXISTS journal_lines (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            journal_entry_id INTEGER NOT NULL,
            account_id INTEGER NOT NULL,
            debit_amount REAL NOT NULL DEFAULT 0.0,
            credit_amount REAL NOT NULL DEFAULT 0.0,
            FOREIGN KEY(journal_entry_id) REFERENCES journal_entries(id) ON DELETE CASCADE,
            FOREIGN KEY(account_id) REFERENCES accounts(id)
        );",
        [],
    )?;

    conn.execute(
        "CREATE TABLE IF NOT EXISTS expenses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            date TEXT NOT NULL,
            description TEXT NOT NULL,
            category TEXT NOT NULL DEFAULT 'other',
            amount REAL NOT NULL DEFAULT 0.0,
            notes TEXT
        );",
        [],
    )?;

    // Run migration to add description column if it doesn't exist
    let has_desc_col: bool = conn
        .query_row(
            "SELECT COUNT(*) FROM pragma_table_info('document_lines') WHERE name='description'",
            [],
            |r| r.get(0),
        )
        .unwrap_or(0)
        > 0;
    if !has_desc_col {
        let _ = conn.execute(
            "ALTER TABLE document_lines ADD COLUMN description TEXT;",
            [],
        );
    }

    // Run migration to add unit column to items if it doesn't exist
    let has_items_unit_col: bool = conn
        .query_row(
            "SELECT COUNT(*) FROM pragma_table_info('items') WHERE name='unit'",
            [],
            |r| r.get(0),
        )
        .unwrap_or(0)
        > 0;
    if !has_items_unit_col {
        let _ = conn.execute("ALTER TABLE items ADD COLUMN unit TEXT;", []);
    }

    // Run migration to add unit column to document_lines if it doesn't exist
    let has_lines_unit_col: bool = conn
        .query_row(
            "SELECT COUNT(*) FROM pragma_table_info('document_lines') WHERE name='unit'",
            [],
            |r| r.get(0),
        )
        .unwrap_or(0)
        > 0;
    if !has_lines_unit_col {
        let _ = conn.execute("ALTER TABLE document_lines ADD COLUMN unit TEXT;", []);
    }

    // Run migrations to add ice column to contacts
    let has_ice_col: bool = conn
        .query_row(
            "SELECT COUNT(*) FROM pragma_table_info('contacts') WHERE name='ice'",
            [],
            |r| r.get(0),
        )
        .unwrap_or(0)
        > 0;
    if !has_ice_col {
        let _ = conn.execute("ALTER TABLE contacts ADD COLUMN ice TEXT;", []);
    }

    // Run migrations to add columns to documents
    let has_is_avoir_col: bool = conn
        .query_row(
            "SELECT COUNT(*) FROM pragma_table_info('documents') WHERE name='is_avoir'",
            [],
            |r| r.get(0),
        )
        .unwrap_or(0)
        > 0;
    if !has_is_avoir_col {
        let _ = conn.execute(
            "ALTER TABLE documents ADD COLUMN is_avoir INTEGER DEFAULT 0;",
            [],
        );
    }

    let has_corr_ref_col: bool = conn.query_row(
        "SELECT COUNT(*) FROM pragma_table_info('documents') WHERE name='corrected_invoice_ref'",
        [],
        |r| r.get(0),
    ).unwrap_or(0) > 0;
    if !has_corr_ref_col {
        let _ = conn.execute(
            "ALTER TABLE documents ADD COLUMN corrected_invoice_ref TEXT;",
            [],
        );
    }

    let has_devis_ref_col: bool = conn
        .query_row(
            "SELECT COUNT(*) FROM pragma_table_info('documents') WHERE name='devis_ref'",
            [],
            |r| r.get(0),
        )
        .unwrap_or(0)
        > 0;
    if !has_devis_ref_col {
        let _ = conn.execute("ALTER TABLE documents ADD COLUMN devis_ref TEXT;", []);
    }

    let has_bc_ref_col: bool = conn
        .query_row(
            "SELECT COUNT(*) FROM pragma_table_info('documents') WHERE name='bc_ref'",
            [],
            |r| r.get(0),
        )
        .unwrap_or(0)
        > 0;
    if !has_bc_ref_col {
        let _ = conn.execute("ALTER TABLE documents ADD COLUMN bc_ref TEXT;", []);
    }

    let has_bl_ref_col: bool = conn
        .query_row(
            "SELECT COUNT(*) FROM pragma_table_info('documents') WHERE name='bl_ref'",
            [],
            |r| r.get(0),
        )
        .unwrap_or(0)
        > 0;
    if !has_bl_ref_col {
        let _ = conn.execute("ALTER TABLE documents ADD COLUMN bl_ref TEXT;", []);
    }

    // Migration: add doc_number column if missing
    let has_doc_number_col: bool = conn
        .query_row(
            "SELECT COUNT(*) FROM pragma_table_info('documents') WHERE name='doc_number'",
            [],
            |r| r.get(0),
        )
        .unwrap_or(0)
        > 0;
    if !has_doc_number_col {
        let _ = conn.execute("ALTER TABLE documents ADD COLUMN doc_number TEXT;", []);
        // Backfill: assign doc_number to all existing non-draft documents in id order
        // We load them per type/subtype and assign sequential numbers
        let _ = backfill_doc_numbers(&conn);
    }

    // Run migration to support new document types in check constraint
    let sql: String = conn
        .query_row(
            "SELECT sql FROM sqlite_master WHERE type='table' AND name='documents'",
            [],
            |r| r.get(0),
        )
        .unwrap_or_default();
    if !sql.is_empty() && (!sql.contains("purchase_order") || !sql.contains("'bc'")) {
        // Run migration to recreate documents table with updated check constraint including 'bc'
        let migration_steps = [
            "PRAGMA foreign_keys = OFF;",
            "ALTER TABLE documents RENAME TO documents_old;",
            "CREATE TABLE documents (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                type TEXT NOT NULL CHECK(type IN ('quote', 'invoice', 'bl', 'purchase_order', 'receipt', 'bill', 'bc')),
                contact_id INTEGER NOT NULL,
                issue_date TEXT NOT NULL,
                due_date TEXT,
                status TEXT NOT NULL,
                total_amount REAL NOT NULL DEFAULT 0.0,
                is_avoir INTEGER DEFAULT 0,
                corrected_invoice_ref TEXT,
                devis_ref TEXT,
                bc_ref TEXT,
                bl_ref TEXT,
                doc_number TEXT,
                FOREIGN KEY(contact_id) REFERENCES contacts(id)
            );",
            "INSERT INTO documents (id, type, contact_id, issue_date, due_date, status, total_amount, is_avoir, corrected_invoice_ref, devis_ref, bc_ref, bl_ref, doc_number)
             SELECT id, type, contact_id, issue_date, due_date, status, total_amount, is_avoir, corrected_invoice_ref, devis_ref, bc_ref, bl_ref, doc_number FROM documents_old;",
            "DROP TABLE documents_old;",
            "PRAGMA foreign_keys = ON;",
        ];
        for step in &migration_steps {
            let _ = conn.execute(step, []);
        }
    }

    // Run migration to fix document_lines referencing documents_old
    let dl_sql: String = conn
        .query_row(
            "SELECT sql FROM sqlite_master WHERE type='table' AND name='document_lines'",
            [],
            |r| r.get(0),
        )
        .unwrap_or_default();
    if dl_sql.contains("documents_old") {
        let migration_steps = [
            "PRAGMA foreign_keys = OFF;",
            "CREATE TABLE document_lines_new (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                document_id INTEGER NOT NULL,
                item_id INTEGER NOT NULL,
                description TEXT,
                quantity REAL NOT NULL,
                unit_price REAL NOT NULL,
                discount REAL NOT NULL DEFAULT 0.0,
                tax_amount REAL NOT NULL DEFAULT 0.0,
                FOREIGN KEY(document_id) REFERENCES documents(id) ON DELETE CASCADE,
                FOREIGN KEY(item_id) REFERENCES items(id)
            );",
            "INSERT INTO document_lines_new (id, document_id, item_id, description, quantity, unit_price, discount, tax_amount)
             SELECT id, document_id, item_id, description, quantity, unit_price, discount, tax_amount FROM document_lines;",
            "DROP TABLE document_lines;",
            "ALTER TABLE document_lines_new RENAME TO document_lines;",
            "PRAGMA foreign_keys = ON;",
        ];
        for step in &migration_steps {
            let _ = conn.execute(step, []);
        }
    }

    // Run migration to fix journal_entries referencing documents_old
    let je_sql: String = conn
        .query_row(
            "SELECT sql FROM sqlite_master WHERE type='table' AND name='journal_entries'",
            [],
            |r| r.get(0),
        )
        .unwrap_or_default();
    if je_sql.contains("documents_old") {
        let migration_steps = [
            "PRAGMA foreign_keys = OFF;",
            "CREATE TABLE journal_entries_new (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                date TEXT NOT NULL,
                description TEXT,
                reference_document_id INTEGER,
                FOREIGN KEY(reference_document_id) REFERENCES documents(id) ON DELETE SET NULL
            );",
            "INSERT INTO journal_entries_new (id, date, description, reference_document_id)
             SELECT id, date, description, reference_document_id FROM journal_entries;",
            "DROP TABLE journal_entries;",
            "ALTER TABLE journal_entries_new RENAME TO journal_entries;",
            "PRAGMA foreign_keys = ON;",
        ];
        for step in &migration_steps {
            let _ = conn.execute(step, []);
        }
    }

    // Seed data if database is empty
    let count: i64 = conn.query_row("SELECT COUNT(*) FROM accounts", [], |r| r.get(0))?;
    if count == 0 {
        seed_database(&conn)?;
    }

    Ok(conn)
}

fn seed_database(conn: &Connection) -> Result<()> {
    // 1. Seed Accounts
    let seed_accounts = vec![
        ("3421", "Clients", "asset"),
        ("4411", "Fournisseurs", "liability"),
        ("5141", "Banque", "asset"),
        ("7111", "Vente de marchandises", "revenue"),
        ("6111", "Achat de marchandises", "expense"),
        ("4455", "Etat - TVA facturée", "liability"),
        ("4456", "Etat - TVA récupérable", "liability"),
    ];
    for (code, name, r#type) in seed_accounts {
        conn.execute(
            "INSERT INTO accounts (code, name, type) VALUES (?, ?, ?)",
            params![code, name, r#type],
        )?;
    }

   

    // 5. Seed accounting logs (Journal entries) for Document 1 & 2
    // Document 1 (Invoice 1, total 14400.0, subtotal 12000.0, tax 2400.0)
    // Account 3421 (Client) Debit 14400
    // Account 7111 (Vente) Credit 12000
    // Account 4455 (TVA facturée) Credit 2400
    conn.execute(
        "INSERT INTO journal_entries (id, date, description, reference_document_id) VALUES (1, '2026-05-18', 'Facturation Atlas Commerce SARL - Invoice #1', 1)",
        [],
    )?;
    conn.execute(
        "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (1, 1, 14400.0, 0.0)", // Client Debit
        [],
    )?;
    conn.execute(
        "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (1, 4, 0.0, 12000.0)", // Vente Credit
        [],
    )?;
    conn.execute(
        "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (1, 6, 0.0, 2400.0)", // TVA Credit
        [],
    )?;

    // Invoice 1 is Paid, so add Payment Journal Entry
    // Account 5141 (Banque) Debit 14400
    // Account 3421 (Client) Credit 14400
    conn.execute(
        "INSERT INTO journal_entries (id, date, description, reference_document_id) VALUES (2, '2026-05-18', 'Règlement Facture #1 - Atlas Commerce SARL', 1)",
        [],
    )?;
    conn.execute(
        "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (2, 3, 14400.0, 0.0)", // Banque Debit
        [],
    )?;
    conn.execute(
        "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (2, 1, 0.0, 14400.0)", // Client Credit
        [],
    )?;

    // Document 2 (Invoice 2, total 540.0, subtotal 450.0, tax 90.0) - Pending
    // Account 3421 (Client) Debit 540
    // Account 7111 (Vente) Credit 450
    // Account 4455 (TVA facturée) Credit 90
    conn.execute(
        "INSERT INTO journal_entries (id, date, description, reference_document_id) VALUES (3, '2026-05-19', 'Facturation Global Logistics - Invoice #2', 2)",
        [],
    )?;
    conn.execute(
        "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (3, 1, 540.0, 0.0)",
        [],
    )?;
    conn.execute(
        "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (3, 4, 0.0, 450.0)",
        [],
    )?;
    conn.execute(
        "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (3, 6, 0.0, 90.0)",
        [],
    )?;

    Ok(())
}

// --- Document Number Generation ---

/// Generate a document number for a new document.
/// Called inside a transaction — `conn` is the transaction object.
/// The year is extracted from `issue_date` (format: "YYYY-MM-DD").
/// The sequence number is COUNT of existing non-draft docs of the same type+subtype + 1.
pub fn generate_doc_number(
    conn: &rusqlite::Connection,
    doc_type: &str,
    is_avoir: i32,
    issue_date: &str,
) -> String {
    // Extract year from issue_date (first 4 chars)
    let year: &str = if issue_date.len() >= 4 { &issue_date[..4] } else { "0000" };

    // Count existing non-draft docs of the same type & subtype to get next sequence number.
    // We count docs WHERE doc_number IS NOT NULL (already assigned) to be safe.
    let seq_count: i64 = if doc_type == "invoice" {
        conn.query_row(
            "SELECT COUNT(*) FROM documents WHERE type = 'invoice' AND is_avoir = ? AND status != 'draft' AND doc_number IS NOT NULL",
            rusqlite::params![is_avoir],
            |r| r.get(0),
        )
        .unwrap_or(0)
    } else {
        conn.query_row(
            "SELECT COUNT(*) FROM documents WHERE type = ? AND status != 'draft' AND doc_number IS NOT NULL",
            rusqlite::params![doc_type],
            |r| r.get(0),
        )
        .unwrap_or(0)
    };

    let next_seq = seq_count + 1;

    match doc_type {
        "invoice" if is_avoir == 1 => format!("AV-{}-{:04}", year, next_seq),
        "invoice"                  => format!("FA-{}-{:04}", year, next_seq),
        "quote"                    => format!("DEV-{}-{:03}", year, next_seq),
        "bl"                       => format!("BL-{}-{:03}", year, next_seq),
        "bc"                       => format!("BC-{}-{:03}", year, next_seq),
        "purchase_order"           => format!("BC-ACH-{}-{:03}", year, next_seq),
        "receipt"                  => format!("BR-{}-{:03}", year, next_seq),
        "bill"                     => format!("FAC-ACH-{}-{:03}", year, next_seq),
        _                          => format!("DOC-{}-{:03}", year, next_seq),
    }
}

/// Backfill doc_number for all existing non-draft documents that have NULL doc_number.
/// Called once during migration.
fn backfill_doc_numbers(conn: &rusqlite::Connection) -> rusqlite::Result<()> {
    // Process each type+subtype group in id order and assign sequential numbers.
    // Groups: invoice+normal, invoice+avoir, quote, bl, bc, purchase_order, receipt, bill
    let groups: &[(&str, i32)] = &[
        ("invoice", 0),
        ("invoice", 1),
        ("quote",   0),
        ("bl",      0),
        ("bc",      0),
        ("purchase_order", 0),
        ("receipt", 0),
        ("bill",    0),
    ];

    for (doc_type, is_avoir) in groups {
        let mut stmt = if *doc_type == "invoice" {
            conn.prepare(
                "SELECT id, issue_date FROM documents WHERE type = 'invoice' AND is_avoir = ? AND status != 'draft' AND doc_number IS NULL ORDER BY id ASC"
            )?
        } else {
            conn.prepare(
                "SELECT id, issue_date FROM documents WHERE type = ? AND status != 'draft' AND doc_number IS NULL ORDER BY id ASC"
            )?
        };

        // Determine starting sequence: count already-numbered docs of this group
        let already_numbered: i64 = if *doc_type == "invoice" {
            conn.query_row(
                "SELECT COUNT(*) FROM documents WHERE type = 'invoice' AND is_avoir = ? AND doc_number IS NOT NULL",
                rusqlite::params![is_avoir],
                |r| r.get(0),
            )
            .unwrap_or(0)
        } else {
            conn.query_row(
                "SELECT COUNT(*) FROM documents WHERE type = ? AND doc_number IS NOT NULL",
                rusqlite::params![doc_type],
                |r| r.get(0),
            )
            .unwrap_or(0)
        };

        let rows: Vec<(i64, String)> = if *doc_type == "invoice" {
            stmt.query_map(rusqlite::params![is_avoir], |row| {
                Ok((row.get::<_, i64>(0)?, row.get::<_, String>(1)?))
            })
            .unwrap()
            .filter_map(|r| r.ok())
            .collect()
        } else {
            stmt.query_map(rusqlite::params![doc_type], |row| {
                Ok((row.get::<_, i64>(0)?, row.get::<_, String>(1)?))
            })
            .unwrap()
            .filter_map(|r| r.ok())
            .collect()
        };

        for (i, (id, issue_date)) in rows.iter().enumerate() {
            let seq = already_numbered + i as i64 + 1;
            let year: &str = if issue_date.len() >= 4 { &issue_date[..4] } else { "0000" };
            let doc_num = match *doc_type {
                "invoice" if *is_avoir == 1 => format!("AV-{}-{:04}", year, seq),
                "invoice"                   => format!("FA-{}-{:04}", year, seq),
                "quote"                     => format!("DEV-{}-{:03}", year, seq),
                "bl"                        => format!("BL-{}-{:03}", year, seq),
                "bc"                        => format!("BC-{}-{:03}", year, seq),
                "purchase_order"            => format!("BC-ACH-{}-{:03}", year, seq),
                "receipt"                   => format!("BR-{}-{:03}", year, seq),
                "bill"                      => format!("FAC-ACH-{}-{:03}", year, seq),
                _                           => format!("DOC-{}-{:03}", year, seq),
            };
            let _ = conn.execute(
                "UPDATE documents SET doc_number = ? WHERE id = ?",
                rusqlite::params![doc_num, id],
            );
        }
    }
    Ok(())
}

// --- CRUD Database Operations ---

// Contacts
pub fn get_contacts(conn: &Connection) -> Result<Vec<Contact>> {
    let mut stmt = conn.prepare(
        "SELECT id, name, type, tax_id, email, address, ice FROM contacts ORDER BY name ASC",
    )?;
    let contact_iter = stmt.query_map([], |row| {
        Ok(Contact {
            id: Some(row.get(0)?),
            name: row.get(1)?,
            r#type: row.get(2)?,
            tax_id: row.get(3)?,
            email: row.get(4)?,
            address: row.get(5)?,
            ice: row.get(6)?,
        })
    })?;
    let mut list = Vec::new();
    for contact in contact_iter {
        list.push(contact?);
    }
    Ok(list)
}

pub fn create_contact(conn: &Connection, c: Contact) -> Result<Contact> {
    conn.execute(
        "INSERT INTO contacts (name, type, tax_id, email, address, ice) VALUES (?, ?, ?, ?, ?, ?)",
        params![c.name, c.r#type, c.tax_id, c.email, c.address, c.ice],
    )?;
    let id = conn.last_insert_rowid();
    Ok(Contact { id: Some(id), ..c })
}

pub fn update_contact(conn: &Connection, c: Contact) -> Result<()> {
    conn.execute(
        "UPDATE contacts SET name = ?, type = ?, tax_id = ?, email = ?, address = ?, ice = ? WHERE id = ?",
        params![c.name, c.r#type, c.tax_id, c.email, c.address, c.ice, c.id],
    )?;
    Ok(())
}

pub fn delete_contact(conn: &Connection, id: i64) -> Result<()> {
    conn.execute("DELETE FROM contacts WHERE id = ?", params![id])?;
    Ok(())
}

// Items
pub fn get_items(conn: &Connection) -> Result<Vec<Item>> {
    let mut stmt = conn.prepare(
        "SELECT id, sku, description, price, tax_rate_id, type, unit FROM items ORDER BY sku ASC",
    )?;
    let item_iter = stmt.query_map([], |row| {
        Ok(Item {
            id: Some(row.get(0)?),
            sku: row.get(1)?,
            description: row.get(2)?,
            price: row.get(3)?,
            tax_rate_id: row.get(4)?,
            r#type: row.get(5)?,
            unit: row.get(6)?,
        })
    })?;
    let mut list = Vec::new();
    for item in item_iter {
        list.push(item?);
    }
    Ok(list)
}

pub fn create_item(conn: &Connection, item: Item) -> Result<Item> {
    conn.execute(
        "INSERT INTO items (sku, description, price, tax_rate_id, type, unit) VALUES (?, ?, ?, ?, ?, ?)",
        params![
            item.sku,
            item.description,
            item.price,
            item.tax_rate_id,
            item.r#type,
            item.unit
        ],
    )?;
    let id = conn.last_insert_rowid();
    Ok(Item {
        id: Some(id),
        ..item
    })
}

pub fn update_item(conn: &Connection, item: Item) -> Result<()> {
    conn.execute(
        "UPDATE items SET sku = ?, description = ?, price = ?, tax_rate_id = ?, type = ?, unit = ? WHERE id = ?",
        params![item.sku, item.description, item.price, item.tax_rate_id, item.r#type, item.unit, item.id],
    )?;
    Ok(())
}

pub fn delete_item(conn: &Connection, id: i64) -> Result<()> {
    conn.execute("DELETE FROM items WHERE id = ?", params![id])?;
    Ok(())
}

// Documents
pub fn get_documents(conn: &Connection, doc_type: Option<String>) -> Result<Vec<Document>> {
    if let Some(t) = doc_type {
        let mut stmt = conn.prepare(
            "SELECT d.id, d.type, d.contact_id, c.name, d.issue_date, d.due_date, d.status, d.total_amount, d.is_avoir, d.corrected_invoice_ref, d.devis_ref, d.bc_ref, d.bl_ref, d.doc_number \
             FROM documents d \
             JOIN contacts c ON d.contact_id = c.id \
             WHERE d.type = ? \
             ORDER BY d.id DESC"
        )?;
        let doc_iter = stmt.query_map(params![t], |row| {
            Ok(Document {
                id: Some(row.get(0)?),
                r#type: row.get(1)?,
                contact_id: row.get(2)?,
                contact_name: Some(row.get(3)?),
                issue_date: row.get(4)?,
                due_date: row.get(5)?,
                status: row.get(6)?,
                total_amount: row.get(7)?,
                is_avoir: row.get(8)?,
                corrected_invoice_ref: row.get(9)?,
                devis_ref: row.get(10)?,
                bc_ref: row.get(11)?,
                bl_ref: row.get(12)?,
                doc_number: row.get(13)?,
            })
        })?;
        let mut list = Vec::new();
        for doc in doc_iter {
            list.push(doc?);
        }
        Ok(list)
    } else {
        let mut stmt = conn.prepare(
            "SELECT d.id, d.type, d.contact_id, c.name, d.issue_date, d.due_date, d.status, d.total_amount, d.is_avoir, d.corrected_invoice_ref, d.devis_ref, d.bc_ref, d.bl_ref, d.doc_number \
             FROM documents d \
             JOIN contacts c ON d.contact_id = c.id \
             ORDER BY d.id DESC"
        )?;
        let doc_iter = stmt.query_map([], |row| {
            Ok(Document {
                id: Some(row.get(0)?),
                r#type: row.get(1)?,
                contact_id: row.get(2)?,
                contact_name: Some(row.get(3)?),
                issue_date: row.get(4)?,
                due_date: row.get(5)?,
                status: row.get(6)?,
                total_amount: row.get(7)?,
                is_avoir: row.get(8)?,
                corrected_invoice_ref: row.get(9)?,
                devis_ref: row.get(10)?,
                bc_ref: row.get(11)?,
                bl_ref: row.get(12)?,
                doc_number: row.get(13)?,
            })
        })?;
        let mut list = Vec::new();
        for doc in doc_iter {
            list.push(doc?);
        }
        Ok(list)
    }
}

pub fn get_document_details(conn: &Connection, doc_id: i64) -> Result<DocumentDetails> {
    let document = conn.query_row(
        "SELECT d.id, d.type, d.contact_id, c.name, d.issue_date, d.due_date, d.status, d.total_amount, d.is_avoir, d.corrected_invoice_ref, d.devis_ref, d.bc_ref, d.bl_ref, d.doc_number \
         FROM documents d \
         JOIN contacts c ON d.contact_id = c.id \
         WHERE d.id = ?",
        params![doc_id],
        |row| {
            Ok(Document {
                id: Some(row.get(0)?),
                r#type: row.get(1)?,
                contact_id: row.get(2)?,
                contact_name: Some(row.get(3)?),
                issue_date: row.get(4)?,
                due_date: row.get(5)?,
                status: row.get(6)?,
                total_amount: row.get(7)?,
                is_avoir: row.get(8)?,
                corrected_invoice_ref: row.get(9)?,
                devis_ref: row.get(10)?,
                bc_ref: row.get(11)?,
                bl_ref: row.get(12)?,
                doc_number: row.get(13)?,
            })
        },
    )?;

    let mut stmt = conn.prepare(
        "SELECT dl.id, dl.document_id, dl.item_id, i.sku, i.description, dl.description, dl.quantity, dl.unit_price, dl.discount, dl.tax_amount, dl.unit 
         FROM document_lines dl
         JOIN items i ON dl.item_id = i.id
         WHERE dl.document_id = ?",
    )?;

    let lines_iter = stmt.query_map(params![doc_id], |row| {
        Ok(DocumentLine {
            id: Some(row.get(0)?),
            document_id: Some(row.get(1)?),
            item_id: row.get(2)?,
            item_sku: Some(row.get(3)?),
            item_description: Some(row.get(4)?),
            description: row.get(5)?,
            quantity: row.get(6)?,
            unit_price: row.get(7)?,
            discount: row.get(8)?,
            tax_amount: row.get(9)?,
            unit: row.get(10)?,
        })
    })?;

    let mut lines = Vec::new();
    for line in lines_iter {
        lines.push(line?);
    }

    Ok(DocumentDetails { document, lines })
}

pub fn create_document(
    conn: &mut Connection,
    doc: Document,
    lines: Vec<DocumentLine>,
) -> std::result::Result<Document, Box<dyn std::error::Error>> {
    // We execute this in a transaction!
    let tx = conn.transaction()?;

    // 1. Generate doc_number (only for non-draft documents)
    let is_avoir_val = doc.is_avoir.unwrap_or(0);
    let doc_number: Option<String> = if doc.status != "draft" {
        Some(generate_doc_number(&tx, &doc.r#type, is_avoir_val, &doc.issue_date))
    } else {
        None
    };

    // 2. Insert Document
    tx.execute(
        "INSERT INTO documents (type, contact_id, issue_date, due_date, status, total_amount, is_avoir, corrected_invoice_ref, devis_ref, bc_ref, bl_ref, doc_number) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        params![
            doc.r#type,
            doc.contact_id,
            doc.issue_date,
            doc.due_date,
            doc.status,
            doc.total_amount,
            is_avoir_val,
            doc.corrected_invoice_ref,
            doc.devis_ref,
            doc.bc_ref,
            doc.bl_ref,
            doc_number,
        ],
    )?;

    let doc_id = tx.last_insert_rowid();

    // 2. Insert Lines
    for line in &lines {
        tx.execute(
            "INSERT INTO document_lines (document_id, item_id, description, quantity, unit_price, discount, tax_amount, unit) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            params![doc_id, line.item_id, line.description, line.quantity, line.unit_price, line.discount, line.tax_amount, line.unit],
        )?;
    }

    // 3. Create Accounting Entries if it is an Invoice or Supplier Bill (automatically!)
    if doc.r#type == "invoice" {
        // Calculate subtotal, tax amount, and total
        let mut total_tax = 0.0;
        let mut subtotal = 0.0;
        for line in &lines {
            subtotal += (line.quantity * line.unit_price) - line.discount;
            total_tax += line.tax_amount;
        }
        let total = subtotal + total_tax;

        // Fetch client or supplier account
        // Let's assume standard client account code 3421 (Client) exists. We fetch its ID.
        let client_acc_id: i64 = tx
            .query_row("SELECT id FROM accounts WHERE code = '3421'", [], |r| {
                r.get(0)
            })
            .unwrap_or(1); // Fallback to 1

        let vente_acc_id: i64 = tx
            .query_row("SELECT id FROM accounts WHERE code = '7111'", [], |r| {
                r.get(0)
            })
            .unwrap_or(4); // Fallback to 4

        let tva_acc_id: i64 = tx
            .query_row("SELECT id FROM accounts WHERE code = '4455'", [], |r| {
                r.get(0)
            })
            .unwrap_or(6); // Fallback to 6

        // Insert journal entry
        let entry_desc = if doc.is_avoir == Some(1) {
            format!("Facturation automatique - Facture d'Avoir #{}", doc_id)
        } else {
            format!("Facturation automatique - Facture #{}", doc_id)
        };
        tx.execute(
            "INSERT INTO journal_entries (date, description, reference_document_id) VALUES (?, ?, ?)",
            params![
                doc.issue_date,
                entry_desc,
                doc_id
            ],
        )?;
        let entry_id = tx.last_insert_rowid();

        // Debit Client
        tx.execute(
            "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (?, ?, ?, 0.0)",
            params![entry_id, client_acc_id, total],
        )?;

        // Credit Revenue (Vente)
        tx.execute(
            "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (?, ?, 0.0, ?)",
            params![entry_id, vente_acc_id, subtotal],
        )?;

        // Credit TVA
        if total_tax.abs() > 0.0001 {
            tx.execute(
                "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (?, ?, 0.0, ?)",
                params![entry_id, tva_acc_id, total_tax],
            )?;
        }

        // If the invoice is marked as 'paid', also record the bank payment journal entry!
        if doc.status == "paid" {
            let bank_acc_id: i64 = tx
                .query_row("SELECT id FROM accounts WHERE code = '5141'", [], |r| {
                    r.get(0)
                })
                .unwrap_or(3);

            let pay_desc = if doc.is_avoir == Some(1) {
                format!("Règlement automatique - Facture d'Avoir #{}", doc_id)
            } else {
                format!("Règlement automatique - Facture #{}", doc_id)
            };
            tx.execute(
                "INSERT INTO journal_entries (date, description, reference_document_id) VALUES (?, ?, ?)",
                params![
                    doc.issue_date,
                    pay_desc,
                    doc_id
                ],
            )?;
            let payment_entry_id = tx.last_insert_rowid();

            // Debit Banque
            tx.execute(
                "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (?, ?, ?, 0.0)",
                params![payment_entry_id, bank_acc_id, total],
            )?;

            // Credit Client
            tx.execute(
                "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (?, ?, 0.0, ?)",
                params![payment_entry_id, client_acc_id, total],
            )?;
        }
    } else if doc.r#type == "bill" {
        // Calculate subtotal, tax amount, and total
        let mut total_tax = 0.0;
        let mut subtotal = 0.0;
        for line in &lines {
            subtotal += (line.quantity * line.unit_price) - line.discount;
            total_tax += line.tax_amount;
        }
        let total = subtotal + total_tax;

        // Fetch supplier accounts
        let supplier_acc_id: i64 = tx
            .query_row("SELECT id FROM accounts WHERE code = '4411'", [], |r| {
                r.get(0)
            })
            .unwrap_or(2); // Fallback to 2

        let purchase_acc_id: i64 = tx
            .query_row("SELECT id FROM accounts WHERE code = '6111'", [], |r| {
                r.get(0)
            })
            .unwrap_or(5); // Fallback to 5

        let tva_rec_acc_id: i64 = tx
            .query_row("SELECT id FROM accounts WHERE code = '4456'", [], |r| {
                r.get(0)
            })
            .unwrap_or(7); // Fallback to 7

        // Insert journal entry
        tx.execute(
            "INSERT INTO journal_entries (date, description, reference_document_id) VALUES (?, ?, ?)",
            params![
                doc.issue_date,
                format!("Facturation automatique - Achat #{}", doc_id),
                doc_id
            ],
        )?;
        let entry_id = tx.last_insert_rowid();

        // Debit Expense (Achat de marchandises)
        tx.execute(
            "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (?, ?, ?, 0.0)",
            params![entry_id, purchase_acc_id, subtotal],
        )?;

        // Debit TVA Récupérable
        if total_tax.abs() > 0.0001 {
            tx.execute(
                "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (?, ?, ?, 0.0)",
                params![entry_id, tva_rec_acc_id, total_tax],
            )?;
        }

        // Credit Fournisseur
        tx.execute(
            "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (?, ?, 0.0, ?)",
            params![entry_id, supplier_acc_id, total],
        )?;

        // If the bill is marked as 'paid', also record the bank payment journal entry!
        if doc.status == "paid" {
            let bank_acc_id: i64 = tx
                .query_row("SELECT id FROM accounts WHERE code = '5141'", [], |r| {
                    r.get(0)
                })
                .unwrap_or(3);

            tx.execute(
                "INSERT INTO journal_entries (date, description, reference_document_id) VALUES (?, ?, ?)",
                params![
                    doc.issue_date,
                    format!("Règlement automatique - Achat #{}", doc_id),
                    doc_id
                ],
            )?;
            let payment_entry_id = tx.last_insert_rowid();

            // Debit Fournisseur
            tx.execute(
                "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (?, ?, ?, 0.0)",
                params![payment_entry_id, supplier_acc_id, total],
            )?;

            // Credit Banque
            tx.execute(
                "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (?, ?, 0.0, ?)",
                params![payment_entry_id, bank_acc_id, total],
            )?;
        }
    }

    tx.commit()?;

    let mut created_doc = doc;
    created_doc.id = Some(doc_id);
    created_doc.doc_number = doc_number;
    Ok(created_doc)
}

pub fn update_document_status(
    conn: &mut Connection,
    doc_id: i64,
    new_status: String,
) -> std::result::Result<(), Box<dyn std::error::Error>> {
    let tx = conn.transaction()?;

    // Fetch existing status & details, including is_avoir
    let (old_status, doc_type, issue_date, total_amount, is_avoir): (String, String, String, f64, Option<i32>) = tx
        .query_row(
            "SELECT status, type, issue_date, total_amount, is_avoir FROM documents WHERE id = ?",
            params![doc_id],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?)),
        )?;

    if old_status != new_status {
        if old_status == "draft" && new_status != "draft" {
            let is_avoir_val = is_avoir.unwrap_or(0);
            let doc_number = generate_doc_number(&tx, &doc_type, is_avoir_val, &issue_date);
            tx.execute(
                "UPDATE documents SET status = ?, doc_number = ? WHERE id = ?",
                params![new_status, doc_number, doc_id],
            )?;
        } else {
            tx.execute(
                "UPDATE documents SET status = ? WHERE id = ?",
                params![new_status, doc_id],
            )?;
        }

        // If transitioning to paid, add bank entry
        if new_status == "paid" {
            let bank_acc_id: i64 = tx
                .query_row("SELECT id FROM accounts WHERE code = '5141'", [], |r| {
                    r.get(0)
                })
                .unwrap_or(3);

            if doc_type == "bill" {
                let supplier_acc_id: i64 = tx
                    .query_row("SELECT id FROM accounts WHERE code = '4411'", [], |r| {
                        r.get(0)
                    })
                    .unwrap_or(2);
                tx.execute(
                    "INSERT INTO journal_entries (date, description, reference_document_id) VALUES (?, ?, ?)",
                    params![
                        issue_date,
                        format!("Règlement facture - Achat #{}", doc_id),
                        doc_id
                    ],
                )?;
                let p_entry_id = tx.last_insert_rowid();

                // Debit Supplier (Reduce debt)
                tx.execute(
                    "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (?, ?, ?, 0.0)",
                    params![p_entry_id, supplier_acc_id, total_amount],
                )?;

                // Credit Banque (Reduce cash)
                tx.execute(
                    "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (?, ?, 0.0, ?)",
                    params![p_entry_id, bank_acc_id, total_amount],
                )?;
            } else {
                let client_acc_id: i64 = tx
                    .query_row("SELECT id FROM accounts WHERE code = '3421'", [], |r| {
                        r.get(0)
                    })
                    .unwrap_or(1);
                tx.execute(
                    "INSERT INTO journal_entries (date, description, reference_document_id) VALUES (?, ?, ?)",
                    params![
                        issue_date,
                        format!("Règlement facture - Facture #{}", doc_id),
                        doc_id
                    ],
                )?;
                let p_entry_id = tx.last_insert_rowid();

                // Debit Banque
                tx.execute(
                    "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (?, ?, ?, 0.0)",
                    params![p_entry_id, bank_acc_id, total_amount],
                )?;

                // Credit Client
                tx.execute(
                    "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (?, ?, 0.0, ?)",
                    params![p_entry_id, client_acc_id, total_amount],
                )?;
            }
        }
    }

    tx.commit()?;
    Ok(())
}

pub fn delete_document(conn: &Connection, id: i64) -> std::result::Result<(), Box<dyn std::error::Error>> {
    let (doc_type, status): (String, String) = conn.query_row(
        "SELECT type, status FROM documents WHERE id = ?",
        params![id],
        |r| Ok((r.get(0)?, r.get(1)?)),
    )?;
    if doc_type == "invoice" && status != "draft" {
        return Err("Une facture validée ne peut pas être supprimée.".into());
    }
    conn.execute("DELETE FROM documents WHERE id = ?", params![id])?;
    Ok(())
}

pub fn update_document(
    conn: &mut Connection,
    doc: Document,
    lines: Vec<DocumentLine>,
) -> std::result::Result<(), Box<dyn std::error::Error>> {
    let tx = conn.transaction()?;
    let doc_id = doc.id.ok_or("Document ID is required for update")?;

    // Check if the existing document in the database is a validated invoice
    let (old_doc_type, old_status): (String, String) = tx.query_row(
        "SELECT type, status FROM documents WHERE id = ?",
        params![doc_id],
        |r| Ok((r.get(0)?, r.get(1)?)),
    )?;

    if old_doc_type == "invoice" && old_status != "draft" {
        return Err("Une facture validée ne peut pas être modifiée.".into());
    }

    // If transitioning from draft to non-draft, generate and assign a doc_number
    let is_avoir_val = doc.is_avoir.unwrap_or(0);
    let new_doc_number: Option<String> = if old_status == "draft" && doc.status != "draft" {
        Some(generate_doc_number(&tx, &doc.r#type, is_avoir_val, &doc.issue_date))
    } else {
        None // Keep existing doc_number (NULL for still-draft, or already set)
    };

    // 1. Update Document
    if let Some(ref num) = new_doc_number {
        tx.execute(
            "UPDATE documents SET type = ?, contact_id = ?, issue_date = ?, due_date = ?, status = ?, total_amount = ?, is_avoir = ?, corrected_invoice_ref = ?, devis_ref = ?, bc_ref = ?, bl_ref = ?, doc_number = ? WHERE id = ?",
            params![
                doc.r#type,
                doc.contact_id,
                doc.issue_date,
                doc.due_date,
                doc.status,
                doc.total_amount,
                is_avoir_val,
                doc.corrected_invoice_ref,
                doc.devis_ref,
                doc.bc_ref,
                doc.bl_ref,
                num,
                doc_id,
            ],
        )?;
    } else {
        tx.execute(
            "UPDATE documents SET type = ?, contact_id = ?, issue_date = ?, due_date = ?, status = ?, total_amount = ?, is_avoir = ?, corrected_invoice_ref = ?, devis_ref = ?, bc_ref = ?, bl_ref = ? WHERE id = ?",
            params![
                doc.r#type,
                doc.contact_id,
                doc.issue_date,
                doc.due_date,
                doc.status,
                doc.total_amount,
                is_avoir_val,
                doc.corrected_invoice_ref,
                doc.devis_ref,
                doc.bc_ref,
                doc.bl_ref,
                doc_id,
            ],
        )?;
    }

    // 2. Delete Existing Lines
    tx.execute("DELETE FROM document_lines WHERE document_id = ?", params![doc_id])?;

    // 3. Insert New Lines
    for line in &lines {
        tx.execute(
            "INSERT INTO document_lines (document_id, item_id, description, quantity, unit_price, discount, tax_amount, unit) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            params![doc_id, line.item_id, line.description, line.quantity, line.unit_price, line.discount, line.tax_amount, line.unit],
        )?;
    }

    // 4. Delete Old Journal Entries for this document
    tx.execute("DELETE FROM journal_entries WHERE reference_document_id = ?", params![doc_id])?;

    // 5. Create Accounting Entries if it is an Invoice or Supplier Bill
    if doc.r#type == "invoice" {
        let mut total_tax = 0.0;
        let mut subtotal = 0.0;
        for line in &lines {
            subtotal += (line.quantity * line.unit_price) - line.discount;
            total_tax += line.tax_amount;
        }
        let total = subtotal + total_tax;

        let client_acc_id: i64 = tx
            .query_row("SELECT id FROM accounts WHERE code = '3421'", [], |r| {
                r.get(0)
            })
            .unwrap_or(1);

        let vente_acc_id: i64 = tx
            .query_row("SELECT id FROM accounts WHERE code = '7111'", [], |r| {
                r.get(0)
            })
            .unwrap_or(4);

        let tva_acc_id: i64 = tx
            .query_row("SELECT id FROM accounts WHERE code = '4455'", [], |r| {
                r.get(0)
            })
            .unwrap_or(6);

        let entry_desc = if doc.is_avoir == Some(1) {
            format!("Facturation automatique - Facture d'Avoir #{}", doc_id)
        } else {
            format!("Facturation automatique - Facture #{}", doc_id)
        };
        tx.execute(
            "INSERT INTO journal_entries (date, description, reference_document_id) VALUES (?, ?, ?)",
            params![
                doc.issue_date,
                entry_desc,
                doc_id
            ],
        )?;
        let entry_id = tx.last_insert_rowid();

        tx.execute(
            "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (?, ?, ?, 0.0)",
            params![entry_id, client_acc_id, total],
        )?;

        tx.execute(
            "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (?, ?, 0.0, ?)",
            params![entry_id, vente_acc_id, subtotal],
        )?;

        if total_tax.abs() > 0.0001 {
            tx.execute(
                "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (?, ?, 0.0, ?)",
                params![entry_id, tva_acc_id, total_tax],
            )?;
        }

        if doc.status == "paid" {
            let bank_acc_id: i64 = tx
                .query_row("SELECT id FROM accounts WHERE code = '5141'", [], |r| {
                    r.get(0)
                })
                .unwrap_or(3);

            let pay_desc = if doc.is_avoir == Some(1) {
                format!("Règlement automatique - Facture d'Avoir #{}", doc_id)
            } else {
                format!("Règlement automatique - Facture #{}", doc_id)
            };
            tx.execute(
                "INSERT INTO journal_entries (date, description, reference_document_id) VALUES (?, ?, ?)",
                params![
                    doc.issue_date,
                    pay_desc,
                    doc_id
                ],
            )?;
            let payment_entry_id = tx.last_insert_rowid();

            tx.execute(
                "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (?, ?, ?, 0.0)",
                params![payment_entry_id, bank_acc_id, total],
            )?;

            tx.execute(
                "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (?, ?, 0.0, ?)",
                params![payment_entry_id, client_acc_id, total],
            )?;
        }
    } else if doc.r#type == "bill" {
        let mut total_tax = 0.0;
        let mut subtotal = 0.0;
        for line in &lines {
            subtotal += (line.quantity * line.unit_price) - line.discount;
            total_tax += line.tax_amount;
        }
        let total = subtotal + total_tax;

        let supplier_acc_id: i64 = tx
            .query_row("SELECT id FROM accounts WHERE code = '4411'", [], |r| {
                r.get(0)
            })
            .unwrap_or(2);

        let purchase_acc_id: i64 = tx
            .query_row("SELECT id FROM accounts WHERE code = '6111'", [], |r| {
                r.get(0)
            })
            .unwrap_or(5);

        let tva_rec_acc_id: i64 = tx
            .query_row("SELECT id FROM accounts WHERE code = '4456'", [], |r| {
                r.get(0)
            })
            .unwrap_or(7);

        tx.execute(
            "INSERT INTO journal_entries (date, description, reference_document_id) VALUES (?, ?, ?)",
            params![
                doc.issue_date,
                format!("Facturation automatique - Achat #{}", doc_id),
                doc_id
            ],
        )?;
        let entry_id = tx.last_insert_rowid();

        tx.execute(
            "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (?, ?, ?, 0.0)",
            params![entry_id, purchase_acc_id, subtotal],
        )?;

        if total_tax.abs() > 0.0001 {
            tx.execute(
                "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (?, ?, ?, 0.0)",
                params![entry_id, tva_rec_acc_id, total_tax],
            )?;
        }

        tx.execute(
            "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (?, ?, 0.0, ?)",
            params![entry_id, supplier_acc_id, total],
        )?;

        if doc.status == "paid" {
            let bank_acc_id: i64 = tx
                .query_row("SELECT id FROM accounts WHERE code = '5141'", [], |r| {
                    r.get(0)
                })
                .unwrap_or(3);

            tx.execute(
                "INSERT INTO journal_entries (date, description, reference_document_id) VALUES (?, ?, ?)",
                params![
                    doc.issue_date,
                    format!("Règlement automatique - Achat #{}", doc_id),
                    doc_id
                ],
            )?;
            let payment_entry_id = tx.last_insert_rowid();

            tx.execute(
                "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (?, ?, ?, 0.0)",
                params![payment_entry_id, supplier_acc_id, total],
            )?;

            tx.execute(
                "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (?, ?, 0.0, ?)",
                params![payment_entry_id, bank_acc_id, total],
            )?;
        }
    }

    tx.commit()?;
    Ok(())
}

// Accounts
pub fn get_accounts(conn: &Connection) -> Result<Vec<Account>> {
    let mut stmt = conn.prepare("SELECT id, code, name, type FROM accounts ORDER BY code ASC")?;
    let account_iter = stmt.query_map([], |row| {
        Ok(Account {
            id: Some(row.get(0)?),
            code: row.get(1)?,
            name: row.get(2)?,
            r#type: row.get(3)?,
        })
    })?;
    let mut list = Vec::new();
    for account in account_iter {
        list.push(account?);
    }
    Ok(list)
}

pub fn create_account(conn: &Connection, a: Account) -> Result<Account> {
    conn.execute(
        "INSERT INTO accounts (code, name, type) VALUES (?, ?, ?)",
        params![a.code, a.name, a.r#type],
    )?;
    let id = conn.last_insert_rowid();
    Ok(Account { id: Some(id), ..a })
}

// Journal Entries
pub fn get_journal_entries(conn: &Connection) -> Result<Vec<JournalEntry>> {
    let mut stmt = conn.prepare("SELECT id, date, description, reference_document_id FROM journal_entries ORDER BY date DESC, id DESC")?;
    let entry_iter = stmt.query_map([], |row| {
        let entry_id: i64 = row.get(0)?;

        Ok(JournalEntry {
            id: Some(entry_id),
            date: row.get(1)?,
            description: row.get(2)?,
            reference_document_id: row.get(3)?,
            lines: None,
        })
    })?;

    let mut entries = Vec::new();
    for entry in entry_iter {
        let mut e = entry?;

        // Fetch matching lines
        let mut line_stmt = conn.prepare(
            "SELECT jl.id, jl.journal_entry_id, jl.account_id, a.code, a.name, jl.debit_amount, jl.credit_amount 
             FROM journal_lines jl
             JOIN accounts a ON jl.account_id = a.id
             WHERE jl.journal_entry_id = ?"
        )?;
        let lines_iter = line_stmt.query_map(params![e.id.unwrap()], |r| {
            Ok(JournalLine {
                id: Some(r.get(0)?),
                journal_entry_id: Some(r.get(1)?),
                account_id: r.get(2)?,
                account_code: Some(r.get(3)?),
                account_name: Some(r.get(4)?),
                debit_amount: r.get(5)?,
                credit_amount: r.get(6)?,
            })
        })?;

        let mut lines = Vec::new();
        for line in lines_iter {
            lines.push(line?);
        }
        e.lines = Some(lines);
        entries.push(e);
    }

    Ok(entries)
}

pub fn create_journal_entry(
    conn: &mut Connection,
    entry: JournalEntry,
    lines: Vec<JournalLine>,
) -> std::result::Result<JournalEntry, Box<dyn std::error::Error>> {
    let tx = conn.transaction()?;

    // Verify double entry balancing
    let mut total_debit = 0.0;
    let mut total_credit = 0.0;
    for line in &lines {
        total_debit += line.debit_amount;
        total_credit += line.credit_amount;
    }
    if (total_debit - total_credit).abs() > 0.001 {
        return Err("Le journal comptable doit être équilibré (Débit = Crédit)".into());
    }

    tx.execute(
        "INSERT INTO journal_entries (date, description, reference_document_id) VALUES (?, ?, ?)",
        params![entry.date, entry.description, entry.reference_document_id],
    )?;
    let entry_id = tx.last_insert_rowid();

    for line in &lines {
        tx.execute(
            "INSERT INTO journal_lines (journal_entry_id, account_id, debit_amount, credit_amount) VALUES (?, ?, ?, ?)",
            params![entry_id, line.account_id, line.debit_amount, line.credit_amount],
        )?;
    }

    tx.commit()?;

    let mut created_entry = entry;
    created_entry.id = Some(entry_id);
    Ok(created_entry)
}

pub fn get_item_kpis(conn: &Connection, item_id: i64) -> Result<ItemKpis> {
    // 1. Calculate total revenue and total quantity sold
    let (total_revenue, total_quantity_sold): (f64, f64) = conn.query_row(
        "SELECT 
            COALESCE(SUM(CASE WHEN d.is_avoir = 1 THEN -1.0 ELSE 1.0 END * ((dl.quantity * dl.unit_price) - dl.discount)), 0.0) as total_rev,
            COALESCE(SUM(CASE WHEN d.is_avoir = 1 THEN -1.0 ELSE 1.0 END * dl.quantity), 0.0) as total_qty
         FROM document_lines dl
         JOIN documents d ON dl.document_id = d.id
         WHERE dl.item_id = ? AND d.type = 'invoice' AND d.status != 'draft'",
        params![item_id],
        |row| Ok((row.get(0)?, row.get(1)?)),
    ).unwrap_or((0.0, 0.0));

    // 2. Fetch last sale details
    let last_sale: Option<(String, f64, String)> = conn.query_row(
        "SELECT 
            d.issue_date,
            ((dl.quantity * dl.unit_price) - dl.discount) as amount,
            c.name
         FROM document_lines dl
         JOIN documents d ON dl.document_id = d.id
         JOIN contacts c ON d.contact_id = c.id
         WHERE dl.item_id = ? AND d.type = 'invoice' AND d.status != 'draft'
         ORDER BY d.issue_date DESC, d.id DESC
         LIMIT 1",
        params![item_id],
        |row| Ok(Some((row.get(0)?, row.get(1)?, row.get(2)?))),
    ).unwrap_or(None);

    let (last_sale_date, last_sale_amount, last_sale_customer) = match last_sale {
        Some((date, amount, customer)) => (Some(date), amount, Some(customer)),
        None => (None, 0.0, None),
    };

    // 3. Fetch sales trend group by date
    let mut stmt = conn.prepare(
        "SELECT 
            d.issue_date,
            SUM(CASE WHEN d.is_avoir = 1 THEN -1.0 ELSE 1.0 END * ((dl.quantity * dl.unit_price) - dl.discount)) as daily_rev,
            SUM(CASE WHEN d.is_avoir = 1 THEN -1.0 ELSE 1.0 END * dl.quantity) as daily_qty
         FROM document_lines dl
         JOIN documents d ON dl.document_id = d.id
         WHERE dl.item_id = ? AND d.type = 'invoice' AND d.status != 'draft'
         GROUP BY d.issue_date
         ORDER BY d.issue_date ASC",
    )?;

    let trend_iter = stmt.query_map(params![item_id], |row| {
        Ok(SalesTrendPoint {
            date: row.get(0)?,
            revenue: row.get(1)?,
            quantity: row.get(2)?,
        })
    })?;

    let mut sales_trend = Vec::new();
    for point in trend_iter {
        sales_trend.push(point?);
    }

    Ok(ItemKpis {
        total_revenue,
        total_quantity_sold,
        last_sale_date,
        last_sale_amount,
        last_sale_customer,
        sales_trend,
    })
}

pub fn get_contact_kpis(conn: &Connection, contact_id: i64) -> Result<ContactKpis> {
    // 1. Total billed and total unpaid
    let (total_billed, total_unpaid): (f64, f64) = conn.query_row(
        "SELECT 
            COALESCE(SUM(CASE WHEN type IN ('invoice', 'bill', 'receipt') AND status != 'draft' THEN (CASE WHEN is_avoir = 1 THEN -1.0 ELSE 1.0 END * total_amount) ELSE 0.0 END), 0.0) as billed,
            COALESCE(SUM(CASE WHEN type IN ('invoice', 'bill') AND status IN ('pending', 'overdue') THEN (CASE WHEN is_avoir = 1 THEN -1.0 ELSE 1.0 END * total_amount) ELSE 0.0 END), 0.0) as unpaid
         FROM documents
         WHERE contact_id = ?",
        params![contact_id],
        |row| Ok((row.get(0)?, row.get(1)?)),
    ).unwrap_or((0.0, 0.0));

    // 2. Document counts
    let (document_count, quote_count): (i64, i64) = conn.query_row(
        "SELECT 
            COALESCE(SUM(CASE WHEN type != 'quote' AND status != 'draft' THEN 1 ELSE 0 END), 0) as docs,
            COALESCE(SUM(CASE WHEN type = 'quote' THEN 1 ELSE 0 END), 0) as quotes
         FROM documents
         WHERE contact_id = ?",
        params![contact_id],
        |row| Ok((row.get(0)?, row.get(1)?)),
    ).unwrap_or((0, 0));

    // 3. Last document details
    let last_doc: Option<(String, f64, String)> = conn.query_row(
        "SELECT issue_date, total_amount, type
         FROM documents
         WHERE contact_id = ? AND status != 'draft'
         ORDER BY issue_date DESC, id DESC
         LIMIT 1",
        params![contact_id],
        |row| Ok(Some((row.get(0)?, row.get(1)?, row.get(2)?))),
    ).unwrap_or(None);

    let (last_doc_date, last_doc_amount, last_doc_type) = match last_doc {
        Some((date, amount, doc_type)) => (Some(date), amount, Some(doc_type)),
        None => (None, 0.0, None),
    };

    // 4. Billing trend
    let mut stmt = conn.prepare(
        "SELECT 
            issue_date,
            SUM(CASE WHEN is_avoir = 1 THEN -1.0 ELSE 1.0 END * total_amount) as daily_amt
         FROM documents
         WHERE contact_id = ? AND type IN ('invoice', 'bill', 'receipt') AND status != 'draft'
         GROUP BY issue_date
         ORDER BY issue_date ASC",
    )?;

    let trend_iter = stmt.query_map(params![contact_id], |row| {
        Ok(ContactTrendPoint {
            date: row.get(0)?,
            amount: row.get(1)?,
        })
    })?;

    let mut billing_trend = Vec::new();
    for point in trend_iter {
        billing_trend.push(point?);
    }

    Ok(ContactKpis {
        total_billed,
        total_unpaid,
        document_count,
        quote_count,
        last_doc_date,
        last_doc_amount,
        last_doc_type,
        billing_trend,
    })
}

// --- VAT Report ---

pub fn get_vat_report(
    conn: &Connection,
    from: Option<String>,
    to: Option<String>,
) -> Result<VatReport> {
    // TVA collectée: sum of tax_amount from invoice lines (non-draft, non-avoir)
    let collected_query = "
        SELECT COALESCE(SUM(dl.tax_amount), 0.0)
        FROM document_lines dl
        JOIN documents d ON dl.document_id = d.id
        WHERE d.type = 'invoice' AND d.is_avoir = 0 AND d.status != 'draft'
        AND (? IS NULL OR d.issue_date >= ?)
        AND (? IS NULL OR d.issue_date <= ?)";
    let tva_collected: f64 = conn
        .query_row(collected_query, params![from, from, to, to], |r| r.get(0))
        .unwrap_or(0.0);

    // TVA déductible: sum of tax_amount from bill lines (non-draft)
    let deductible_query = "
        SELECT COALESCE(SUM(dl.tax_amount), 0.0)
        FROM document_lines dl
        JOIN documents d ON dl.document_id = d.id
        WHERE d.type = 'bill' AND d.status != 'draft'
        AND (? IS NULL OR d.issue_date >= ?)
        AND (? IS NULL OR d.issue_date <= ?)";
    let tva_deductible: f64 = conn
        .query_row(deductible_query, params![from, from, to, to], |r| r.get(0))
        .unwrap_or(0.0);

    let tva_net = tva_collected - tva_deductible;

    // Invoice count
    let inv_count_query = "
        SELECT COUNT(*) FROM documents
        WHERE type = 'invoice' AND is_avoir = 0 AND status != 'draft'
        AND (? IS NULL OR issue_date >= ?)
        AND (? IS NULL OR issue_date <= ?)";
    let invoice_count: i64 = conn
        .query_row(inv_count_query, params![from, from, to, to], |r| r.get(0))
        .unwrap_or(0);

    // Bill count
    let bill_count_query = "
        SELECT COUNT(*) FROM documents
        WHERE type = 'bill' AND status != 'draft'
        AND (? IS NULL OR issue_date >= ?)
        AND (? IS NULL OR issue_date <= ?)";
    let bill_count: i64 = conn
        .query_row(bill_count_query, params![from, from, to, to], |r| r.get(0))
        .unwrap_or(0);

    // Monthly breakdown — collected
    let monthly_coll_sql = "
        SELECT substr(d.issue_date, 1, 7) AS month,
               COALESCE(SUM(dl.tax_amount), 0.0)
        FROM document_lines dl
        JOIN documents d ON dl.document_id = d.id
        WHERE d.type = 'invoice' AND d.is_avoir = 0 AND d.status != 'draft'
        AND (? IS NULL OR d.issue_date >= ?)
        AND (? IS NULL OR d.issue_date <= ?)
        GROUP BY month ORDER BY month ASC";
    let mut stmt_coll = conn.prepare(monthly_coll_sql)?;
    let coll_iter = stmt_coll.query_map(params![from, from, to, to], |r| {
        Ok((r.get::<_, String>(0)?, r.get::<_, f64>(1)?))
    })?;
    let mut coll_map: std::collections::HashMap<String, f64> = std::collections::HashMap::new();
    for row in coll_iter {
        if let Ok((month, amt)) = row {
            coll_map.insert(month, amt);
        }
    }

    // Monthly breakdown — deductible
    let monthly_ded_sql = "
        SELECT substr(d.issue_date, 1, 7) AS month,
               COALESCE(SUM(dl.tax_amount), 0.0)
        FROM document_lines dl
        JOIN documents d ON dl.document_id = d.id
        WHERE d.type = 'bill' AND d.status != 'draft'
        AND (? IS NULL OR d.issue_date >= ?)
        AND (? IS NULL OR d.issue_date <= ?)
        GROUP BY month ORDER BY month ASC";
    let mut stmt_ded = conn.prepare(monthly_ded_sql)?;
    let ded_iter = stmt_ded.query_map(params![from, from, to, to], |r| {
        Ok((r.get::<_, String>(0)?, r.get::<_, f64>(1)?))
    })?;
    let mut ded_map: std::collections::HashMap<String, f64> = std::collections::HashMap::new();
    for row in ded_iter {
        if let Ok((month, amt)) = row {
            ded_map.insert(month, amt);
        }
    }

    // Merge months
    let mut all_months: std::collections::HashSet<String> = std::collections::HashSet::new();
    for k in coll_map.keys() { all_months.insert(k.clone()); }
    for k in ded_map.keys()  { all_months.insert(k.clone()); }
    let mut months_sorted: Vec<String> = all_months.into_iter().collect();
    months_sorted.sort();

    let monthly_breakdown: Vec<VatPeriodEntry> = months_sorted.iter().map(|m| {
        let c = *coll_map.get(m).unwrap_or(&0.0);
        let d = *ded_map.get(m).unwrap_or(&0.0);
        VatPeriodEntry {
            month: m.clone(),
            tva_collected: c,
            tva_deductible: d,
            tva_net: c - d,
        }
    }).collect();

    Ok(VatReport {
        period_from: from,
        period_to: to,
        tva_collected,
        tva_deductible,
        tva_net,
        monthly_breakdown,
        invoice_count,
        bill_count,
    })
}

// --- Expenses CRUD ---

pub fn get_expenses(conn: &Connection) -> Result<Vec<Expense>> {
    let mut stmt = conn.prepare(
        "SELECT id, date, description, category, amount, notes FROM expenses ORDER BY date DESC, id DESC"
    )?;
    let iter = stmt.query_map([], |r| {
        Ok(Expense {
            id:          Some(r.get(0)?),
            date:        r.get(1)?,
            description: r.get(2)?,
            category:    r.get(3)?,
            amount:      r.get(4)?,
            notes:       r.get(5)?,
        })
    })?;
    let mut list = Vec::new();
    for e in iter { list.push(e?); }
    Ok(list)
}

pub fn create_expense(conn: &Connection, exp: Expense) -> Result<Expense> {
    conn.execute(
        "INSERT INTO expenses (date, description, category, amount, notes) VALUES (?, ?, ?, ?, ?)",
        params![exp.date, exp.description, exp.category, exp.amount, exp.notes],
    )?;
    let id = conn.last_insert_rowid();
    Ok(Expense { id: Some(id), ..exp })
}

pub fn update_expense(conn: &Connection, exp: Expense) -> Result<()> {
    conn.execute(
        "UPDATE expenses SET date=?, description=?, category=?, amount=?, notes=? WHERE id=?",
        params![exp.date, exp.description, exp.category, exp.amount, exp.notes, exp.id],
    )?;
    Ok(())
}

pub fn delete_expense(conn: &Connection, id: i64) -> Result<()> {
    conn.execute("DELETE FROM expenses WHERE id=?", params![id])?;
    Ok(())
}

// --- Profit & Loss Report ---

pub fn get_profit_loss_report(
    conn: &Connection,
    from: Option<String>,
    to: Option<String>,
) -> Result<ProfitLossReport> {
    // Revenue HT: sum of (qty * unit_price - discount) for invoice lines (non-draft, non-avoir)
    let revenue_query = "
        SELECT COALESCE(SUM((dl.quantity * dl.unit_price) - dl.discount), 0.0)
        FROM document_lines dl
        JOIN documents d ON dl.document_id = d.id
        WHERE d.type = 'invoice' AND d.is_avoir = 0 AND d.status != 'draft'
        AND (? IS NULL OR d.issue_date >= ?)
        AND (? IS NULL OR d.issue_date <= ?)";
    let total_revenue: f64 = conn
        .query_row(revenue_query, params![from, from, to, to], |r| r.get(0))
        .unwrap_or(0.0);

    // COGS HT: sum of (qty * unit_price - discount) for bill lines (non-draft)
    let cogs_query = "
        SELECT COALESCE(SUM((dl.quantity * dl.unit_price) - dl.discount), 0.0)
        FROM document_lines dl
        JOIN documents d ON dl.document_id = d.id
        WHERE d.type = 'bill' AND d.status != 'draft'
        AND (? IS NULL OR d.issue_date >= ?)
        AND (? IS NULL OR d.issue_date <= ?)";
    let total_cogs: f64 = conn
        .query_row(cogs_query, params![from, from, to, to], |r| r.get(0))
        .unwrap_or(0.0);

    // Non-stock expenses
    let exp_query = "
        SELECT COALESCE(SUM(amount), 0.0) FROM expenses
        WHERE (? IS NULL OR date >= ?)
        AND (? IS NULL OR date <= ?)";
    let total_expenses: f64 = conn
        .query_row(exp_query, params![from, from, to, to], |r| r.get(0))
        .unwrap_or(0.0);

    let gross_profit = total_revenue - total_cogs;
    let net_profit   = gross_profit - total_expenses;

    Ok(ProfitLossReport {
        total_revenue,
        total_cogs,
        total_expenses,
        gross_profit,
        net_profit,
    })
}
