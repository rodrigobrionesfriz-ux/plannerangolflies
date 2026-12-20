// Envía el resumen diario de pedidos como notificación push (Firebase Cloud Messaging).
// Lo ejecuta GitHub Actions cada mañana. Variables de entorno:
//   FIREBASE_SERVICE_ACCOUNT  JSON de la cuenta de servicio (secreto del repositorio)
//   APP_URL                   URL de la app en GitHub Pages, terminada en /
//   FORZAR                    "true" para enviar aunque no haya nada urgente (prueba manual)

import admin from "firebase-admin";

const cuenta = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || "{}");
if (!cuenta.project_id) {
  console.error("Falta el secreto FIREBASE_SERVICE_ACCOUNT.");
  process.exit(1);
}
admin.initializeApp({ credential: admin.credential.cert(cuenta) });
const db = admin.firestore();
const messaging = admin.messaging();

let APP_URL = process.env.APP_URL || "";
if (APP_URL && !APP_URL.endsWith("/")) APP_URL += "/";
const FORZAR = process.env.FORZAR === "true";

// Fechas en hora de Chile
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago" }).format(new Date());
const dias = (iso) => {
  const [a, m, d] = iso.split("-").map(Number);
  const [ha, hm, hd] = hoy.split("-").map(Number);
  return Math.round((Date.UTC(a, m - 1, d) - Date.UTC(ha, hm - 1, hd)) / 86400000);
};
const nombres = (arr, max = 3) => {
  const n = arr.map((p) => p.cliente);
  return n.length > max ? `${n.slice(0, max).join(", ")} y ${n.length - max} más` : n.join(", ");
};

const ACTIVOS = ["Pendiente", "En fabricación", "Listo para entregar"];
const usuarios = await db.collection("usuarios").listDocuments();
let enviados = 0;

for (const u of usuarios) {
  const tokensSnap = await u.collection("tokens").get();
  const tokens = tokensSnap.docs.map((d) => d.id);
  if (!tokens.length) continue;

  const snap = await u.collection("pedidos").where("estado", "in", ACTIVOS).get();
  const pedidos = snap.docs.map((d) => d.data()).filter((p) => p.fechaEntrega);

  const atrasados = pedidos.filter((p) => dias(p.fechaEntrega) < 0);
  const paraHoy = pedidos.filter((p) => dias(p.fechaEntrega) === 0);
  const manana = pedidos.filter((p) => dias(p.fechaEntrega) === 1);
  const semana = pedidos.filter((p) => { const n = dias(p.fechaEntrega); return n >= 2 && n <= 7; });

  if (!atrasados.length && !paraHoy.length && !manana.length && !FORZAR) continue;

  const lineas = [];
  if (atrasados.length) lineas.push(`⚠️ Atrasados: ${nombres(atrasados)}`);
  if (paraHoy.length) lineas.push(`📦 Hoy: ${nombres(paraHoy)}`);
  if (manana.length) lineas.push(`🗓️ Mañana: ${nombres(manana)}`);
  if (semana.length) lineas.push(`Esta semana: ${semana.length} más`);
  if (!lineas.length) lineas.push(`Sin entregas urgentes. Pedidos activos: ${pedidos.length}`);

  let titulo = "Angol Flies · Pedidos de hoy";
  if (paraHoy.length) titulo = `Angol Flies · ${paraHoy.length} entrega${paraHoy.length > 1 ? "s" : ""} hoy`;
  else if (atrasados.length) titulo = `Angol Flies · ${atrasados.length} pedido${atrasados.length > 1 ? "s" : ""} atrasado${atrasados.length > 1 ? "s" : ""}`;

  const resp = await messaging.sendEachForMulticast({
    tokens,
    notification: { title: titulo, body: lineas.join("\n") },
    webpush: APP_URL
      ? { notification: { icon: APP_URL + "icons/icon-192.png" }, fcmOptions: { link: APP_URL } }
      : {}
  });
  enviados += resp.successCount;

  // Borra los dispositivos que ya no existen (app desinstalada, permiso quitado, etc.)
  const borrar = [];
  resp.responses.forEach((r, i) => {
    const code = r.error?.code || "";
    if (code.includes("registration-token-not-registered") || code.includes("invalid-registration-token")) {
      borrar.push(u.collection("tokens").doc(tokens[i]).delete());
    } else if (r.error) {
      console.warn("Error enviando:", code, r.error.message);
    }
  });
  await Promise.all(borrar);
}

console.log(`Fecha ${hoy}: ${enviados} notificación(es) enviada(s).`);
