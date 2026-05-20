import { Routes } from "@angular/router";

export const routes: Routes = [
    {
        path: "",
        loadComponent: () => import("./features/documents/documents").then(m => m.Documents)
    },
    {
        path: "sales/invoices",
        loadComponent: () => import("./features/invoicing/components/invoicing-list/invoicing-list").then(m => m.InvoicingList)
    },


];
