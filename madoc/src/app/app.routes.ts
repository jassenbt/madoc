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

  // Sales - Orders (BC)
  {
    path: "sales/orders",
    loadComponent: () => import("./features/invoicing/components/invoicing-list/invoicing-list").then(m => m.InvoicingList)
  },
  {
    path: "sales/orders/new",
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
    path: "sales/customers",
    loadComponent: () => import("./features/contacts/components/contact-list/contact-list").then(m => m.ContactList)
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

  // Purchases - Receipts (BR)
  {
    path: "purchases/receipts",
    loadComponent: () => import("./features/invoicing/components/invoicing-list/invoicing-list").then(m => m.InvoicingList)
  },
  {
    path: "purchases/receipts/new",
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
    path: "purchases/suppliers",
    loadComponent: () => import("./features/contacts/components/contact-list/contact-list").then(m => m.ContactList)
  },

  // Inventory - Products (Catalogue)
  {
    path: "inventory/products",
    loadComponent: () => import("./features/stock/components/product-list/product-list").then(m => m.ProductList)
  },

  // Inventory - Stock Movements -> Placeholder
  {
    path: "inventory/movements",
    loadComponent: () => import("./shared/components/coming-soon/coming-soon").then(m => m.ComingSoon)
  },

  // Settings Page
  {
    path: "settings",
    loadComponent: () => import("./features/settings/settings").then(m => m.Settings)
  },

  // Redirect fallback to dashboard
  {
    path: "**",
    redirectTo: ""
  }
];
