# Tab Group Links

Extensión ligera (Manifest V3) para Chrome y Brave que extrae todos los enlaces y títulos de cualquier grupo de pestañas abierto en una lista lista para copiar o guardar como `.txt`.

Ejemplo con el formato por defecto (`URL Título`):

```text
https://vimm.net/vault/20073 The World Ends With You
https://vimm.net/vault/25578 Tales of grace f
```

## Funciones

- Lista todos los grupos de pestañas abiertos (en el orden visual de la barra), con autoselección del grupo de la pestaña activa.
- Botón **Copiar** con un clic por grupo y vista previa editable antes de copiar o descargar.
- Descarga directa en archivo `.txt` con el nombre del grupo saneado.
- Selector de formatos:
  - `URL Título` (por defecto)
  - `Título - URL`
  - `Markdown` (`- [Título](URL)`)
  - `Solo URLs`
- Casilla opcional **Limpiar sitio del título** (desactivada por defecto): quita prefijos o sufijos del sitio (como `Vimm's Lair: …` o `… - YouTube`) sin romper subtítulos reales.
- Opción **Todas las ventanas** cuando existen grupos abiertos en otras ventanas.
- Sin dependencias externas ni procesos en segundo plano.

## Instalación en Brave o Chrome

1. Clona este repositorio o descarga el ZIP y descomprímelo en una carpeta que vayas a conservar.
2. Abre `brave://extensions` (en Chrome, `chrome://extensions`).
3. Activa el **Modo de desarrollador** (arriba a la derecha).
4. Pulsa **Cargar descomprimida** y selecciona la carpeta del repositorio (donde está `manifest.json`).
5. Fija **Tab Group Links** en la barra de extensiones.

## Permisos y privacidad

Solo pide dos permisos y no envía datos a ningún servidor:

| Permiso | Uso |
| --- | --- |
| `tabs` | Leer la URL, el título y el orden de las pestañas de cada grupo |
| `tabGroups` | Leer los grupos abiertos, su nombre y su color |

No usa `host_permissions` ni lee el contenido interno de ninguna web. Tus preferencias de formato se guardan únicamente en el `localStorage` local de la extensión.

## Limitaciones conocidas

- La API `chrome.tabGroups` solo ve grupos **abiertos** en ventanas activas; los grupos guardados y cerrados de la barra de marcadores no aparecen hasta abrirlos.
- Si una pestaña está dormida o todavía no ha cargado su título, se muestra solo su URL y aparece un aviso discreto en la vista previa.

## Pruebas

Requiere Node.js 22 o superior (sin dependencias):

```sh
npm test
```

## Licencia

[MIT](LICENSE)
