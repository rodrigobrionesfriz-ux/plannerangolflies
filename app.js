// Pedidos · Angol Flies
// App web (PWA) con Firebase Auth + Firestore + Cloud Messaging.

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut,
  GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, collection, doc, addDoc, updateDoc,
  deleteDoc, setDoc, onSnapshot, query, orderBy, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {
  getMessaging, getToken, onMessage, isSupported
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging.js";

const config = self.FIREBASE_CONFIG;
const app = initializeApp(config);
const auth = getAuth(app);
const db = initializeFirestore(app, { localCache: persistentLocalCache() });

const ESTADOS = ["Pendiente", "En fabricación", "Listo para entregar", "Entregado", "Cancelado"];
const CERRADOS = ["Entregado", "Cancelado"];

const $ = (s) => document.querySelector(s);
const vistaLogin = $("#vista-login");
const vistaApp = $("#vista-app");
const lista = $("#lista");
const dlg = $("#dlg-pedido");
const form = $("#form-pedido");

let usuario = null;
let pedidos = [];
let filtro = "activos";
let texto = "";
let editandoId = null;
let cancelarSnapshot = null;

// ---------- Fechas ----------
const hoyISO = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD en hora local
function diasHasta(iso) {
  const [a, m, d] = iso.split("-").map(Number);
  const [ha, hm, hd] = hoyISO().split("-").map(Number);
  return Math.round((Date.UTC(a, m - 1, d) - Date.UTC(ha, hm - 1, hd)) / 86400000);
}
function fechaLarga(iso) {
  return new Date(iso + "T12:00:00").toLocaleDateString("es-CL", {
    weekday: "short", day: "numeric", month: "short"
  });
}
function etiquetaDias(n) {
  if (n < -1) return `Atrasado ${-n} días`;
  if (n === -1) return "Atrasado 1 día";
  if (n === 0) return "Hoy";
  if (n === 1) return "Mañana";
  return `En ${n} días`;
}
const pesos = (n) => "$" + Math.round(n || 0).toLocaleString("es-CL");

// ---------- Utilidades ----------
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}
function numeroWhatsApp(t) {
  let n = String(t || "").replace(/\D/g, "");
  if (n.length === 9 && n.startsWith("9")) n = "56" + n; // celular chileno sin código país
  if (n.length === 8) n = "569" + n;
  return n;
}
function toast(msg, ms = 3000) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.remove("oculto");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.add("oculto"), ms);
}
const refPedidos = () => collection(db, "usuarios", usuario.uid, "pedidos");

// ---------- Sesión ----------
onAuthStateChanged(auth, (u) => {
  usuario = u;
  if (cancelarSnapshot) { cancelarSnapshot(); cancelarSnapshot = null; }
  if (!u) {
    vistaApp.classList.add("oculto");
    vistaLogin.classList.remove("oculto");
    return;
  }
  vistaLogin.classList.add("oculto");
  vistaApp.classList.remove("oculto");
  cancelarSnapshot = onSnapshot(query(refPedidos(), orderBy("fechaEntrega")), (snap) => {
    pedidos = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    render();
  }, (err) => toast("Error al leer pedidos: " + err.message, 6000));
  revisarNotificaciones();
});

const proveedorGoogle = new GoogleAuthProvider();
proveedorGoogle.setCustomParameters({ prompt: "select_account" });

getRedirectResult(auth).catch((err) => {
  $("#login-error").textContent = "No pude entrar con Google (" + err.code + ").";
});

$("#btn-google").addEventListener("click", async () => {
  $("#login-error").textContent = "";
  try {
    await signInWithPopup(auth, proveedorGoogle);
  } catch (err) {
    const usarRedirect = ["auth/popup-blocked", "auth/operation-not-supported-in-this-environment",
      "auth/web-storage-unsupported"].includes(err.code);
    if (usarRedirect) return signInWithRedirect(auth, proveedorGoogle);
    if (err.code === "auth/popup-closed-by-user" || err.code === "auth/cancelled-popup-request") return;
    $("#login-error").textContent = err.code === "auth/unauthorized-domain"
      ? "Falta autorizar este dominio en Firebase (Authentication → Configuración → Dominios autorizados)."
      : "No pude entrar con Google (" + err.code + ").";
  }
});

$("#form-login").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("#login-error").textContent = "";
  try {
    await signInWithEmailAndPassword(auth, $("#login-email").value.trim(), $("#login-pass").value);
  } catch (err) {
    $("#login-error").textContent = "No pude entrar. Revisa el correo y la contraseña.";
  }
});
$("#btn-salir").addEventListener("click", () => {
  if (confirm("¿Cerrar sesión?")) signOut(auth);
});

