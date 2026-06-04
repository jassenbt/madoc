import { Routes } from "@angular/router";

export const routes: Routes = [
  // Dashboard / SQLite Admin
  {
    path: "",
    loadComponent: () => import("./features/documents/documents").then(m => m.Documents)
  },

  // Sales - Quotes (Devis)
  {
    path: "sales/quotes",
    loadComponent: () => import("./features/invoicing/components/invoicing-list/invoicing-list").then(m => m.InvoicingList)
  },
  {
    path: "sales/quotes/new",
    loadComponent: () => import("./features/invoicing/components/invoice-form/invoice-form").then(m => m.InvoiceForm)
  },
  {
    path: "sales/quotes/edit/:id",
    loadComponent: () => import("./features/invoicing/components/invoice-form/invoice-form").then(m => m.InvoiceForm)
  },

  // Sales - Orders (BC)
  {
    path: "sales/orders",
    loadComponent: () => import("./features/invoicing/components/invoicing-list/invoicing-list").then(m => m.InvoicingList)
  },
  {
    path: "sales/orders/new",
    loadComponent: () => import("./features/invoicing/components/invoice-form/invoice-form").then(m => m.InvoiceForm)
  },
  {
    path: "sales/orders/edit/:id",
    loadComponent: () => import("./features/invoicing/components/invoice-form/invoice-form").then(m => m.InvoiceForm)
  },

  // Sales - Deliveries (BL)
  {
    path: "sales/deliveries",
    loadComponent: () => import("./features/invoicing/components/invoicing-list/invoicing-list").then(m => m.InvoicingList)
  },
  {
    path: "sales/deliveries/new",
    loadComponent: () => import("./features/invoicing/components/invoice-form/invoice-form").then(m => m.InvoiceForm)
  },
  {
    path: "sales/deliveries/edit/:id",
    loadComponent: () => import("./features/invoicing/components/invoice-form/invoice-form").then(m => m.InvoiceForm)
  },

  // Sales - Invoices (Factures)
  {
    path: "sales/invoices",
    loadComponent: () => import("./features/invoicing/components/invoicing-list/invoicing-list").then(m => m.InvoicingList)
  },
  {
    path: "sales/invoices/new",
    loadComponent: () => import("./features/invoicing/components/invoice-form/invoice-form").then(m => m.InvoiceForm)
  },
  {
    path: "sales/invoices/edit/:id",
    loadComponent: () => import("./features/invoicing/components/invoice-form/invoice-form").then(m => m.InvoiceForm)
  },
  {
    path: "sales/customers",
    loadComponent: () => import("./features/contacts/components/contact-list/contact-list").then(m => m.ContactList)
  },
  {
    path: "sales/customers/detail/:id",
    loadComponent: () => import("./features/contacts/components/contact-detail/contact-detail").then(m => m.ContactDetail)
  },

  // Purchases - Orders (BC Achat)
  {
    path: "purchases/orders",
    loadComponent: () => import("./features/invoicing/components/invoicing-list/invoicing-list").then(m => m.InvoicingList)
  },
  {
    path: "purchases/orders/new",
    loadComponent: () => import("./features/invoicing/components/invoice-form/invoice-form").then(m => m.InvoiceForm)
  },
  {
    path: "purchases/orders/edit/:id",
    loadComponent: () => import("./features/invoicing/components/invoice-form/invoice-form").then(m => m.InvoiceForm)
  },

  // Purchases - Receipts (BR)
  {
    path: "purchases/receipts",
    loadComponent: () => import("./features/invoicing/components/invoicing-list/invoicing-list").then(m => m.InvoicingList)
  },
  {
    path: "purchases/receipts/new",
    loadComponent: () => import("./features/invoicing/components/invoice-form/invoice-form").then(m => m.InvoiceForm)
  },
  {
    path: "purchases/receipts/edit/:id",
    loadComponent: () => import("./features/invoicing/components/invoice-form/invoice-form").then(m => m.InvoiceForm)
  },

  // Purchases - Bills (Factures d'Achat)
  {
    path: "purchases/bills",
    loadComponent: () => import("./features/invoicing/components/invoicing-list/invoicing-list").then(m => m.InvoicingList)
  },
  {
    path: "purchases/bills/new",
    loadComponent: () => import("./features/invoicing/components/invoice-form/invoice-form").then(m => m.InvoiceForm)
  },
  {
    path: "purchases/bills/edit/:id",
    loadComponent: () => import("./features/invoicing/components/invoice-form/invoice-form").then(m => m.InvoiceForm)
  },
  {
    path: "purchases/suppliers",
    loadComponent: () => import("./features/contacts/components/contact-list/contact-list").then(m => m.ContactList)
  },
  {
    path: "purchases/suppliers/detail/:id",
    loadComponent: () => import("./features/contacts/components/contact-detail/contact-detail").then(m => m.ContactDetail)
  },

  // Inventory - Products (Catalogue)
  {
    path: "inventory/products",
    loadComponent: () => import("./features/stock/components/product-list/product-list").then(m => m.ProductList)
  },
  {
    path: "inventory/products/detail/:id",
    loadComponent: () => import("./features/stock/components/product-detail/product-detail").then(m => m.ProductDetail)
  },

  // Inventory - Stock Movements -> Placeholder
  {
    path: "inventory/movements",
    loadComponent: () => import("./shared/components/coming-soon/coming-soon").then(m => m.ComingSoon)
  },

  // Accounting — General Ledger & Trial Balance
  {
    path: "accounting/ledger",
    loadComponent: () => import("./features/accounting/components/general-ledger/general-ledger").then(m => m.GeneralLedger)
  },
  {
    path: "accounting/trial-balance",
    loadComponent: () => import("./features/accounting/components/trial-balance/trial-balance").then(m => m.TrialBalance)
  },
  {
    path: "accounting/vat-report",
    loadComponent: () => import("./features/accounting/components/vat-report/vat-report").then(m => m.VatReport)
  },
  {
    path: "accounting/expenses",
    loadComponent: () => import("./features/accounting/components/expense-tracker/expense-tracker").then(m => m.ExpenseTracker)
  },

  // Settings Page
  {
    path: "settings",
    loadComponent: () => import("./features/settings/settings").then(m => m.Settings)
  },

  // HR Documents Page
  {
    path: "hr/documents",
    loadComponent: () => import("./features/hr-documents/hr-documents").then(m => m.HrDocuments)
  },

  // Redirect fallback to dashboard
  {
    path: "**",
    redirectTo: ""
  }
];
