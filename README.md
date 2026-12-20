# Pedidos · Angol Flies

App para agendar los pedidos de moscas: cliente, WhatsApp, detalle, estado, monto y fecha de entrega.
Funciona en el celular como una app instalada y cada mañana envía una notificación con lo que hay que entregar.

- **GitHub Pages** aloja la app.
- **Firebase** guarda los pedidos (Firestore), maneja el ingreso (Authentication) y entrega las notificaciones (Cloud Messaging).
- **GitHub Actions** revisa los pedidos todos los días a las 8:00 (hora de Chile en verano) y manda el aviso. No requiere el plan pagado de Firebase.

## Qué hace

- Lista de pedidos ordenada por fecha de entrega, con buscador y pestañas Activos / Entregados / Todos.
- Marca en rojo los atrasados y en naranjo los que vencen en 3 días o menos.
- Resumen arriba: atrasados, hoy y mañana, próximos 7 días y monto por entregar.
- Botón de WhatsApp que abre el chat del cliente con un saludo listo.
- Botón para avanzar el estado: Pendiente → En fabricación → Listo para entregar → Entregado.
- Notificación diaria solo si hay pedidos atrasados, para hoy o para mañana.

---

## Instalación (una sola vez, unos 20 minutos)

### 1. Crear el proyecto en Firebase

1. Entra a <https://console.firebase.google.com> y crea un proyecto (por ejemplo `angolflies-pedidos`). Google Analytics no es necesario.
2. **Authentication** → Comenzar → Método de acceso → activa **Google** (elige tu correo como correo de asistencia y guarda).
   Opcional: activa también **Correo electrónico/contraseña** como respaldo, por si el ingreso con Google falla en algún celular.
3. **Firestore Database** → Crear base de datos → modo producción → ubicación `southamerica-east1` (São Paulo).
   En la pestaña **Reglas** pega el contenido de `firestore.rules` y publica.
4. **Configuración del proyecto** (engranaje) → General → Tus apps → ícono `</>` (Web) → registra la app.
   Copia los valores del bloque `firebaseConfig` y pégalos en `firebase-config.js`.
5. **Configuración del proyecto** → **Cloud Messaging** → Certificados push web → **Generar par de claves**.
   Copia la clave y pégala en `FIREBASE_VAPID_KEY` dentro de `firebase-config.js`.
6. **Configuración del proyecto** → **Cuentas de servicio** → **Generar nueva clave privada**.
   Se descarga un archivo `.json`. **No lo subas al repositorio**: va como secreto en el paso 3.

### 2. Subir la app a GitHub

1. Crea un repositorio nuevo en GitHub, por ejemplo `pedidos-angolflies`.
2. Sube todos los archivos de esta carpeta (incluida la carpeta `.github`, que está oculta).
3. En el repositorio: **Settings → Pages** → Source: *Deploy from a branch* → rama `main`, carpeta `/ (root)` → Save.
   En uno o dos minutos la app queda en `https://TU-USUARIO.github.io/pedidos-angolflies/`.
4. En Firebase → Authentication → **Configuración → Dominios autorizados** → agrega `TU-USUARIO.github.io`.

### 3. Activar el aviso diario

En el repositorio: **Settings → Secrets and variables → Actions**.

- Pestaña **Secrets** → New repository secret
  - Nombre: `FIREBASE_SERVICE_ACCOUNT`
  - Valor: todo el contenido del archivo `.json` de la cuenta de servicio.
- Pestaña **Variables** → New repository variable
  - Nombre: `APP_URL`
  - Valor: la dirección de tu app, por ejemplo `https://TU-USUARIO.github.io/pedidos-angolflies/`

### 4. Instalar en el celular

- **Android (Chrome):** abre la dirección, toca **Entrar con Google**, toca **Activar notificaciones** y luego el menú ⋮ → **Instalar app** (o Agregar a pantalla principal).
- **iPhone (Safari, iOS 16.4 o más):** abre la dirección, toca **Compartir → Agregar a inicio**, abre la app desde ese ícono, toca **Entrar con Google** y luego **Activar notificaciones**. En iPhone las notificaciones solo funcionan desde el ícono instalado.

### 5. Probar la notificación

En el repositorio: **Actions → Notificar pedidos → Run workflow** (deja marcada la casilla).
Te llega el resumen al momento, aunque no haya entregas urgentes.

---

## Ajustes

- **Hora del aviso:** en `.github/workflows/notificar.yml`, la línea `cron: "0 11 * * *"` está en hora UTC.
  11 UTC son las 8:00 en Chile en verano y las 7:00 en invierno. Para las 9:00 en verano usa `"0 12 * * *"`.
  GitHub puede atrasar el envío algunos minutos en horas de mucho uso.
- **Repositorio sin cambios por 60 días:** si el repositorio es público, GitHub pausa los trabajos programados. Te avisa por correo y se reactivan con un clic en Actions.
- **Varios celulares:** entra y activa las notificaciones en cada uno; todos reciben el aviso.

## Archivos

| Archivo | Para qué sirve |
| --- | --- |
| `index.html`, `styles.css`, `app.js` | La app |
| `firebase-config.js` | Tus datos de Firebase (los completas tú) |
| `firebase-messaging-sw.js` | Recibe las notificaciones y deja la app usable sin señal |
| `manifest.json`, `icons/` | Ícono y nombre al instalarla en el celular |
| `firestore.rules` | Reglas de seguridad: solo tú ves tus pedidos |
| `scripts/notificar.mjs` | Arma y envía el resumen diario |
| `.github/workflows/notificar.yml` | Programa el envío diario en GitHub Actions |

## Seguridad

- Los datos de `firebase-config.js` son públicos por diseño; lo que protege tus pedidos son las reglas de Firestore y el usuario con contraseña.
- El archivo `.json` de la cuenta de servicio sí es secreto: solo va en GitHub Secrets.