// ---------- Render ----------
function render() {
  const activos = pedidos.filter((p) => !CERRADOS.includes(p.estado));
  const atrasados = activos.filter((p) => diasHasta(p.fechaEntrega) < 0);
  const hoyMan = activos.filter((p) => [0, 1].includes(diasHasta(p.fechaEntrega)));
  const semana = activos.filter((p) => { const n = diasHasta(p.fechaEntrega); return n >= 0 && n <= 7; });
  $("#r-atrasados").textContent = atrasados.length;
  $("#r-hoy").textContent = hoyMan.length;
  $("#r-semana").textContent = semana.length;
  $("#r-monto").textContent = pesos(activos.reduce((s, p) => s + (Number(p.monto) || 0), 0));

  let vista = pedidos;
  if (filtro === "activos") vista = activos;
  if (filtro === "entregados") vista = pedidos.filter((p) => p.estado === "Entregado").reverse();
  if (texto) {
    const q = texto.toLowerCase();
    vista = vista.filter((p) =>
      [p.cliente, p.detalle, p.notas].some((c) => String(c || "").toLowerCase().includes(q)));
  }

  if (!vista.length) {
    lista.innerHTML = `<p class="vacio">${pedidos.length ? "No hay pedidos en esta vista." : "Aún no tienes pedidos. Toca ＋ para agregar el primero."}</p>`;
    return;
  }

  lista.innerHTML = vista.map((p) => {
    const n = diasHasta(p.fechaEntrega);
    const cerrado = CERRADOS.includes(p.estado);
    const clases = ["pedido"];
    if (cerrado) clases.push("cerrado");
    if (p.estado === "Cancelado") clases.push("cancelado");
    if (!cerrado && n < 0) clases.push("atrasado");
    else if (!cerrado && n <= 3) clases.push("pronto");
    const idx = ESTADOS.indexOf(p.estado);
    const siguiente = !cerrado && idx >= 0 && idx < 3 ? ESTADOS[idx + 1] : null;
    const wa = numeroWhatsApp(p.whatsapp);
    const msj = encodeURIComponent(`Hola ${p.cliente}, te escribo de Angol Flies por tu pedido.`);
    return `
      <article class="${clases.join(" ")}" data-id="${p.id}">
        <div class="pedido-top">
          <div>
            <div class="cliente">${esc(p.cliente)}</div>
            <div class="fecha">${cerrado ? "" : `<b>${etiquetaDias(n)}</b> · `}${esc(fechaLarga(p.fechaEntrega))}</div>
          </div>
          <div style="text-align:right">
            <span class="pill e-${esc(String(p.estado).replace(/ /g, "-"))}">${esc(p.estado)}</span>
            ${p.monto ? `<div class="monto" style="margin-top:6px">${pesos(p.monto)}</div>` : ""}
          </div>
        </div>
        <div class="detalle">${esc(p.detalle)}</div>
        ${p.notas ? `<div class="notas">📝 ${esc(p.notas)}</div>` : ""}
        <div class="pedido-acciones">
          ${wa ? `<a class="btn-chico wa" href="https://wa.me/${wa}?text=${msj}" target="_blank" rel="noopener">WhatsApp</a>` : ""}
          ${siguiente ? `<button class="btn-chico" data-accion="avanzar" data-estado="${esc(siguiente)}">→ ${esc(siguiente)}</button>` : ""}
          <button class="btn-chico" data-accion="editar">Editar</button>
        </div>
      </article>`;
  }).join("");
}

lista.addEventListener("click", async (e) => {
  const btn = e.target.closest("button[data-accion]");
  if (!btn) return;
  const id = btn.closest(".pedido").dataset.id;
  if (btn.dataset.accion === "editar") abrirFormulario(pedidos.find((p) => p.id === id));
  if (btn.dataset.accion === "avanzar") {
    try {
      await updateDoc(doc(refPedidos(), id), { estado: btn.dataset.estado, actualizado: serverTimestamp() });
      toast(`Estado: ${btn.dataset.estado}`);
    } catch (err) { toast("No se pudo actualizar: " + err.message, 5000); }
  }
});

document.querySelectorAll(".tab").forEach((t) => t.addEventListener("click", () => {
  document.querySelectorAll(".tab").forEach((x) => x.classList.remove("activo"));
  t.classList.add("activo");
  filtro = t.dataset.filtro;
  render();
}));
$("#buscar").addEventListener("input", (e) => { texto = e.target.value.trim(); render(); });

