// Version de l'application - À MODIFIER à chaque mise à jour
const APP_VERSION = '1.1.0';
const CACHE_NAME = `colombe-cache-v${APP_VERSION}`;

// Fichiers à mettre en cache pour le fonctionnement offline
const STATIC_CACHE_URLS = [
  '/',
  'index.html',
  'manifest.json',
  'icon-72x72.png',
  'icon-96x96.png',
  'icon-128x128.png',
  'icon-144x144.png',
  'icon-152x152.png',
  'icon-192x192.png',
  'icon-384x384.png',
  'icon-512x512.png',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.5.28/jspdf.plugin.autotable.min.js',
  'https://www.gstatic.com/firebasejs/8.10.1/firebase-app.js',
  'https://www.gstatic.com/firebasejs/8.10.1/firebase-firestore.js',
  'https://www.gstatic.com/firebasejs/8.10.1/firebase-auth.js',
  'https://www.gstatic.com/firebasejs/8.10.1/firebase-storage.js'
];

// === NOUVEAU: Stockage de la version précédente ===
const PREVIOUS_VERSION_KEY = 'colombe-app-previous-version';

// Installation du Service Worker
self.addEventListener('install', (event) => {
  console.log(`🔄 Service Worker installé - Version ${APP_VERSION}`);
  
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('📦 Mise en cache des ressources statiques');
        return cache.addAll(STATIC_CACHE_URLS);
      })
      .then(() => {
        console.log('✅ Toutes les ressources sont en cache');
        // === NOUVEAU: Forcer l'activation immédiate ===
        return self.skipWaiting();
      })
      .catch((error) => {
        console.error('❌ Erreur lors de l\'installation du cache:', error);
      })
  );
});

// Activation du Service Worker
self.addEventListener('activate', (event) => {
  console.log('🚀 Service Worker activé');
  
  event.waitUntil(
    Promise.all([
      // Gestion des anciens caches
      caches.keys().then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            // Supprimer les anciens caches
            if (cacheName !== CACHE_NAME) {
              console.log(`🗑️ Suppression de l'ancien cache: ${cacheName}`);
              return caches.delete(cacheName);
            }
          })
        );
      }),
      // === NOUVEAU: Vérifier si c'est une nouvelle version ===
      (async () => {
        try {
          const previousVersion = await self.clients.matchAll().then((clients) => {
            if (clients && clients.length > 0) {
              return clients[0].url.includes('version=') ? 
                new URL(clients[0].url).searchParams.get('version') : null;
            }
            return null;
          });
          
          // Envoyer un message à tous les clients pour notifier de la mise à jour
          const clients = await self.clients.matchAll();
          clients.forEach(client => {
            client.postMessage({
              type: 'NEW_VERSION_DETECTED',
              version: APP_VERSION,
              previousVersion: previousVersion
            });
          });
          
          console.log(`📢 Nouvelle version détectée: ${APP_VERSION} (précédente: ${previousVersion || 'inconnue'})`);
        } catch (error) {
          console.error('Erreur lors de la détection de version:', error);
        }
      })()
    ]).then(() => {
      console.log('✅ Activation terminée');
      // Prendre le contrôle de toutes les pages
      return self.clients.claim();
    })
  );
});

// Interception des requêtes
self.addEventListener('fetch', (event) => {
  // Ignorer les requêtes non-GET et les requêtes Firebase
  if (event.request.method !== 'GET' || 
      event.request.url.includes('firebase') ||
      event.request.url.includes('googleapis')) {
    return;
  }

  // === NOUVEAU: Ajouter un paramètre de version aux requêtes ===
  if (event.request.url.includes('index.html')) {
    const url = new URL(event.request.url);
    url.searchParams.set('version', APP_VERSION);
    event.respondWith(fetch(url));
    return;
  }

  event.respondWith(
    caches.match(event.request)
      .then((cachedResponse) => {
        // Retourner la réponse en cache si elle existe
        if (cachedResponse) {
          return cachedResponse;
        }

        // Sinon, faire la requête réseau
        return fetch(event.request)
          .then((response) => {
            // Vérifier si la réponse est valide
            if (!response || response.status !== 200 || response.type !== 'basic') {
              return response;
            }

            // Cloner la réponse pour la mettre en cache
            const responseToCache = response.clone();

            caches.open(CACHE_NAME)
              .then((cache) => {
                cache.put(event.request, responseToCache);
              });

            return response;
          })
          .catch(() => {
            // En cas d'erreur réseau, on pourrait retourner une page offline personnalisée
            console.log('🌐 Mode hors ligne - Requête échouée:', event.request.url);
            // Retourner une page offline personnalisée
            if (event.request.destination === 'document') {
              return caches.match('offline.html');
            }
          });
      })
  );
});

