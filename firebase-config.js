// 1) Pega aquí la configuración de tu app web de Firebase
//    (Consola Firebase → Configuración del proyecto → Tus apps → App web → Configuración del SDK).
// 2) Pega la clave VAPID (Configuración del proyecto → Cloud Messaging → Certificados push web).
// Estos datos son públicos por diseño: lo que protege tus pedidos son las reglas de Firestore.

self.FIREBASE_CONFIG = {
  apiKey: "AIzaSyC1cPLqFNfAyuXwoqb2bQMpcWuOdBuift0",
  authDomain: "plannerangolflies.firebaseapp.com",
  projectId: "plannerangolflies",
  storageBucket: "plannerangolflies.firebasestorage.app",
  messagingSenderId: "188899490800",
  appId: "1:188899490800:web:bf47ac2ae00ee6cd7cfb35"
};

self.FIREBASE_VAPID_KEY = "BJovh3oV0VTglzv6Mk_0z2Hot__ErxvSGdAMaZ996fCHyFSKF98PfuCWsu04HkbQiSlz0Yj5YDlxlWic7gMW1Vk";
