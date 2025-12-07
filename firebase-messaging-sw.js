// Firebase Cloud Messaging Service Worker
// Ce fichier est spécifique aux notifications push

importScripts('https://www.gstatic.com/firebasejs/9.22.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/9.22.1/firebase-messaging-compat.js');

// Configuration Firebase
const firebaseConfig = {
  apiKey: "AIzaSyBn7VIddclO7KtrXb5sibCr9SjVLjOy-qI",
  authDomain: "theo1d.firebaseapp.com",
  projectId: "theo1d",
  storageBucket: "theo1d.firebasestorage.app",
  messagingSenderId: "269629842962",
  appId: "1:269629842962:web:a80a12b04448fe1e595acb",
  measurementId: "G-TNSG1XFMDZ"
};

// Initialiser Firebase
firebase.initializeApp(firebaseConfig);
const messaging = firebase.messaging();

// Votre clé VAPID publique
const vapidKey = "BFc44CIL4VykUiY8_17s_HbUm5pRqhNhlFcy35H0XKuyFIq-2472MTfMZBfKMxW81DCHTkRB4xy_WaH-f3Ik2TM";

// Configurer le gestionnaire de messages en arrière-plan
messaging.onBackgroundMessage((payload) => {
  console.log('[firebase-messaging-sw.js] Message reçu en arrière-plan:', payload);
  
  // Personnaliser la notification ici
  const notificationTitle = payload.notification?.title || 'CS la Colombe';
  const notificationOptions = {
    body: payload.notification?.body || 'Nouvelle notification',
    icon: 'icon-192x192.png',
    badge: 'icon-72x72.png',
    data: payload.data || {},
    tag: payload.data?.type || 'general',
    requireInteraction: true,
    actions: [
      {
        action: 'open',
        title: 'Ouvrir'
      },
      {
        action: 'dismiss',
        title: 'Ignorer'
      }
    ],
    vibrate: [200, 100, 200, 100, 200]
  };

  // Afficher la notification
  return self.registration.showNotification(notificationTitle, notificationOptions);
});

// Gestionnaire de clics sur les notifications
self.addEventListener('notificationclick', (event) => {
  console.log('[firebase-messaging-sw.js] Notification cliquée:', event.notification);
  
  event.notification.close();
  
  const notificationData = event.notification.data || {};
  let urlToOpen = '/';
  
  // Déterminer la page à ouvrir en fonction du type de notification
  switch(notificationData.type) {
    case 'new_grade':
      urlToOpen = '#grades';
      break;
    case 'new_incident':
      urlToOpen = '#presence-incidents';
      break;
    case 'new_homework':
      urlToOpen = '#homework';
      break;
    case 'payment_reminder':
      urlToOpen = '#payments';
      break;
    default:
      urlToOpen = '#dashboard';
  }
  
  // Ouvrir ou focaliser la fenêtre
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.includes(self.location.origin) && 'focus' in client) {
            return client.focus();
          }
        }
        if (clients.openWindow) {
          return clients.openWindow(urlToOpen);
        }
      })
  );
});

console.log('[firebase-messaging-sw.js] Service Worker des notifications chargé');