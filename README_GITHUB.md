# Repostería PWA — Pedidos, Porciones y Calendario

Archivos incluidos listos para subir a tu repositorio de GitHub Pages:

- `index.html`: Estructura de inicio (KPIs por entregar y por cobrar), pestañas **Pedidos** y **Calendario**, formulario de distribución de porciones por cliente.
- `styles.css`: Tema oscuro, tipografía limpia, acentos dorados y botones redondeados.
- `app.js`: Sincronización en tiempo real con Firebase Firestore (`onSnapshot` / `updateDoc`), respaldo local en `localStorage`, cálculo estricto de porciones pendientes de cobro y estimado mensual en el calendario.

## Pasos para desplegar
1. Sube `index.html`, `styles.css` y `app.js` a la raíz de tu repositorio en GitHub.
2. En `app.js`, reemplaza `firebaseConfig` con las credenciales de tu proyecto de Firebase.
3. Activa Firestore en modo de producción (o con reglas autenticadas) y verifica que GitHub Pages esté sirviendo la rama principal.
