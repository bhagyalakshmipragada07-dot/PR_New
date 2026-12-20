import { Component } from '@angular/core';
import { IonContent, IonHeader, IonItem, IonLabel, IonList, IonListHeader, IonTitle, IonToolbar } from '@ionic/angular';

import { environment } from '../../environments/environment';

@Component({
  selector: 'app-about',
  template: `
    <ion-header [translucent]="true">
      <ion-toolbar color="primary">
        <ion-title>About</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content [fullscreen]="true">
      <ion-list>
        <ion-list-header><ion-label>Task Manager</ion-label></ion-list-header>
        <ion-item>
          <ion-label>
            <h3>Front end</h3>
            <p>Angular + Ionic + Capacitor</p>
          </ion-label>
        </ion-item>
        <ion-item>
          <ion-label>
            <h3>Back end</h3>
            <p>ASP.NET Core (.NET 10) Web API</p>
          </ion-label>
        </ion-item>
        <ion-item>
          <ion-label>
            <h3>API address</h3>
            <p>{{ apiUrl }}</p>
          </ion-label>
        </ion-item>
      </ion-list>
    </ion-content>
  `,
  imports: [IonContent, IonHeader, IonItem, IonLabel, IonList, IonListHeader, IonTitle, IonToolbar],
})
export class AboutPage {
  readonly apiUrl = environment.apiUrl;
}
