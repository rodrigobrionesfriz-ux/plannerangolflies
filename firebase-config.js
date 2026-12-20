// 1) Pega aquí la configuración de tu app web de Firebase
//    (Consola Firebase → Configuración del proyecto → Tus apps → App web → Configuración del SDK).
// 2) Pega la clave VAPID (Configuración del proyecto → Cloud Messaging → Certificados push web).
// Estos datos son públicos por diseño: lo que protege tus pedidos son las reglas de Firestore.

self.FIREBASE_CONFIG = {
  apiKey: "PEGAR_AQUI",
  authDomain: "PEGAR_AQUI.firebaseapp.com",
  projectId: "PEGAR_AQUI",
  storageBucket: "PEGAR_AQUI.appspot.com",
  messagingSenderId: "PEGAR_AQUI",
  appId: "PEGAR_AQUI"
};

self.FIREBASE_VAPID_KEY = "PEGAR_CLAVE_VAPID_AQUI";
