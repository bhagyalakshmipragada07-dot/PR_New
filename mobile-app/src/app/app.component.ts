import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { IonApp, IonRouterOutlet, NavController, Platform } from '@ionic/angular';

import { registerIcons } from './core/ionic';

/** Screens where Android "back" closes the app. */
const EXIT_SCREENS = ['/login', '/waiting', '/customer/home', '/admin/dashboard'];
/** Path segments that are not pages of their own (e.g. /customer/home/product/5 goes back to /customer/home). */
const NOT_PAGES = ['product', 'checkout'];

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  imports: [IonApp, IonRouterOutlet],
})
export class AppComponent {
  private readonly router = inject(Router);
  private readonly nav = inject(NavController);

  constructor() {
    registerIcons();
    if (Capacitor.isNativePlatform()) {
      // Without a listener Capacitor only does web-view history "back", which does nothing after sign-in.
      void App.addListener('backButton', () => undefined);
      // Priority 10: after open dialogs and menus (99-100), instead of Ionic's own page-stack handler (0).
      inject(Platform).backButton.subscribeWithPriority(10, () => this.goBack());
    }
  }

  private goBack(): void {
    const path = this.router.url.split(/[?#]/)[0];
    if (EXIT_SCREENS.includes(path)) {
      void App.exitApp();
      return;
    }
    if (path === '/register') {
      void this.nav.navigateBack('/login');
      return;
    }
    const segments = path.split('/').filter(Boolean);
    if (segments.length <= 2) {
      // Another tab, e.g. /customer/cart: go to the first tab.
      void this.nav.navigateBack(segments[0] === 'admin' ? '/admin/dashboard' : '/customer/home');
      return;
    }
    segments.pop();
    while (segments.length > 2 && NOT_PAGES.includes(segments[segments.length - 1])) {
      segments.pop();
    }
    void this.nav.navigateBack('/' + segments.join('/'));
  }
}