// Gestion des messages depuis l'application
self.addEventListener('message', (event) => {
  console.log('📨 Message reçu du client:', event.data);
  
  if (event.data && event.data.type === 'SKIP_WAITING') {
    console.log('⏩ Passage à la nouvelle version...');
    self.skipWaiting();
  }
  
  if (event.data && event.data.type === 'GET_VERSION') {
    event.ports[0].postMessage(APP_VERSION);
  }
  
  if (event.data && event.data.type === 'CHECK_UPDATE') {
    event.ports[0].postMessage({
      type: 'VERSION_INFO',
      currentVersion: APP_VERSION,
      updateAvailable: false // À déterminer selon votre logique
    });
  }
});

// Vérification des mises à jour en arrière-plan
self.addEventListener('sync', (event) => {
  if (event.tag === 'background-sync') {
    console.log('🔄 Synchronisation en arrière-plan');
    event.waitUntil(doBackgroundSync());
  }
});

async function doBackgroundSync() {
  // Ici vous pouvez implémenter la synchronisation des données
  // avec Firebase lorsque la connexion est rétablie
  console.log('🔄 Synchronisation des données...');
}

// === NOUVEAU: Fonction pour vérifier les mises à jour périodiquement ===
async function checkForUpdates() {
  try {
    // Vérifier si une nouvelle version est disponible
    const response = await fetch(`/version-check.json?t=${Date.now()}`);
    const data = await response.json();
    
    if (data.version && data.version !== APP_VERSION) {
      // Nouvelle version disponible
      const clients = await self.clients.matchAll();
      clients.forEach(client => {
        client.postMessage({
          type: 'UPDATE_AVAILABLE',
          newVersion: data.version,
          currentVersion: APP_VERSION,
          updateUrl: data.updateUrl || '/'
        });
      });
    }
  } catch (error) {
    console.error('Erreur lors de la vérification des mises à jour:', error);
  }
}

// === NOUVEAU: Vérifier les mises à jour toutes les heures ===
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'check-updates') {
    event.waitUntil(checkForUpdates());
  }
});

// Gestion des notifications push
self.addEventListener('push', (event) => {
  if (!event.data) return;

  const data = event.data.json();
  const options = {
    body: data.body || 'Nouvelle notification de l\'application',
    icon: 'icon-192x192.png',
    badge: 'icon-72x72.png',
    vibrate: [100, 50, 100],
    data: {
      url: data.url || '/',
      action: data.action || 'open'
    },
    actions: [
      {
        action: 'install',
        title: 'Installer'
      },
      {
        action: 'open',
        title: 'Ouvrir'
      },
      {
        action: 'later',
        title: 'Plus tard'
      }
    ]
  };

  event.waitUntil(
    self.registration.showNotification(data.title || 'CS La Colombe', options)
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'install' || event.action === 'open') {
    event.waitUntil(
      clients.matchAll({ type: 'window' }).then((clientList) => {
        // Si une fenêtre est déjà ouverte, la mettre au premier plan
        for (const client of clientList) {
          if (client.url.includes('index.html') && 'focus' in client) {
            return client.focus();
          }
        }
        // Sinon, ouvrir une nouvelle fenêtre
        if (clients.openWindow) {
          return clients.openWindow('/');
        }
      })
    );
  }
  
  if (event.action === 'update') {
    event.waitUntil(
      clients.openWindow(event.notification.data.updateUrl || '/')
    );
  }
});