// ---------- Formulario ----------
function abrirFormulario(p = null) {
  editandoId = p ? p.id : null;
  form.reset();
  $("#dlg-titulo").textContent = p ? "Editar pedido" : "Nuevo pedido";
  $("#btn-eliminar").classList.toggle("oculto", !p);
  const datos = p || { estado: "Pendiente", fechaPedido: hoyISO() };
  for (const campo of ["cliente", "whatsapp", "detalle", "fechaEntrega", "estado", "monto", "fechaPedido", "notas"]) {
    form.elements[campo].value = datos[campo] ?? "";
  }
  dlg.showModal();
}
$("#btn-nuevo").addEventListener("click", () => abrirFormulario());
$("#btn-cancelar").addEventListener("click", () => dlg.close());

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = form.elements;
  const datos = {
    cliente: f.cliente.value.trim(),
    whatsapp: f.whatsapp.value.trim(),
    detalle: f.detalle.value.trim(),
    fechaEntrega: f.fechaEntrega.value,
    estado: f.estado.value,
    monto: f.monto.value === "" ? null : Number(f.monto.value),
    fechaPedido: f.fechaPedido.value || hoyISO(),
    notas: f.notas.value.trim(),
    actualizado: serverTimestamp()
  };
  dlg.close();
  try {
    if (editandoId) {
      await updateDoc(doc(refPedidos(), editandoId), datos);
      toast("Pedido actualizado");
    } else {
      await addDoc(refPedidos(), { ...datos, creado: serverTimestamp() });
      toast("Pedido agregado");
    }
  } catch (err) { toast("No se pudo guardar: " + err.message, 6000); }
});

$("#btn-eliminar").addEventListener("click", async () => {
  const p = pedidos.find((x) => x.id === editandoId);
  if (!p || !confirm(`¿Eliminar el pedido de ${p.cliente}? No se puede deshacer.`)) return;
  dlg.close();
  try {
    await deleteDoc(doc(refPedidos(), editandoId));
    toast("Pedido eliminado");
  } catch (err) { toast("No se pudo eliminar: " + err.message, 5000); }
});

// ---------- Notificaciones ----------
const esIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
const esInstalada = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
let registroSW = null;

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./firebase-messaging-sw.js").then((r) => { registroSW = r; });
}

function mostrarAviso(html) {
  const a = $("#aviso");
  a.innerHTML = html;
  a.classList.remove("oculto");
}

async function revisarNotificaciones() {
  const btn = $("#btn-notif");
  if (esIOS && !esInstalada) {
    mostrarAviso("📲 Para recibir avisos en iPhone, abre esta página en Safari, toca <b>Compartir → Agregar a inicio</b> y entra desde ese ícono.");
    return;
  }
  if (!(await isSupported())) {
    btn.title = "Este navegador no permite notificaciones";
    return;
  }
  if (Notification.permission === "granted") {
    await registrarToken(false);
  } else if (Notification.permission === "default") {
    mostrarAviso('🔔 Activa las notificaciones para recibir cada mañana el resumen de entregas.<br><button class="btn-chico" id="btn-activar">Activar notificaciones</button>');
    $("#btn-activar").addEventListener("click", activarNotificaciones);
  }
}

async function activarNotificaciones() {
  if (esIOS && !esInstalada) return revisarNotificaciones();
  const permiso = await Notification.requestPermission();
  if (permiso !== "granted") {
    toast("Notificaciones bloqueadas. Puedes activarlas en los ajustes del navegador.", 5000);
    return;
  }
  $("#aviso").classList.add("oculto");
  await registrarToken(true);
}

async function registrarToken(avisar) {
  try {
    const reg = registroSW || await navigator.serviceWorker.ready;
    const messaging = getMessaging(app);
    const token = await getToken(messaging, { vapidKey: self.FIREBASE_VAPID_KEY, serviceWorkerRegistration: reg });
    if (!token) return;
    await setDoc(doc(db, "usuarios", usuario.uid, "tokens", token), {
      creado: serverTimestamp(), dispositivo: navigator.userAgent.slice(0, 200)
    });
    $("#btn-notif").classList.add("activo");
    $("#btn-notif").title = "Notificaciones activas";
    if (avisar) toast("Listo, recibirás el resumen cada mañana");
    onMessage(messaging, (m) => {
      const n = m.notification || {};
      toast(`${n.title || "Aviso"}: ${n.body || ""}`, 7000);
    });
  } catch (err) {
    toast("No pude activar las notificaciones: " + err.message, 6000);
  }
}

$("#btn-notif").addEventListener("click", () => {
  if (window.Notification?.permission === "granted") toast("Las notificaciones ya están activas en este dispositivo");
  else activarNotificaciones();
});
