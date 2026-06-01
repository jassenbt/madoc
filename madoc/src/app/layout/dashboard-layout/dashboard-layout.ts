import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ToastContainer } from '../../core/components/toast-container/toast-container';

@Component({
  selector: 'app-dashboard-layout',
  imports: [
    CommonModule,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    ToastContainer
  ],
  templateUrl: './dashboard-layout.html',
  styleUrl: './dashboard-layout.css',
})
export class DashboardLayout implements OnInit, OnDestroy {
  isOnline: boolean = navigator.onLine;
  isCollapsed: boolean = false;
  
  openSubmenus: { [key: string]: boolean } = {
    sales: true,
    purchases: true,
    inventory: true,
    hr: true
  };

  private onlineListener!: () => void;
  private offlineListener!: () => void;

  ngOnInit() {
    // Load persistent state
    const savedCollapsed = localStorage.getItem('madoc_sidebar_collapsed');
    if (savedCollapsed !== null) {
      this.isCollapsed = savedCollapsed === 'true';
    }

    const savedSubmenus = localStorage.getItem('madoc_sidebar_submenus');
    if (savedSubmenus !== null) {
      try {
        this.openSubmenus = JSON.parse(savedSubmenus);
      } catch (e) {
        console.error('Failed to parse submenus state:', e);
      }
    }

    this.onlineListener = () => { this.isOnline = true; };
    this.offlineListener = () => { this.isOnline = false; };

    window.addEventListener('online', this.onlineListener);
    window.addEventListener('offline', this.offlineListener);
  }

  ngOnDestroy() {
    window.removeEventListener('online', this.onlineListener);
    window.removeEventListener('offline', this.offlineListener);
  }

  toggleSidebar() {
    this.isCollapsed = !this.isCollapsed;
    localStorage.setItem('madoc_sidebar_collapsed', String(this.isCollapsed));
  }

  toggleSubmenu(menu: string) {
    if (this.isCollapsed) {
      this.isCollapsed = false;
      localStorage.setItem('madoc_sidebar_collapsed', 'false');
    }
    this.openSubmenus[menu] = !this.openSubmenus[menu];
    localStorage.setItem('madoc_sidebar_submenus', JSON.stringify(this.openSubmenus));
  }
}
