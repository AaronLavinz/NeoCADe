# NeoCADe — Especificación Técnica de Arquitectura (`SPEC.md`)

> **Proyecto:** NeoCADe — Clon moderno, rápido, multiplataforma y de código abierto de CADe_SIMU  
> **Estándares de referencia:** IEC 60617 (simbología gráfica), IEC 81346 (designadores de referencia `-KM1`, `-Q1`, `-S1`), IEC 61082 (documentación electrotécnica y hojas normalizadas)  
> **Versión de especificación:** `1.0.0`  
> **Estado:** Fase 5 completada — Listo para Fase 6

---

## Índice

1. [Visión y Objetivos de Diseño](#1-visión-y-objetivos-de-diseño)
2. [Arquitectura Tecnológica y Despliegue (Web PWA + Tauri v2)](#2-arquitectura-tecnológica-y-despliegue-web-pwa--tauri-v2)
3. [Interfaz de Usuario: Fidelidad Visual a CADe_SIMU](#3-interfaz-de-usuario-fidelidad-visual-a-cade_simu)
4. [Experiencia de Usuario Moderna (UX Tipo Figma)](#4-experiencia-de-usuario-moderna-ux-tipo-figma)
5. [Formato `.neocade.json`, Compatibilidad `.cad` (CADe_SIMU), Exportaciones y Compartición URL](#5-formato-neocadejson-compatibilidad-cad-cadesimu-exportaciones-y-compartición-url)
6. [Motor de Simulación Multi-Dominio Desacoplado (`src/engine/`)](#6-motor-de-simulación-multi-dominio-desacoplado-srcengine)
7. [Catálogo de Componentes del MVP (Mapeo de Barras y Bornes IEC)](#7-catálogo-de-componentes-del-mvp-mapeo-de-barras-y-bornes-iec)
8. [Estructura de Carpetas del Proyecto](#8-estructura-de-carpetas-del-proyecto)
9. [Plan de Desarrollo Incremental por Fases (Fases 0–11) y Criterios de Aceptación](#9-plan-de-desarrollo-incremental-por-fases-fases-011-y-criterios-de-aceptación)
10. [Estrategia de Testing Obligatoria (Vitest) y Flujo de Trabajo Git](#10-estrategia-de-testing-obligatoria-vitest-y-flujo-de-trabajo-git)

---

## 1. Visión y Objetivos de Diseño

**NeoCADe** nace para ofrecer a centros de Formación Profesional, institutos técnicos, universidades y profesionales de automatización industrial una herramienta de diseño y simulación electrotécnica **inmediatamente familiar para cualquier usuario de CADe_SIMU**, pero construida con ingeniería de software moderna:

1. **Transición sin curva de aprendizaje:** Misma organización espacial de barras, categorías de símbolos, hoja verde normalizada con coordenadas y cajetín docente editable.
2. **Eliminación definitiva de las frustraciones históricas de CADe_SIMU:**
   - Fin de las conexiones fallidas invisibles por desalineación de 1 píxel (coordenadas enteras estrictas sobre rejilla).
   - Navegación fluida a 60 FPS tipo Figma (`Ctrl + Rueda` al cursor, paneo libre, selección múltiple por caja, movimiento y rotación en bloque).
   - Historial `Deshacer / Rehacer` (`Ctrl+Z` / `Ctrl+Y`) atómico, ilimitado e inmune al estado de simulación.
   - Cruces de cables estrictos según IEC 60617: los cruces perpendiculares sin nodo de empalme **jamás** conectan eléctricamente; las derivaciones en T generan su nodo automáticamente.
3. **Despliegue universal para aulas sin permisos de administrador:** Funciona al 100 % offline como PWA en cualquier navegador moderno (Windows, Linux, macOS, Chromebooks), permite compartir circuitos interactivos en **Moodle / Google Classroom** mediante un simple enlace URL comprimido sin servidor (`#circuit=v1.<base64url>` que arranca directamente en modo Simulación y permite alternar a Edición), y se compila de forma nativa con **Tauri v2** en un binario ultraligero (~6–10 MB).

---

## 2. Arquitectura Tecnológica y Despliegue (Web PWA + Tauri v2)

### 2.1 Stack Principal (Base de Código Única)

| Capa | Tecnología | Justificación Arquitectónica |
| :--- | :--- | :--- |
| **Build & Dev Server** | **Vite 6** | Arranque instantáneo, HMR sub-50 ms y empaquetado estático optimizado para PWA y Tauri. |
| **UI & Escena Vectorial** | **React 19 + SVG Vectorial** | Un esquema electrotécnico contiene 50–600 símbolos/cables. Renderizar sobre un `<svg>` con cámara afín `<g transform="...">` y componentes `React.memo` garantiza nitidez infinita a cualquier zoom, *hit-testing* exacto sobre pulsadores e impresión vectorial nativa A4/A3 a PDF. |
| **Lenguaje** | **TypeScript 5.x (`strict: true`)** | `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`. Cero uso de `any`. |
| **Estilos UI** | **Tailwind CSS v4** | Interfaz compacta de alta densidad (barras estilo CAD clásico con acabado limpio y accesible) sin coste de CSS-in-JS en runtime. |
| **Gestión de Estado** | **Zustand** | Tres stores desacoplados (`useDocumentStore` con historial inmutable, `useUiStore` para cámara/selección/herramienta y `useSimulationStore` para el bucle a 60 FPS) con suscripciones atómicas por selector. |
| **Validación y Esquemas** | **Zod** | Validación estricta en tiempo de carga/importación de `.neocade.json`, `.cad` y payloads comprimidos de URL. |
| **Internacionalización (i18n)** | **Diccionarios JSON locales (`src/i18n/`)** | Español por defecto con estructura ligera preparada para `ES`/`EN` desde Fase 2, 100 % offline y sin librerías pesadas. |
| **Testing** | **Vitest** | Ejecución ultrarrápida en Node sin navegador para el motor eléctrico/multi-dominio `src/engine/`, el codec `.cad` y los circuitos de integración. |

### 2.2 Operación 100 % Offline (PWA) y Despliegue Dual (`/` + `/app/`)

- **Despliegue estático en dos builds independientes (`vite.landing.config.ts` + `vite.config.ts`):**
  - **Raíz (`/` → `dist/index.html`):** Landing page bilingüe (`ES`/`EN`, sincronizada con `localStorage` bajo `neocade.locale`), ligera y sin Service Worker, que presenta el proyecto y enlaza a `/app/`. Incluye desregistro automático de cualquier Service Worker heredado en el scope raíz `/`.
  - **Aplicación (`/app/` → `dist/app/index.html`):** Editor y simulador completo con `vite-plugin-pwa` estrictamente acotado a `/app/` (`id`, `start_url`, `scope`, `file_handlers`, `shortcuts` y `navigateFallback: 'index.html'`). Workbox precachea únicamente los artefactos de `dist/app/` (estrategia `CacheFirst`, excluyendo `robots.txt` y `og-image.*`).
- **Prohibición estricta de dependencias en runtime a CDNs externos** (Google Fonts remotas, scripts externos o telemetría): tanto la landing como la aplicación deben abrirse y funcionar sin conexión a Internet en ordenadores de taller aislados.

### 2.3 Preparación Nativa para Escritorio con Tauri v2 (Sin Electron)

Se descarta Electron por su elevado consumo de memoria (~300–500 MB RAM por instancia en equipos modestos de aula) y tamaño de instalador (>120 MB). La arquitectura queda lista para envolverse en **Tauri v2** (Windows WebView2 / Linux WebKitGTK, binario de ~6–10 MB y ~40–70 MB de RAM) mediante un adaptador desacoplado en `src/io/fileAdapter.ts`:

```ts
export interface FileStorageAdapter {
  openDocument(): Promise<{ fileName: string; rawJson: string } | null>;
  saveDocument(rawJson: string, suggestedName: string, existingHandle?: unknown): Promise<{ fileName: string; handle?: unknown } | null>;
  exportPrintPdf(): Promise<void>;
}
```

- **Implementación Web (`webFileAdapter`):** Utiliza *File System Access API* (`window.showOpenFilePicker` / `window.showSaveFilePicker`) en Chromium/Edge para guardado directo sobre el mismo archivo (`Ctrl+S`), con fallback universal mediante `<input type="file" accept=".neocade.json,.cad,.json">` y descarga `Blob` en Firefox/Safari.
- **Implementación Escritorio (`tauriFileAdapter`, Fase 11):** Conecta la misma interfaz a `@tauri-apps/plugin-dialog` y `@tauri-apps/plugin-fs` más asociación de archivos `.neocade.json` y `.cad` del sistema operativo, sin tocar una sola línea de UI ni del motor. El empaquetado Tauri se ejecuta al final del roadmap una vez madura la PWA y los módulos de simulación.

### 2.4 Modo Simulación Limpio y Conmutación `Editar / Simular`

La interfaz separa de forma limpia el espacio de **Edición** del espacio de **Simulación** mediante un conmutador segmentado `Editar / Simular` (atajo equivalente a `Modo -> Edición / Simulación`, `F5`/`F6`) situado a la derecha de los botones **Compartir** y **Ayuda**:

1. **Limpieza visual en Simulación:** Al activar el modo Simulación desaparecen por completo todas las barras de herramientas de edición (`StandardToolbar`, `CategoryToolbar`, `SymbolSubToolbar`, `LeftDrawingToolbar` y `RightColorPalette`), manteniendo únicamente `MenuBar` arriba y `StatusBar` abajo, con **auto-encuadre (`Fit to Sheet`)** automático en la primera entrada a simulación (o al abrir un enlace/documento nuevo) y **memoria independiente de zoom y desplazamiento** entre Edición y Simulación al alternar ambos modos.
2. **Barra dedicada de Simulación (`SimulationToolbar`):** Sustituye a las barras de edición con controles específicos de ejecución: botón alternable `Pausar / Reanudar` (`F7`), `Paso` (`+50 ms`, `F8`, activo en pausa), `Reiniciar` (`t = 0` y rearme de protecciones/fallos), desplegable de **velocidad de simulación** (`0.25x`, `0.5x`, `1x`, `2x`, `5x`), controles de vista (`Zoom +`, `Zoom -`, `Ajustar a hoja`, `Rejilla`), `Compartir`, `Ayuda` y el conmutador `Editar / Simular`.
3. **Apertura de enlaces compartidos (`#circuit=...`):** Cualquier circuito abierto desde un enlace `#circuit=v1.<base64url>` arranca automáticamente en **modo Simulación** (sin barras de edición y encuadrado en ventana), pudiendo pulsar el conmutador `Editar` en cualquier momento para modificarlo libremente.

---

## 3. Interfaz de Usuario: Fidelidad Visual a CADe_SIMU

La pantalla principal en modo editor reproduce fielmente las **7 regiones clásicas** de CADe_SIMU para preservar la memoria muscular de profesores y alumnos:

```text
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│ [Icon] Archivo   Editar   Dibujar   Modo   Ver   Barras   Ventana   Ayuda                │ <- 1. Menú Superior
├──────────────────────────────────────────────────────────────────────────────────────────┤
│ [Nuevo][Abrir][Guardar][Impr] | [Cortar][Copiar][Pegar] | [Z+][Z-][ZFit][:::] |          │
│ [↺][↻] | [🔗 Compartir] [?] | [ Editar | Simular ]                                       │ <- 2. Barra Estándar (o Barra de Simulación al simular)
├──────────────────────────────────────────────────────────────────────────────────────────┤
│ [Alim][Fus][Aut][Cont][Mot][Pot] | [Ctto][Acc][Det][Bob][RelE] | [Log][Lad][Grf][IO]... │ <- 3. Categorías
├──────────────────────────────────────────────────────────────────────────────────────────┤
│ [ L1 ][ L2 ][ L3 ][ N ][ PE ][ L+N ][ 3F ][ 3F+N ][ 3F+N+PE ][ + ][ - ][ +- ][ Trafo ]   │ <- 4. Sub-barra Activa
├───┬──────────────────────────────────────────────────────────────────────────────────┬───┤
│ ↖ │   ┌────── A ─────── B ─────── C ─────── D ─────── E ─────── F ─────── G ─────┐   │ ■ │
│ ╱ │ 1 │  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  │ 1 │ □ │
│ □ │   │  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  │   │ ▨ │
│ ○ │ 2 │  .  .  .     Hoja Normalizada IEC 61082 (Marco Verde Clásico)         .  │ 2 │ ■ │
│ ■ │   │  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  │   │ ■ │
│ ● │ 3 │  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  .  │ 3 │ ■ │
│ 🪣│   ├─────────┬────────┬────────┬─────────┬──────────────────┬─────────┬───────┤   │ ─ │
│ ✎ │ 4 │Dibujado │ Fecha  │ Nombre │ Firmas  │ Entidad          │ Título  │ 1 de 1│ 4 │ ═ │
│ A │   │Comprob. │        │        │         │                  │ Archivo │       │   │ ▬ │
│   │   └─────────┴────────┴────────┴─────────┴──────────────────┴─────────┴───────┘   │   │
├───┴──────────────────────────────────────────────────────────────────────────────────┴───┤
│ X=30, Y=120  |  Zoom: 100%  |  Sel: 0                    │ Diagnóstico OK │ Edición │Stop│ <- 7. Barra Estado
└──────────────────────────────────────────────────────────────────────────────────────────┘
  ^ 5. Barra Dibujo Izq.                     ^ 6. Lienzo y Hoja                        ^ 5b. Paleta Der.
```

### 3.1 Orden Exacto de la Barra de Categorías

1. **Alimentación** (`power`) — *MVP*
2. **Fusibles, seccionadores** (`fuses`) — *MVP*
3. **Automáticos, disyuntores** (`breakers`) — *MVP*
4. **Contactores, interruptores** (`contactors`) — *MVP*
5. **Motores** (`motors`) — *MVP*
6. **Potencia** (`power_blocks`) — *Fase 5 (resistencias, arrancadores, variadores)*
7. **Contactos** (`contacts`) — *MVP*
8. **Accionamientos** (`actuators`) — *MVP*
9. **Detectores** (`detectors`) — *Fase 5 (inductivos, capacitivos, fotoeléctricos, presostatos)*
10. **Bobinas, señalizaciones** (`coils`) — *MVP*
11. **Relés electrónicos** (`electronic_relays`) — *Fase 5*
12. **Lógica** (`logic`) — *Fase 7 (puertas AND/OR/NOT/XOR/NAND/NOR, biestables, relojes, displays 7 seg)*
13. **Ladder** (`ladder`) — *Fase 7 (diagramas KOP simulables en el mismo lienzo)*
14. **Grafcet** (`grafcet`) — *Fase 7 (etapas, transiciones, divergencias y acciones SFC)*
15. **Entrada/Salida (PLC)** (`plc_io`) — *Fase 8 (Siemens LOGO!, S7-1200, Arduino UNO y tablas E/S)*
16. **Actuadores neumáticos** (`pneumatics`) — *Fase 9 (cilindros, válvulas 3/2 y 5/2, electroválvulas, finales de carrera acoplados)*
17. **2D / 3D** (`pictorial`) — *Fase 10 (componentes pictóricos de cuadros eléctricos sincronizados por tag)*
18. **Cables y conexiones** (`wires`) — *MVP*

> **Nota de consistencia visual:** Los botones de categorías planificadas para fases posteriores (`Lógica`, `Ladder`, `Grafcet`, `PLC`, `Neumática`, `2D/3D`) permanecen visibles en su posición habitual con estado deshabilitado limpio y *tooltip* informativo (`"Planificado para Fase X"`), evitando saltos de posición cuando se habiliten.

### 3.2 Hoja Normalizada IEC y Cajetín Editable

- **Geometría de rejilla:** `GRID_STEP = 10` unidades lógicas SVG (`1 paso`). Separación estándar entre polos trifásicos = **`2 pasos` (`20` unidades)** para que las fuentes `3F`, fusibles `3P`, disyuntores `3P`, contactores `3P` y motores `3F` alineen verticalmente sus bornes de forma directa.
- **Formatos soportados (escala normativa ISO 5457 / IEC 60617: `1 paso = 2,5 mm = 10 u.`, `1 mm = 4 u.`):**
  - `A4_LANDSCAPE` (`297 × 210 mm`): `119 × 84` pasos de rejilla (`1190 × 840` u.), zonas `A..H` (8 columnas) × `1..5` (5 filas).
  - `A4_PORTRAIT` (`210 × 297 mm`): `84 × 119` pasos de rejilla (`840 × 1190` u.), zonas `A..F` × `1..7`.
  - `A3_LANDSCAPE` (`420 × 297 mm`): `168 × 119` pasos de rejilla (`1680 × 1190` u.), zonas `A..L` (12 columnas) × `1..7` (7 filas).
- **Estética técnica e ISO 5457:** Marco doble gris técnico (`#52525B`) con banda de referencia de **`5 mm` (`20` u.)** para letras/números (que sumada a los `5 mm` de `@page` al imprimir completa el margen oficial de `10 mm`), marcas de centrado y rejilla interior escalada según el modo de trazo del documento (`dots`, `cross`, `lines` u oculta; cicla con `G` o botón de rejilla, oculta automáticamente al imprimir).
- **Cajetín normalizado fijo (ISO 7200 / ISO 5457 / IEC 61082):** Cuadro de rotulación de tamaño único invariante **`180 × 20 mm`** (**`720 × 80` u.**, múltiplo exacto de `GRID_STEP = 10`, ancho máximo oficial ISO 7200) anclado siempre en la **esquina inferior derecha** del recuadro interior, dejando libre el resto del área con rejilla en `A4_LANDSCAPE` y `A3_LANDSCAPE` (y dejando los `20 mm` de margen de encuadernación libres a la izquierda en `A4_PORTRAIT`). Doble clic sobre el cajetín abre el diálogo rápido de propiedades con las dos filas completas compatibles con CADe_SIMU (`Dibujado`: nombre, fecha y firma; `Comprobado`: nombre, fecha y firma; más `Entidad / Centro Educativo`, `Título`, `Archivo` y `Hoja X de Y`).

---

## 4. Experiencia de Usuario Moderna (UX Tipo Figma)

### 4.1 Navegación de Cámara (60 FPS)

La cámara se modela mediante `{ panX: number, panY: number, zoom: number }` con `zoom ∈ [0.15, 5.0]` y dos herramientas principales de interacción (`pan` por defecto y `select`):

- **Mano inteligente (`pan`, activa por defecto):**
  - Arrastrar con clic izquierdo sobre **espacio en blanco** desplaza el lienzo; un clic simple en vacío limpia la selección.
  - Hacer clic o arrastrar sobre un **componente o cable** lo selecciona y mueve directamente (incluyendo `Shift + clic` y `Ctrl + arrastrar` elástico) **sin abandonar** la herramienta Mano.
- **Seleccionar / Recuadro (`select`, atajo `S`):**
  - Pulsar `S` (o su icono) activa el modo de selección de **un solo uso (*bouncy*)**: tras completar el recuadro o clic de selección, vuelve automáticamente a `pan`. Pulsar `S` de nuevo, `Esc` o clic derecho también devuelven a `pan`.
- **Dos modos de rueda de ratón** (persistidos en `localStorage`, seleccionables en el menú `Ver` y en el botón rápido de la `StatusBar`):
  - **Moderna (por defecto):** `Rueda` hace zoom anclado bajo el cursor (también compatible con `Ctrl + Rueda` / gesto *pinch*); `Shift + Rueda` desplaza horizontalmente.
  - **Clásica:** `Rueda` desplaza verticalmente (o 2D en trackpad); `Shift + Rueda` desplaza horizontalmente; `Ctrl + Rueda` hace zoom anclado bajo el cursor.
  $$x_{\text{world}} = \frac{x_{\text{screen}} - \text{panX}}{\text{zoom}}, \quad \text{panX}' = x_{\text{screen}} - x_{\text{world}} \cdot \text{zoom}'$$
- **`Espacio + Arrastrar` o `Botón central del ratón`:** Paneo libre en cualquier momento, incluso con una herramienta de cable o símbolo activa, sin cancelar la herramienta en curso. En modo **Simulación**, arrastrar con clic izquierdo en cualquier zona no interactiva también desplaza el lienzo.
- **`Ctrl + 0` / Doble clic en botón central:** Encuadrar toda la hoja normalizada en pantalla (*Fit to Sheet*).

### 4.2 Selección Múltiple y Operaciones en Bloque

- **Clic simple:** Selecciona componente, tramo de cable o anotación.
- **`Shift + Clic`:** Añade o alterna elementos en la selección actual.
- **Caja de selección (*Marquee Select*):**
  - Arrastrar de **izquierda a derecha** (rectángulo azul continuo): selecciona elementos **completamente contenidos** dentro del área.
  - Arrastrar de **derecha a izquierda** (rectángulo verde discontinuo, estándar CAD): selecciona elementos **contenidos o intersectados** por el área.
- **Transformaciones sin romper topología:**
  - **Arrastre en bloque:** Mueve todos los componentes, cables y nodos de empalme seleccionados conservando sus desplazamientos relativos sobre la rejilla (`snapToGrid`).
  - **Arrastre elástico ortogonal con cables pegados (`Ctrl + Arrastrar` / `Cmd + Arrastrar` y `Ctrl + Flechas`):** Mantiene conectados de forma estrictamente ortogonal los cables unidos a componentes (individuales o en selección múltiple), nodos de empalme (`JunctionNode`) y segmentos de cable arrastrados (estilo KiCad/EPLAN):
    - El movimiento axial estira o encoge el tramo conectado.
    - El movimiento perpendicular desliza el tramo si su extremo opuesto termina en un codo libre en L (estirando el segmento perpendicular adyacente) o en un **empalme en T limpio de 3 vías** sobre un bus colineal (deslizando el empalme a lo largo del bus y extendiéndolo en línea recta si rebasa sus extremos, evitando codos de 90° innecesarios); solo inserta un codo ortogonal en L si el extremo opuesto está anclado a otro borne o cruce múltiple.
    - **Evasión de cuerpos de componentes y dirección de salida de bornes:** los tramos estirados o re-enrutados respetan la dirección de salida exterior de cada borne (nunca atraviesan de vuelta el cuerpo de un interruptor, contacto o piloto) y rodean automáticamente los componentes evitando solapamientos entre fases y neutro o cortocircuitos accidentales.
    - **Sesión transaccional única (ratón y `Ctrl + Flechas`):** tanto durante el arrastre con ratón como mientras se mantiene pulsado `Ctrl` desplazando con las flechas, se recalcula siempre desde el snapshot inicial de la transacción (evitando fusiones accidentales con cables intermedios o codos residuales al mover ida y vuelta; cancelable con `Esc` y reversible en **1 único paso** con `Ctrl+Z`). Al soltar el ratón o la tecla `Ctrl` se eliminan tramos colapsados de longitud 0 y se fusionan tramos colineales (`mergeCollinearWires`), respetando IEC 60617 sin crear empalmes en cruces ni borrar `JunctionNode` manuales.
  - **Teclas de dirección (`↑ ↓ ← →`):** Desplaza la selección `1 paso` de rejilla (`Shift + Flecha` = `5 pasos`). Combinado con `Ctrl` (`Cmd` en macOS) desplaza manteniendo los cables pegados.
  - **Rotación (`R` / `Shift + R`):** Rota `+90°` / `-90°` cada componente seleccionado (o el componente fantasma antes de colocarlo) manteniendo sus bornes sobre coordenadas enteras de rejilla.
  - **Portapapeles y duplicado inteligente (`Ctrl+C`, `Ctrl+X`, `Ctrl+V`, `Ctrl+D`):**
    - Copia en memoria y en `navigator.clipboard` un bloque JSON tipado (`neocade/clipboard-v1`).
    - Al pegar/duplicar, aplica un desplazamiento de `(+2, +2)` pasos (o pega bajo el cursor si se movió el ratón) manteniendo intactas todas las conexiones internas del bloque.
    - **Pegado literal (`Ctrl+C` / `Ctrl+V`):** pega el bloque exactamente tal cual, conservando intactas todas las etiquetas originales sin renombrar nada.
    - **Duplicado con auto-renombrado (`Ctrl+D`):** actúa como atajo rápido de inserción aplicando las mismas reglas por familia que la paleta — autoincrementa componentes independientes (`-M1` → `-M2`, `-S1` → `-S2`, `-F1` → `-F2`, `-Q1` → `-Q2`, `-H1` → `-H2`, `X0` → `X1`), bobinas dentro de la familia de bobinas (`-KM1` → `-KM2`), contactores de potencia sueltos dentro de la familia de contactores, mantiene fijas las alimentaciones unipolares (`L1`, `L2`, `L3`, `N`, `PE`, `+`, `-`) y los contactos auxiliares sueltos, conserva sin alterar etiquetas personalizadas sin número (`BOMBA`) y rellena el primer hueco libre en etiquetas numeradas (`-S1` + `-S3` → `-S2`). Si un bloque duplicado incluye un maestro y sus contactos esclavos juntos (bobina/relé de fase + contactos/contactor, o relé térmico/guardamotor + contactos `95-96`/`97-98`), los esclavos del bloque siguen automáticamente la nueva etiqueta del maestro.

### 4.3 Deshacer / Rehacer Atómico (`Ctrl+Z` / `Ctrl+Y`)

- El store del documento mantiene `{ past: DocumentSnapshot[], present: DocumentSnapshot, future: DocumentSnapshot[] }` con límite de 100 estados estructurales compartiendo referencias inmutables.
- **Transacciones atómicas de interacción:**
  - `pointerdown` al iniciar un arrastre abre una transacción efímera (`draftSnapshot = present`).
  - `pointermove` muta la vista en tiempo real sin empujar estados a `past`.
  - `pointerup` compara estructuralmente el resultado final con `draftSnapshot`: si hubo cambio real, empuja **exactamente 1 estado** a `past` y limpia `future`; si el usuario pulsa `Esc` a mitad del arrastre, revierte instantáneamente a `draftSnapshot`.
- Las acciones de simulación (pulsar `S1`, avance de temporizadores, disparo de `F1`) viven en `useSimulationStore` y **nunca** ensucian la pila `Undo/Redo`.

### 4.4 Cableado Ortogonal Cómodo y Reglas IEC de Empalme

1. **Snapping estricto a rejilla e imán de bornes:** Al acercarse a un borne (radio de captura visual `0.6 * GRID_STEP`), aparece un halo circular verde indicando enganche exacto a las coordenadas enteras `(gx, gy)` del borne.
2. **Trazado ortogonal en L (2 tramos):** Al hacer clic en el punto origen `(x0, y0)` y mover el cursor a `(x1, y1)`, se previsualiza una ruta en L (`Horizontal → Vertical` o `Vertical → Horizontal`). Pulsar `Espacio` o `Tab` durante el trazado invierte el codo de la L; hacer clic intermedio fija una esquina y permite seguir encadenando tramos; `Clic derecho` o `Esc` finaliza el trazado.
3. **Manguera Trifásica Rápida (`Bus 3F`):** Herramienta de cableado paralelo que traza simultáneamente 3 conductores paralelos separados `2 pasos` de rejilla (`20` u.), permitiendo cablear la línea de fuerza de un motor o inversor de giro en segundos.
4. **Fusión colineal y nodos de empalme automáticos (Uniones en T):**
   - Dos tramos colineales solapados o contiguos del mismo estilo se fusionan automáticamente en un único segmento limpio.
   - Si un cable comienza o termina exactamente sobre un punto interior `(x, y)` de un cable perpendicular existente (unión en **T**), NeoCADe inserta automáticamente un **`JunctionNode` (punto de conexión relleno)** en `(x, y)`.
5. **Cruces sin conexión:** Si un cable pasa de largo cruzando perpendicularmente a otro cable sin detenerse en la intersección, **NO se crea `JunctionNode` y NO existe continuidad eléctrica**. El usuario puede añadir o quitar manualmente un punto de empalme sobre un cruce con la herramienta `Punto de conexión` (`J`).

### 4.5 Tabla Oficial de Atajos de Teclado

| Atajo | Acción |
| :--- | :--- |
| `S` | Alternar entre `Seleccionar / Recuadro` y `Mano` (por defecto) |
| `Esc` | Volver a herramienta `Mano` / Cancelar acción en curso |
| `W` | Activar herramienta `Cable de Fase` |
| `Shift + W` | Activar herramienta `Manguera / Bus Trifásico (3F)` |
| `N` | Activar herramienta `Cable Neutro` |
| `P` | Activar herramienta `Cable Protección PE` |
| `J` | Herramienta `Nodo de empalme` (insertar/alternar en cruce) |
| `T` | Insertar anotación de `Texto` |
| `R` / `Shift + R` | Rotar `+90°` / `-90°` selección o símbolo en cursor |
| `G` | Ciclar modo de rejilla (`Puntos` → `Cruz` → `Cuadrícula` → `Oculta`) |
| `F5` (o botón `▶`) | Iniciar / Reanudar simulación (en modo Selección, `Espacio` queda reservado para paneo) |
| `F6` (o botón `■`) | Detener simulación y volver a modo `Edición` |
| `F7` / `F8` | Pausar simulación / Avanzar 1 paso (`dt = 50 ms`) |
| `Supr` / `Backspace` | Eliminar elementos seleccionados |
| `Ctrl + Z` | Deshacer última operación atómica |
| `Ctrl + Y` | Rehacer operación |
| `Ctrl + C` / `Ctrl + X` / `Ctrl + V` | Copiar / Cortar / Pegar selección |
| `Ctrl + D` | Duplicar selección |
| `Ctrl + A` | Seleccionar todo el esquema |
| `Ctrl + S` / `Ctrl + Shift + S` / `Ctrl + O` | Guardar `.ncad` / Guardar como... / Abrir `.ncad` |
| `Ctrl + P` | Imprimir hoja vectorial A4/A3 (PDF) |
| `Ctrl + 0` / `Ctrl + +` / `Ctrl + -` | Ajustar hoja en ventana / Zoom + / Zoom - |
| `Ctrl + Arrastrar` (`Cmd` en macOS) | Arrastre elástico ortogonal: mover componentes, empalmes o cables manteniendo los cables conectados pegados |
| `Ctrl + ↑ ↓ ← →` (`+ Shift` = 5 pasos) | Mover selección paso a paso manteniendo los cables conectados pegados |
| `Enter` o `Doble clic` | Abrir editor de propiedades/etiqueta (`-KM1`, tiempo `TON`, etc.) del elemento seleccionado |

---

## 5. Formato `.neocade.json`, Compatibilidad `.cad` (CADe_SIMU), Exportaciones y Compartición URL

### 5.1 Esquema Zod Completo (`src/model/schema.ts`)

El formato nativo `.neocade.json` unifica todos los identificadores bajo `neocade` y organiza el contenido en un array `sheets` (`min(1)`): durante el MVP la interfaz opera en modo **hoja única** (correspondencia 1:1 con CADe_SIMU), pero el esquema queda preparado de serie para proyectos multipágina futuros sin romper `schemaVersion: '1.0.0'`.

```ts
import { z } from 'zod';

export const PotentialSchema = z.enum([
  'L1',
  'L2',
  'L3',
  'N',
  'PE',
  'DC_POS',
  'DC_NEG',
]);

export const RotationSchema = z.union([
  z.literal(0),
  z.literal(90),
  z.literal(180),
  z.literal(270),
]);

export const SheetFormatSchema = z.enum([
  'A4_LANDSCAPE',
  'A4_PORTRAIT',
  'A3_LANDSCAPE',
]);

export const StrokeWeightSchema = z.enum([
  'extra_thin',
  'thin',
  'normal',
  'thick',
]);

export const WireStyleSchema = z.enum([
  'PHASE',
  'NEUTRAL',
  'PE',
  'DC_POS',
  'DC_NEG',
  'CUSTOM',
]);

export const TitleBlockSchema = z.object({
  drawnBy: z.string().max(80).default(''),
  checkedBy: z.string().max(80).default(''),
  date: z.string().max(32).default(''),
  checkedDate: z.string().max(32).default(''),
  firm: z.string().max(80).default(''),
  checkedFirm: z.string().max(80).default(''),
  entity: z.string().max(120).default(''),
  title: z.string().max(160).default('Esquema sin título'),
  fileName: z.string().max(120).default('esquema.ncad'),
  sheetNumber: z.string().max(24).default('1 de 1'),
});

export const ComponentInstanceSchema = z.object({
  id: z.string().min(1),
  type: z.string().min(1), // Clave del catálogo, p.ej. 'contactor_3p', 'coil_ton', 'motor_3ph_6t'
  tag: z.string().max(32), // Designador IEC 81346 visible, p.ej. '-KM1', '-S1', '-KT1', '-F1'
  labelOffset: z.object({
    dx: z.number().default(0),
    dy: z.number().default(0),
  }).optional(),
  position: z.object({
    x: z.number().int(), // Coordenada entera de rejilla
    y: z.number().int(),
  }),
  rotation: RotationSchema.default(0),
  mirrorX: z.boolean().default(false),
  props: z.record(
    z.string(),
    z.union([z.string(), z.number(), z.boolean()])
  ).default({}),
});

export const WireSegmentSchema = z.object({
  id: z.string().min(1),
  x1: z.number().int(),
  y1: z.number().int(),
  x2: z.number().int(),
  y2: z.number().int(),
  style: WireStyleSchema.default('PHASE'),
  customColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
}).refine(
  (w) => (w.x1 === w.x2 || w.y1 === w.y2) && !(w.x1 === w.x2 && w.y1 === w.y2),
  { message: 'Cada segmento de cable debe ser estrictamente ortogonal y de longitud no nula.' }
);

export const JunctionNodeSchema = z.object({
  id: z.string().min(1),
  x: z.number().int(),
  y: z.number().int(),
});

export const GraphicAnnotationSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('text'),
    id: z.string().min(1),
    x: z.number().int(),
    y: z.number().int(),
    text: z.string().max(1000),
    fontSize: z.number().min(6).max(72).default(12),
    color: z.string().default('#111827'),
  }),
  z.object({
    kind: z.literal('shape'),
    id: z.string().min(1),
    shape: z.enum(['line', 'rect', 'ellipse']),
    x1: z.number().int(),
    y1: z.number().int(),
    x2: z.number().int(),
    y2: z.number().int(),
    strokeColor: z.string().default('#111827'),
    fillColor: z.string().nullable().default(null),
    strokeWidth: z.number().min(1).max(8).default(1),
    dashed: z.boolean().default(false),
  }),
]);

export const SheetSchema = z.object({
  id: z.string().min(1),
  name: z.string().max(80).default('Hoja 1'),
  sheetFormat: SheetFormatSchema.default('A4_LANDSCAPE'),
  showGrid: z.boolean().default(true),
  gridStyle: z.enum(['dots', 'cross', 'lines']).optional(),
  titleBlock: TitleBlockSchema,
  components: z.array(ComponentInstanceSchema),
  wires: z.array(WireSegmentSchema),
  junctions: z.array(JunctionNodeSchema),
  annotations: z.array(GraphicAnnotationSchema).default([]),
});

export const NeoCadeDocumentSchema = z.object({
  format: z.literal('neocade'),
  app: z.literal('NeoCADe').default('NeoCADe'),
  schemaVersion: z.literal('1.0.0'),
  strokeWeight: StrokeWeightSchema.default('thin'),
  metadata: z.object({
    id: z.string().uuid(),
    title: z.string().max(160).default('Nuevo circuito'),
    createdAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
  }),
  sheets: z.array(SheetSchema).min(1),
});

export type SheetDocument = z.infer<typeof SheetSchema>;
export type NeoCadeDocument = z.infer<typeof NeoCadeDocumentSchema>;
```

### 5.2 Compartición Serverless por URL (`#circuit=...` para Moodle / Classroom)

Para que un docente pueda incrustar o enviar por Moodle/Google Classroom un ejercicio listo para simular sin servidor ni base de datos:

1. **Codificación (`encodeCircuitToUrl`):**
   - Serializa el `NeoCadeDocument` validado a JSON compacto (`JSON.stringify`).
   - Comprime los bytes UTF-8 con la API Web estándar `CompressionStream('deflate')` (con soporte de lectura retrocompatible para `deflate-raw`; 0 dependencias externas, nativo en todos los navegadores modernos, Node y WebViews de Tauri v2).
   - Codifica el binario resultante en `Base64URL` (`-` y `_`, sin padding `=`).
   - Genera una URL limpia sin parámetros query: `https://<host>/#circuit=v1.<base64url>` (si existía un `?mode=` heredado, se elimina automáticamente). Al abrirla, el circuito se carga directamente en **modo Simulación**, permitiendo pasar a **Edición** en cualquier momento con el conmutador `Editar / Simular`.
2. **Decodificación segura (`decodeCircuitFromHash`):**
   - Extrae `window.location.hash` (el fragmento `#` jamás se envía por red a ningún servidor, evitando límites HTTP `414 URI Too Long` en servidores estáticos como GitHub Pages o Nginx y garantizando privacidad total).
   - Limita el tamaño descomprimido máximo a **512 KB** (protección contra *zip bombs*).
   - Valida obligatoriamente el JSON resultante con `NeoCadeDocumentSchema.safeParse()` antes de cargarlo en el store.

### 5.3 Compatibilidad Bidireccional con CADe_SIMU (`.cad` v4.x)

Para garantizar la interoperabilidad con bibliotecas docentes existentes y permitir entregar prácticas en formato CADe_SIMU, NeoCADe incorpora el módulo `src/io/cadesimuCodec.ts` (implementación principal en **Fase 6**, ampliado incrementalmente en Fases 7–10):

```ts
export type CadWarningCode =
  | 'UNSUPPORTED_SYMBOL'
  | 'LOSSY_PROPERTY'
  | 'MULTISHEET_TRUNCATED'
  | 'COORDINATE_CLAMPED'
  | 'DIAGONAL_WIRE_ORTHOGONALIZED';

export interface CadConversionWarning {
  readonly code: CadWarningCode;
  readonly message: string;
  readonly sourceRef?: string;
}

export interface CadImportResult {
  readonly document: NeoCadeDocument;
  readonly warnings: readonly CadConversionWarning[];
}

export interface CadExportResult {
  readonly rawCad: string;
  readonly bytes: Uint8Array;
  readonly warnings: readonly CadConversionWarning[];
}
```

- **Gramática real ingenierizada (CADe_SIMU v3.x / v4.x):** Texto ANSI `Windows-1252` (`latin1`) sin saltos de línea, encabezado por `CADe_SIMU*`, registros de objetos de 25 tokens `*` (26 en bloques neumáticos extendidos `10501`), cabeceras `#` con `typeCode#tag#comment#pin1..pin8`, bloques de configuración/cajetín delimitados por `$$$` y `&&&` (tolerando colas residuales sin truncar tras `$$$&&&`) y rejilla entera estricta en múltiplos de **`CAD_GRID_STEP = 3`** (`1 paso CAD = 3 u.` ↔ `GRID_STEP = 10` en NeoCADe, con compensación ortogonal automática de micro-puentes/recortes para símbolos cuya envergadura difiere entre CADe_SIMU y NeoCADe, como disyuntores `6009`/`6010` de 7 pasos o motores 6B `1001` de 8 pasos).
- **Importación (`.cad` v3.x/v4.x → `NeoCadeDocument`):** Decodifica `UTF-8` / `Windows-1252`, filtra cables degenerados de longitud cero, ortogonaliza cables diagonales con aviso explícito, transforma coordenadas a `GRID_STEP = 10` (promoviendo a `A3_LANDSCAPE` si el esquema excede `A4_LANDSCAPE` sin distorsionar el paso), mapea símbolos eléctricos y emite `warnings[]` explícitos en `CadWarningsModal` ante cualquier símbolo de Fases 7–10 (`10000+`: Lógica, Ladder, Grafcet, PLC LOGO!, Neumática) o propiedad parcial (**cero pérdidas silenciosas**).
- **Exportación (`NeoCadeDocument` → `.cad` v4.x):** Serializa la hoja activa a `rawCad` + `Uint8Array` en `Windows-1252` preservando cajetín ISO, coordenadas, cables (con recorte/puente inverso de bornes), nodos `4001`, designadores y símbolos mapeados. Si el proyecto contiene múltiples hojas o anotaciones exclusivas de NeoCADe, advierte explícitamente al usuario en `CadWarningsModal`.
- **Validación con *Golden Fixtures*:** El codec está cubierto por 12 archivos `.cad` reales en `ejemplos_cadesimu/` y 5 *golden fixtures* de regresión en `tests/io/fixtures/`, verificando validación Zod, simulación eléctrica end-to-end en `src/engine/` y *round-trip* sobre los 3 circuitos clásicos de referencia.

### 5.4 Autoguardado Local, Exportaciones (SVG/PNG/CSV) y Referencias Cruzadas

- **Autoguardado local aislado por sesión (`src/io/autosave.ts`, Fase 4):** Persiste automáticamente el documento de cada pestaña/ventana con *debounce* bajo un `sessionId` propio (`sessionStorage` + borradores `draft:<sessionId>` en `IndexedDB` / `neocade:autosave:v2:<sessionId>` en `localStorage`, con índice podado a 10 borradores y migración automática desde la clave legada `v1`). Coordina sesiones activas vía `BroadcastChannel` para evitar sobrescrituras entre ventanas, duplicar de forma segura pestañas clonadas y permitir múltiples ventanas independientes en la PWA (`launch_handler.client_mode: ['navigate-new', 'auto']`), sin enviar datos fuera del equipo.
- **Exportación de imagen (`src/io/exporters.ts`, Fase 5):** Exporta la hoja normalizada limpia (sin rejilla ni barras de UI) a **SVG vectorial** y **PNG de alta resolución** (`2x`/`3x`) para memorias de prácticas e informes técnicos.
- **Referencias cruzadas IEC 61082 (Fase 5/6):** Calcula y muestra automáticamente bajo cada bobina (`-KM1`, `-KT1`, `-KA1`) la tabla de contactos asociados (tipo NA/NC, bornes y coordenada de hoja/columna, p. ej. `13-14 / B2`, `21-22 / C3`), actualizada en tiempo real al mover componentes.
- **Lista de materiales / BOM (Fase 6):** Genera automáticamente el listado agrupado de aparamenta del esquema (tag, descripción, tipo, cantidad) con exportación directa a **CSV**.

---

## 6. Motor de Simulación Multi-Dominio Desacoplado (`src/engine/`)

### 6.1 Regla de Oro de Aislamiento

Todo el código dentro de `src/engine/` es **TypeScript puro e isomórfico**:
- **PROHIBIDO** importar `react`, `react-dom`, `zustand`, `tailwind` ni acceder a `window`, `document` o `localStorage`.
- El motor recibe una hoja `SheetDocument` (o `NeoCadeDocument`) + un estado de interacción (`EngineInputState`: pulsadores accionados, interruptores conmutados, protecciones disparadas, `dtMs`) y devuelve un `SimulationStepResult` inmutable.

### 6.2 Pipeline Algorítmico por Paso de Simulación

```mermaid
flowchart TD
    A["SheetDocument / NeoCadeDocument + EngineRuntimeState + dtMs"] --> B["Fase A: Extracción Topológica de Rejilla (topology.ts)"]
    B --> C["Fase B: Avance Temporal dtMs en Temporizadores Activos y Acumuladores Térmicos"]
    C --> D["Fase C: Bucle de Relajación de Punto Fijo (iter = 1..32)"]
    D --> E["1. Construir Union-Find (DSU) solo con cables + ramas cerradas (Z = 0)"]
    E --> F["2. Propagar Potenciales de Fuentes (L1, L2, L3, N, PE, DC+, DC-) a cada NetId"]
    F --> G{"3. ¿Algún NetId tiene >= 2 potenciales incompatibles?"}
    G -- "Sí + Hay protección aguas arriba" --> H["Disparar fusible/magnetotérmico en la ruta de fallo y re-iterar punto fijo"]
    G -- "Sí + Sin protección aguas arriba" --> I["Emitir estado FAULT_STOP y resaltar malla en cortocircuito"]
    G -- "No" --> J["4. Evaluar Cargas (Z > 0): Bobinas KM/KA, TON/TOF, Pilotos H, Motores 3T y 6T"]
    J --> K["5. Calcular nuevo estado de contactos acoplados por Tag normalizado"]
    K --> L{"¿Contactos sin cambios respecto a iteración anterior?"}
    L -- "No (y iter < 32)" --> E
    L -- "No (y iter == 32)" --> M["Marcar tags inestables con CHATTERING (oscilación) y cortar bucle"]
    L -- "Sí (Convergencia)" --> N["Emitir SimulationSnapshot inmutable a Zustand / UI SVG"]
```

### 6.3 Fase A: Extracción Topológica sobre Rejilla (`topology.ts`)

Dado el conjunto de segmentos ortogonales `wires`, los nodos explícitos `junctions` y las posiciones mundiales enteras `(tx, ty)` de todos los bornes de los `components`:

1. **Puntos de interés (`splitPoints`):** Se indexan todos los extremos de todos los segmentos `(x1, y1)` y `(x2, y2)`, todas las coordenadas de bornes de componentes `(tx, ty)` y todos los `junctions` `(jx, jy)`.
2. **Detección automática de Uniones en T:** Si un extremo de segmento A o un borne de componente `(px, py)` cae estrictamente en el interior de un segmento B (p. ej. segmento horizontal con `y === py` y `min(x1, x2) < px < max(x1, x2)`), `(px, py)` se registra como **nodo de unión en T automático** (visible en el lienzo como punto de empalme) y subdivide el segmento B en dos sub-segmentos `[(x1, y), (px, py)]` y `[(px, py), (x2, y)]`.
3. **Aislamiento estricto en cruces (+):** Si el segmento horizontal H y el segmento vertical V se cruzan en un punto interior `(cx, cy)` que **no** es extremo de ninguno de los dos, **no** contiene borne de componente y **no** figura en `junctions`, **ninguno de los dos segmentos se subdivide en `(cx, cy)`**. Para distinguir sus nodos en el grafo sin colisión espacial, cada sub-segmento conecta vértices topológicos; en `(cx, cy)` simplemente no existe vértice compartido.

### 6.4 Fase C.1–C.2: Union-Find (DSU) y Separación Conductores vs. Cargas

Cada borne de cada componente y cada vértice de cable recibe un índice entero `nodeIdx ∈ [0, V)`.

- **Elementos Conductores de Impedancia Cero ($Z = 0$) — SÍ ejecutan `dsu.union(u, v)` cuando están cerrados:**
  - Sub-segmentos de cable eléctrico (`u ↔ v`).
  - Fusibles íntegros (`!tripped`).
  - Seccionadores, magnetotérmicos (`PIA`), diferenciales (`ID`) y disyuntores guardamotor cerrados (`closed && !tripped`).
  - Contactos de potencia de contactores (`1-2`, `3-4`, `5-6`, `7-8`) cuyo estado efectivo actual sea `closed`.
  - Contactos auxiliares instantáneos (`13-14` NA, `21-22` NC), temporizados (`67-68`, `55-56`, `57-58`, `65-66`) y térmicos (`95-96` NC, `97-98` NA) cuyo estado efectivo actual sea `closed`.
  - Pulsadores, selectores, setas de emergencia y finales de carrera cuyas cámaras estén cerradas en este instante.
  - Polos pasantes del relé térmico (`1-2`, `3-4`, `5-6`): conducen ($Z \approx 0$ a efectos de malla lógica de potenciales) monitorizando el paso de fases hacia el motor.

- **Elementos de Carga ($Z > 0$) — JAMÁS ejecutan `dsu.union(u, v)` entre sus bornes:**
  - Bobinas de contactor / relé auxiliar (`A1`, `A2`).
  - Bobinas de temporizador `TON`, `TOF`, intermitente (`A1`, `A2`).
  - Pilotos luminosos y señalizadores acústicos (`X1`, `X2`).
  - Devanados de motores trifásicos de 3 bornes (`U1`, `V1`, `W1`) y de 6 bornes (`(U1, U2)`, `(V1, V2)`, `(W1, W2)`), motores monofásicos y motores DC.

Al terminar las fusiones DSU, cada componente conexa tiene un representante `netId = dsu.find(nodeIdx)` y acumula el conjunto de potenciales inyectados por las fuentes conectadas a esa malla:
$$\text{Potentials}(\text{netId}) \subseteq \{\text{L1}, \text{L2}, \text{L3}, \text{N}, \text{PE}, \text{DC\_POS}, \text{DC\_NEG}\}$$

### 6.5 Detección de Cortocircuitos Realista de Taller

Una malla `netId` está en **cortocircuito franco** si contiene dos o más potenciales de alimentación distintos de la familia activa:
- Cortocircuito entre fases: `{L1, L2}`, `{L2, L3}`, `{L1, L3}`, `{L1, L2, L3}`.
- Cortocircuito fase-neutro: `{L1, N}`, `{L2, N}`, `{L3, N}`.
- Cortocircuito DC o mixto AC/DC: `{DC_POS, DC_NEG}` o cualquier mezcla `{L*, DC_*}`.
- Derivación franca a tierra: `{L1, PE}`, `{L2, PE}`, `{L3, PE}` (dispara diferencial `ID` aguas arriba si existe, o magnetotérmico/fusible en esquema TN).

**Respuesta realista de taller (`resolveShortCircuit`):**
1. Se ejecuta una búsqueda en anchura (`BFS`) sobre el subgrafo de impedancia cero entre los bornes de las fuentes en conflicto dentro de `netId`.
2. **Caso 1 — Existe protección aguas arriba en el camino de falta** (fusible, magnetotérmico `PIA`, diferencial `ID` o guardamotor `QM` cuyas aristas internas forman parte de todos o alguno de los caminos simples entre las fuentes en corto):
   - Se dispara la protección más cercana al defecto (o el fusible de la fase afectada): `deviceState.tripped = true`, `deviceState.closed = false`.
   - Se registra un evento de diagnóstico en la barra de estado y un destello visual de arco/disparo sobre el componente protegido (`"⚡ Disparo por cortocircuito (L1 ↔ N) en -Q1"`).
   - Se **re-ejecuta inmediatamente la siguiente iteración del bucle de punto fijo** con la protección ya abierta: la simulación **permanece activa**, permitiendo al estudiante observar qué protección saltó, corregir o rearmar (en caso de magnetotérmico tras eliminar la falta, o sustituir fusible al reiniciar).
3. **Caso 2 — Cortocircuito directo sin protección aguas arriba:**
   - El motor detiene el avance en estado **`FAULT_STOP`**, devuelve la lista exacta de `faultNetIds` y `faultPairs` (p. ej. `['L1', 'L2']`), e ilumina todos los cables de la malla en rojo intenso pulsante (`#EF4444`) con un aviso claro en pantalla (`"⚠️ Cortocircuito directo sin protección (L1 ↔ L2)"`).

### 6.6 Reglas de Acoplamiento IEC 81346 y Evaluación de Cargas

#### Normalización de Etiquetas (`normalizeTag`)
```ts
export function normalizeTag(rawTag: string): string {
  return rawTag.trim().toUpperCase().replace(/^[-=+/]+/, '');
}
```
Así `-KM1`, `KM1` y ` km1 ` resuelven a la clave canónica `'KM1'`:
- **Bobina `-KM1` energizada** → Conmuta todos los bloques de fuerza `-KM1` y todos los contactos auxiliares instantáneos `-KM1` (`13-14` cierra, `21-22` abre).
- **Pulsador compuesto `-S1`** → Si el alumno coloca en una columna un pulsador NA `-S1` y en otra columna un pulsador NC `-S1` (doble cámara), mantener pulsado cualquiera de los dos acciona simultáneamente todas las cámaras con tag normalizado `'S1'`.
- **Linting didáctico no bloqueante:** El motor devuelve `warnings[]` si detecta dos bobinas distintas con el mismo tag (`DUPLICATE_COIL_TAG: 'KM1'`) o un contacto auxiliar cuyo tag no corresponde a ninguna bobina/relé del plano (`ORPHAN_CONTACT_TAG: 'KM3'`).

#### Condición de Excitación de Bobinas y Pilotos (`A1-A2`, `X1-X2`)
Sea $P_1 = \text{Potentials}(\text{net}(T_1))$ y $P_2 = \text{Potentials}(\text{net}(T_2))$ con $\text{net}(T_1) \neq \text{net}(T_2)$:
- Energizada en AC monofásico (`230V`): $(P_1 \cap \{L1, L2, L3\} \neq \emptyset \land N \in P_2)$ o simétrico.
- Energizada en AC bifásico (`400V`): $\exists \phi_a \in P_1, \phi_b \in P_2$ con $\phi_a, \phi_b \in \{L1, L2, L3\}$ y $\phi_a \neq \phi_b$.
- Energizada en DC (`24V`): $(\text{DC\_POS} \in P_1 \land \text{DC\_NEG} \in P_2)$ o polaridad inversa si la carga no es polarizada (bobinas AC/DC estándar y pilotos admiten ambos sentidos salvo LED/bobina con diodo polarizado).

#### Temporizadores `TON` (Conexión) y `TOF` (Desconexión)
- **`TON` (`coil_ton`):**
  - Entrada `energized = true`: `elapsedMs = Math.min(presetMs, elapsedMs + dtMs)`. Salida `timedActive = (elapsedMs >= presetMs)`.
  - Entrada `energized = false`: `elapsedMs = 0`, `timedActive = false` (reseteo instantáneo).
- **`TOF` (`coil_tof`):**
  - Entrada `energized = true`: `armed = true`, `elapsedMs = 0`, `timedActive = true` (activación instantánea al energizar).
  - Entrada `energized = false`: si `armed === true`, `elapsedMs = Math.min(presetMs, elapsedMs + dtMs)` y `timedActive = (elapsedMs < presetMs)`; al alcanzar `presetMs`, `timedActive = false` y `armed = false`.

#### Motores Trifásicos de 3 Bornes (`U1, V1, W1`) y 6 Bornes (`U1, V1, W1 / W2, U2, V2`)

Sea el orden cíclico directo de fases:
$$\text{CW\_TRIPLES} = \{(\text{L1},\text{L2},\text{L3}), (\text{L2},\text{L3},\text{L1}), (\text{L3},\text{L1},\text{L2})\}$$
$$\text{CCW\_TRIPLES} = \{(\text{L2},\text{L1},\text{L3}), (\text{L1},\text{L3},\text{L2}), (\text{L3},\text{L2},\text{L1})\}$$

1. **Motor 3 Bornes (`motor_3ph_3t`):**
   - Si `(U1, V1, W1)` reciben una tupla en `CW_TRIPLES` → `{ state: 'RUNNING_CW', mode: 'DIRECT' }`.
   - Si `(U1, V1, W1)` reciben una tupla en `CCW_TRIPLES` → `{ state: 'RUNNING_CCW', mode: 'DIRECT' }`.
   - Si exactamente 2 de los 3 bornes reciben fases distintas → `{ state: 'PHASE_FAULT', mode: 'NONE' }` (fallo de fase: alerta visual y disparo térmico temporizado si hay relé térmico `-F` en serie).
   - Si ≤ 1 fase presente → `{ state: 'STOPPED', mode: 'NONE' }`.

2. **Motor 6 Bornes (`motor_3ph_6t`, bornes superiores `U1, V1, W1`, bornes inferiores en disposición física IEC `W2, U2, V2`):**
   Devanados internos: $W_U = (U1, U2)$, $W_V = (V1, V2)$, $W_W = (W1, W2)$.
   - **Régimen Estrella (`STAR` / $Y$):**
     - Condición de puente estrella: $\text{net}(U2) = \text{net}(V2) = \text{net}(W2) = \text{net}_\star$ (con $\text{Potentials}(\text{net}_\star) = \emptyset$, o conectado a `N`), o simétricamente puente en `(U1, V1, W1)`.
     - Si `(U1, V1, W1)` reciben `CW_TRIPLES` → `{ state: 'RUNNING_CW', mode: 'STAR' }`.
     - Si `(U1, V1, W1)` reciben `CCW_TRIPLES` → `{ state: 'RUNNING_CCW', mode: 'STAR' }`.
   - **Régimen Triángulo (`DELTA` / $\Delta$):**
     - Cada devanado $(U1, U2)$, $(V1, V2)$, $(W1, W2)$ tiene potenciales de fase distintos en sus extremos formando los 3 pares distintos $\{L1, L2\}$, $\{L2, L3\}$, $\{L3, L1\}$:
     - Si la orientación vectorial de los 3 devanados coincide con `((L1→L2), (L2→L3), (L3→L1))` (o sus rotaciones cíclicas, que es exactamente lo que produce puentear verticalmente `U1-W2`, `V1-U2`, `W1-V2` con `(L1, L2, L3)`) → `{ state: 'RUNNING_CW', mode: 'DELTA' }`.
     - Si dos fases de línea están permutadas (orientación inversa coherente en los 3 devanados, p. ej. `((L2→L1), (L1→L3), (L3→L2))`) → `{ state: 'RUNNING_CCW', mode: 'DELTA' }`.
     - Si los 3 devanados están alimentados a 400 V pero con polaridad de un devanado invertida (error de cableado en bornero) → `{ state: 'WIRING_FAULT', mode: 'NONE' }`.
   - **Fallo de fase en 6 bornes:** 2 fases presentes con cierre en estrella o triángulo incompleto → `{ state: 'PHASE_FAULT', mode: 'NONE' }`.

### 6.7 Coloreado Dinámico de Cables en Tiempo Real

Durante la simulación, cada segmento de cable consulta el `Potentials(netId)` de su malla:

| Potencial Activo en la Malla | Color Dinámico en Simulación | Estilo Visual |
| :--- | :--- | :--- |
| `L1` | `#DC2626` (Rojo vivo) | Trazo `2.2px` |
| `L2` | `#D97706` (Ámbar / Marrón intenso) | Trazo `2.2px` |
| `L3` | `#7C3AED` (Violeta / Fase 3 distinguible) | Trazo `2.2px` |
| `N` (conectado a fuente N) | `#2563EB` (Azul neutro activo) | Trazo `2.0px` |
| `PE` | `#16A34A` / `#EAB308` (Verde-Amarillo) | Discontinuo `4 2` |
| `DC_POS` (`+24V`) | `#E11D48` (Rojo carmín DC) | Trazo `2.2px` |
| `DC_NEG` (`0V`) | `#1E3A8A` (Azul marino DC) | Trazo `2.0px` |
| Sin potencial (abierto/desenergizado) | `#6B7280` (Gris neutro apagado) | Trazo `1.4px` |
| **Cortocircuito (`FAULT`)** | `#EF4444` con halo pulsante | Trazo `3.5px` animado |

### 6.8 Arquitectura Extensible Multi-Dominio (Fases 7–10)

Para soportar todas las funcionalidades avanzadas de CADe_SIMU sin contaminar el núcleo eléctrico del MVP, el motor incorpora un contrato de **sub-motores de dominio (`DomainModule`)** acoplados mediante un **bus de señales normalizadas por etiqueta (`SignalBus`)**:

- **Núcleo Eléctrico (`src/engine/simulator.ts`):** Mantiene intacta su topología, DSU, cortocircuitos y cargas eléctricas. Publica estados de salidas/bobinas (`-Y1`, `I0.0`, etc.) y lee estados de actuadores/contactos mecánicos (`-SQ1`, `Q0.0`, etc.) desde `SignalBus`.
- **Sub-motor Lógico / Ladder / Grafcet (`src/engine/domains/logic/`, `ladder/`, `grafcet/`, Fase 7):** Evalúa puertas digitales, escalones KOP y etapas/transiciones SFC en cada ciclo `dtMs`, publicando salidas digitales y leyendo entradas compartidas por tag.
- **Sub-motor PLC (`src/engine/domains/plc/`, Fase 8):** Modela bornes físicos de entrada/salida de LOGO!, S7-1200 y Arduino UNO: traduce potenciales eléctricos reales en bornes de entrada (`I1..I8`, `I0.0..I0.7`) a variables booleanas del programa Ladder/Grafcet y conmuta contactos de relé o salidas transistor (`Q1..Q4`, `Q0.0..Q0.5`) en el núcleo eléctrico.
- **Sub-motor Neumático (`src/engine/domains/pneumatics/`, Fase 9):** Resuelve redes de aire comprimido (compresor, unidad de mantenimiento, válvulas 3/2 y 5/2 mono/biestables, cilindros de simple y doble efecto con integración cinemática de carrera `0..100 %`). Las electroválvulas leen la excitación de sus bobinas (`-Y1`, `-Y2`) desde el núcleo eléctrico y la posición del vástago activa automáticamente los finales de carrera (`-a0`, `-a1` / `-SQ1`, `-SQ2`) en `SignalBus`.
- **Capa Pictórica 2D / 3D (`src/catalog/pictorial/`, Fase 10):** Es puramente visual y bidireccional respecto al `SignalBus`: los pulsadores/selectores 2D envían eventos de interacción y los contactores/pilotos/cilindros 2D reflejan el estado simulado por tag.

---

## 7. Catálogo Eléctrico Completo (Paridad CADe_SIMU v4.x, 12 Barras / 187 Elementos)

Todos los símbolos cableables del catálogo ubican el 100 % de sus bornes sobre múltiplos enteros de `GRID_STEP = 10` en las 4 rotaciones (`0°`, `90°`, `180°`, `270°`), con designadores IEC 81346 auto-incrementales:

| Categoría (Barra CADe_SIMU) | `type` en Catálogo | Nombre UI | Tag Base | Bornes Normalizados IEC | Rol en Motor |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Alimentación** | `supply_l1..l3`, `supply_n`, `supply_pe`, `supply_pe_ground` | Fases `L1..L3`, Neutro `N`, Tierra `PE` / Protección `⏚` | `L1..PE` | `1` | Fuentes unipolares |
| | `supply_1ph_n`, `supply_1ph_n_pe` | Alimentación `L+N` / `L+N+PE` | `X0` | `L`, `N` (+ `PE`) | Fuente monofásica |
| | `supply_3ph`, `supply_3ph_pe`, `supply_3ph_n`, `supply_3ph_n_pe` | Alimentación `3F` / `3F+PE` / `3F+N` / `3F+N+PE` | `X0` | `L1`, `L2`, `L3` (+ `N`, `PE`) | Fuente trifásica |
| | `supply_dc_pos`, `supply_dc_neg`, `supply_dc_pair`, `battery_dc` | Alimentación `+24V` / `0V` / `+-` / Batería CC | `+`, `-`, `-G1` | `+`, `-` | Fuentes DC |
| | `transformer_1ph`, `transformer_3ph`, `rectifier_bridge`, `psu_ac_dc_1ph`, `psu_ac_dc_3ph`, `diode`, `socket_outlet_1ph` | Transformadores 1F/3F, Puente rectificador, Fuentes AC/DC 1F/3F, Diodo, Toma de corriente | `-T1`, `-G1`, `-V1`, `-X1` | Primario/Secundario aislados | Conversión AC/DC, diodo y enchufe |
| **2. Fusibles / Secc.** | `fuse_1p`, `fuse_1p_n`, `fuse_2p`, `fuse_3p`, `fuse_3p_n` | Fusible `1P` / `1P+N` / `2P` / `3P` / `3P+N` | `-F1` | `1-2` .. `7-8` | Protección fusible ($Z=0$ sano) |
| | `fuse_disconnector_1p`, `1p_n`, `2p`, `3p`, `3p_n` | Seccionador portafusibles `1P` / `1P+N` / `2P` / `3P` / `3P+N` | `-Q1` | `1-2` .. `7-8` | Seccionador + Fusible |
| **3. Automáticos** | `mcb_1p`, `mcb_1p_n`, `mcb_2p`, `mcb_3p`, `mcb_4p` | Magnetotérmico PIA `1P` / `1P+N` / `2P` / `3P` / `4P` | `-F1` | `1-2` .. `7-8` | Protección manual + corto |
| | `rcd_2p`, `rcd_4p` | Interruptor Diferencial `2P` / `4P` | `-QD1` | `1-2`, `3-4` (+ `5-6`, `7-8`) | Protección manual + `PE` |
| | `thermal_relay_3p` | Relé Térmico Bimetálico `3P` | `-F1` | `1-2`, `3-4`, `5-6` | Sensor sobrecarga / falta fase |
| | `motor_breaker_1p`, `1p_n`, `2p`, `3p`, `4p` | Disyuntor `1P` .. `4P` | `-Q1` | `1-2` .. `7-8` | Protección corto + térmico |
| | `spd_1p_n`, `spd_3p_n` | Limitador de sobretensiones `1N` / `3N` | `-FA1` | Líneas + `PE` | Descargador sobretensiones |
| **4. Contactores** | `contactor_1p`, `contactor_2p`, `contactor_3p`, `contactor_4p`, `contactor_3p_arc` | Contactor de Potencia `1P` / `2P` / `3P` / `4P` / `Contactor III` | `-KM1` | `1-2` .. `7-8` | Polos esclavos de tag `KM` |
| | `switch_rotary_1p`, `2p`, `3p`, `4p` | Interruptor Seccionador Manual `1P` .. `4P` | `-QS1` | `1-2` .. `7-8` | Conmutación manual mantenida |
| | `mechanical_interlock` | Enclavamiento Mecánico (`--▽--`) | `-KM1,-KM2` | *(Acoplamiento mecánico)* | Bloqueo mutuo entre contactores |
| **5. Motores** | `motor_3ph_3t`, `motor_3ph_6t` | Motor Trifásico `3B` y `6B (Y/Δ)` | `-M1` | `U1,V1,W1` (+ `W2,U2,V2`), `PE` | Motores 3F directo y $Y/\Delta$ |
| | `motor_1ph`, `motor_1ph_cap`, `motor_3ph_steinmetz` | Motor 1F, 1F Condensador y 3F como Monofásico | `-M1` | `U1,U2` (+ `Z1,Z2`), `PE` | Motores monofásicos / Steinmetz |
| | `motor_3ph_dahlander`, `motor_3ph_2speed`, `motor_3ph_wound_rotor` | Motor Dahlander ($\Delta/YY$), 2 Velocidades y Rotor Bobinado | `-M1` | `1U,1V,1W` / `2U,2V,2W` (`K,L,M`) | Motores 2 vel. y anillos rozantes |
| | `motor_dc_pm`, `motor_dc_shunt`, `motor_stepper_unipolar`, `motor_stepper_bipolar`, `motor_brake`, `linear_actuator` | Motores CC (imán perm. y excit. ind.), Paso a Paso (unipolar/bipolar), Freno y Actuador Lineal | `-M1`, `-YB1` | `A1,A2` (+ `F1,F2`), `A..D`, `1,2` | Motores DC, PAP, freno y lineal (`0..100%` + `SignalBus`) |
| **6. Potencia** | `resistor_1p`, `resistor_3p`, `capacitor_bank_3p` | Resistencias `1P` / `3P` y Batería de Condensadores `3P` | `-R1`, `-C1` | `1-2` .. `5-6` | Pasivos y compensación |
| | `soft_starter_power_3p`, `soft_starter_ctrl_1d/2d`, `vfd_power_1ph/3ph`, `vfd_ctrl_ac`, `soft_starter_3p`, `vfd_3p` | Arrancadores electrónicos y Variadores CA (etapas separadas Fuerza + `CONT` y bloques compactos) | `-U1` | Fuerza `L..U,V,W` + Mando `I1,I2,C` | Electrónica de potencia AC |
| | `dc_drive_1ph/3ph_2w/4w`, `dc_drive_ctrl`, `stepper_driver_basic/2clk/clk_dir` | Variadores CC (`2B` / `4B` + `CONT`) y Controladores Motor Paso a Paso (`2 CLK`, `CLK/DIR`) | `-U1` | Fuerza `L..M1,M2,F1,F2` + `CONT` | Convertidores DC y drivers PAP |
| **7. Contactos** | `contact_no`, `nc`, `no_nc`, `changeover` | Contacto Auxiliar `NA` / `NC` / `NA+NC` / `Conmutado` | `-KM1` | `13-14` / `21-22` / `11-12-14` | Esclavo instantáneo por tag |
| | `contact_ton_no`, `nc`, `no_nc`, `changeover` | Contacto Temporizado Conexión (`TON`) | `-KT1` | `67-68` / `55-56` / `15-16-18` | Esclavo temporizado `TON` |
| | `contact_tof_no`, `nc`, `no_nc`, `changeover` | Contacto Temporizado Desconexión (`TOF`) | `-KT1` | `57-58` / `65-66` / `15-16-18` | Esclavo temporizado `TOF` |
| | `contact_ton_tof_no`, `nc`, `no_nc`, `changeover` | Contacto Temporizado Conexión/Desconexión (`TON/TOF`) | `-KT1` | `67-68` / `55-56` / `15-16-18` | Esclavo temporizado `TON+TOF` |
| **8. Accionamientos** | `pushbutton_pad`, `pushbutton_no`, `nc`, `no_nc`, `changeover` | Botón Pulsador visual y Pulsadores `NA` / `NC` / `NA+NC` / `Conmutado` | `-S1`, `-S0` | `3-4` / `1-2` / `1-2-4` | Actuadores momentáneos |
| | `emergency_stop_no`, `nc`, `no_nc`, `changeover` | Pulsadores Seta `NA` / `NC` / `NA+NC` / `Conmutada` | `-S0` | `3-4` / `1-2` / `1-2-4` | Setas con enclavamiento |
| | `selector_no`, `nc`, `no_nc`, `changeover`, `selector_3pos`, `selector_3way`, `crossover_switch` | Interruptores, Selectores `2/3 Pos.`, Conmutador `I-II-III` y Conmutador de Cruce | `-S2` | `3-4` / `1-2-3-4` | Conmutación rotativa y cruzamiento |
| | `limit_switch_no`, `nc`, `no_nc`, `changeover` | Finales de Carrera `NA` / `NC` / `NA+NC` / `Conmutado` | `-SQ1` | `3-4` / `1-2` / `1-2-4` | Finales de carrera clicables / `SignalBus` |
| | `contact_thermal_no`, `nc`, `no_nc`, `changeover` | Contactos Auxiliares de Relé Térmico `NA` / `NC` / `NC+NA` / `Conmutado` | `-F1` | `97-98` / `95-96` / `95-96-98` | Esclavos de relé térmico / `QM` |
| **9. Detectores** | `detector_inductive_no/nc`, `detector_capacitive_no/nc`, `detector_magnetic_no/nc` | Detectores Inductivos, Capacitivos y Magnéticos `NA` / `NC` | `-B1`, `-B2` | `3-4` / `1-2` | Captadores de proximidad |
| | `photo_barrier`, `photo_emitter`, `detector_photoelectric_no/nc` | Barrera Fotoeléctrica (3 hilos), Emisor y Receptor `NA` / `NC` | `-B3` | `+,-,OUT` / `1-2` / `3-4` | Captadores fotoeléctricos |
| | `pressure_switch_no/nc`, `vacuum_switch_no/nc`, `thermostat_no/nc`, `float_switch_no` | Presostatos, Vacuostatos, Termostatos `NA`/`NC` y Boya de Nivel | `-BP1`, `-BV1`, `-BT1`, `-BL1` | `3-4` / `1-2` | Captadores de proceso |
| **10. Bobinas y Señal.** | `coil_contactor`, `coil_latching`, `impulse_relay`, `coil_solenoid` | Bobina Contactor, Biestable (`S/R`), Telerruptor y Electroválvula | `-KM1`, `-KA1`, `-Y1` | `A1,A2` (+ `A3`) | Bobinas instantáneas / biestables |
| | `coil_ton`, `coil_tof`, `coil_ton_tof`, `coil_flasher`, `coil_pulse_generator`, `coil_time_switch`, `coil_pulse_counter` | Bobinas `TON`, `TOF`, `TON/TOF`, Intermitente, Generador de Pulsos, Interruptor Horario y Contador de Pulsos | `-KT1`, `-KC1` | `A1`, `A2` | Temporizadores y contadores |
| | `pilot_lamp`, `pilot_lamp_flasher`, `bell`, `buzzer`, `siren`, `horn` | Piloto Luminoso / Intermitente, Timbre, Zumbador, Sirena y Bocina | `-H1`, `-HA1` | `X1`, `X2` | Señalización óptica y acústica |
| **11. Relés Elect.** | `ssr_dc_1p`, `ssr_ac_1p`, `ssr_contactor_3p`, `ssr_reversing_3p` | Relés SSR `CC` / `CA`, Contactor SSR `3F` e Inversor SSR `3F` | `-KA1`, `-KM1` | Control + Potencia | Conmutación estática SSR |
| | `phase_loss_relay_n`, `phase_loss_relay`, `phase_sequence_relay_n`, `phase_sequence_relay` | Relés de Falta de Fase y Secuencia de Fase (con y sin Neutro) | `-KF1` | `L1,L2,L3` (+ `N`) / `11-12-14` | Vigilancia trifásica |
| | `overvoltage_protector_2p`, `4p`, `relay_spst`, `relay_spdt` | Protección sobretensiones permanentes `1N`/`3N` y Relés integrados `SPST` / `SPDT` | `-QU1`, `-KA1` | Polos `[U]` / `A1,A2 + 11..14` | Protección `[U]` y relés compactos |
| **18. Cables y Conex.** | *(Trazado + Bornas + Reenvíos)* | Cable Fase, Neutro, PE, `+DC`, `-DC`, Color, Bus 3F, Empalme, Mangueras, Borne cuadrado/redondo, Regletas `2..4P`, Conexión Salida/Entrada | `-W1`, `-X1`, `-X10` | Coordenadas de rejilla | Conductores $Z=0$ y reenvíos por tag |

---

## 8. Estructura de Carpetas del Proyecto

```text
neocade/
├── AGENTS.md                       # Reglas permanentes de arquitectura, calidad y Git
├── SPEC.md                         # Este documento maestro de especificación
├── .gitignore
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── public/
│   ├── icons/                      # Iconos PWA offline (192x192, 512x512, maskable, SVG)
│   └── examples/                   # Circuitos didácticos .neocade.json listos para abrir
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── model/                      # Contratos de datos e invariantes
│   │   ├── schema.ts               # Esquemas Zod (.neocade.json v1.0.0)
│   │   ├── types.ts                # Tipos inferidos y geometría entera de rejilla
│   │   └── grid.ts                 # Transformaciones de pines (rotación 0/90/180/270, mirror)
│   ├── engine/                     # MOTOR PURO TS (CERO dependencias de React/DOM/Zustand)
│   │   ├── index.ts                # API pública del simulador
│   │   ├── signalBus.ts            # Bus de acoplamiento por tag entre núcleo eléctrico y dominios futuros
│   │   ├── dsu.ts                  # Disjoint Set Union (compresión de caminos + rango)
│   │   ├── topology.ts             # Subdivisión ortogonal, uniones en T y aislamiento de cruces
│   │   ├── potentials.ts           # Propagación L1/L2/L3/N/PE/DC y detector de cortocircuitos
│   │   ├── faultProtection.ts      # BFS de disparo realista de fusibles y magnetotérmicos
│   │   ├── tagNormalizer.ts        # Normalización IEC 81346 y avisos de linting eléctrico
│   │   ├── simulator.ts            # Bucle de punto fijo (max 32 iter), chattering y reloj dt
│   │   ├── evaluators/
│   │   │   ├── coilsAndLamps.ts    # Bobinas KM/KA, pilotos H y zumbadores
│   │   │   ├── timers.ts           # Máquinas de estado TON y TOF
│   │   │   ├── thermals.ts         # Relés térmicos y guardamotores
│   │   │   └── motors.ts           # Motores 3 bornes, 6 bornes (Estrella/Triángulo) y 1F
│   │   └── domains/                # Sub-motores puros post-MVP (Fases 7–9)
│   │       ├── logic/              # (Fase 7) Puertas lógicas, biestables, relojes, 7 seg
│   │       ├── ladder/             # (Fase 7) Evaluador KOP / Ladder
│   │       ├── grafcet/            # (Fase 7) Motor secuencial SFC / Grafcet
│   │       ├── plc/                # (Fase 8) LOGO!, S7-1200, Arduino UNO y tablas E/S
│   │       └── pneumatics/         # (Fase 9) Red neumática, válvulas y cinemática de cilindros
│   ├── i18n/                       # Internacionalización ligera 100 % offline (ES por defecto + EN)
│   │   ├── index.ts
│   │   ├── es.json
│   │   └── en.json
│   ├── catalog/                    # Catálogo declarativo IEC 60617
│   │   ├── registry.ts             # Registro tipado por categoría y typeId
│   │   ├── categories.ts           # Definición de las 18 categorías de la barra superior
│   │   ├── symbols/                # Definición de bornes + renderizadores SVG limpios por familia
│   │   └── pictorial/              # (Fase 10) Símbolos 2D/3D realistas sincronizados por tag
│   ├── store/                      # Estado global Zustand
│   │   ├── documentStore.ts        # Documento + transacciones atómicas Undo/Redo + portapapeles
│   │   ├── uiStore.ts              # Cámara Figma, selección, herramienta activa, visibilidad de barras
│   │   └── simulationStore.ts      # Bucle requestAnimationFrame, velocidad (0.25x–5x), reset, interacciones
│   ├── canvas/                     # Lienzo interactivo SVG
│   │   ├── SchematicCanvas.tsx     # Viewport SVG, zoom al cursor, pan, marquee y eventos
│   │   ├── SheetFrame.tsx          # Marco verde IEC 61082 A4/A3, coordenadas y cajetín
│   │   ├── WireLayer.tsx           # Renderizado de cables, colores de potencial y nodos en T
│   │   ├── WirePreviewRouter.tsx   # Enrutador ortogonal en L y bus trifásico en vivo
│   │   ├── ComponentLayer.tsx      # Instancias SVG memoizadas, animaciones de giro/contactos
│   │   └── AnnotationLayer.tsx     # Textos y figuras gráficas no eléctricas
│   ├── components/                 # Interfaz estilo CADe_SIMU
│   │   ├── MenuBar.tsx
│   │   ├── ModeToggle.tsx          # Conmutador segmentado Editar / Simular
│   │   ├── StandardToolbar.tsx
│   │   ├── SimulationToolbar.tsx   # Barra dedicada de simulación (pausa/reanudar, paso, reset, velocidad)
│   │   ├── CategoryToolbar.tsx
│   │   ├── SymbolSubToolbar.tsx
│   │   ├── LeftDrawingToolbar.tsx
│   │   ├── RightColorPalette.tsx
│   │   ├── StatusBar.tsx
│   │   └── modals/                 # Propiedades, Cajetín, Compartir URL, Ejemplos, BOM, Warnings .cad
│   └── io/
│       ├── fileAdapter.ts          # File System Access API + fallback + interfaz Tauri v2
│       ├── autosave.ts             # (Fase 4) Autoguardado local IndexedDB/localStorage
│       ├── urlCodec.ts             # CompressionStream('deflate-raw') <-> Base64URL (#circuit=...)
│       ├── printSheet.ts           # Estilos @media print vectoriales A4/A3 sin barras UI
│       ├── exporters.ts            # (Fase 5/6) Exportación SVG, PNG y BOM CSV
│       └── cadesimuCodec.ts        # (Fase 6+) Importador/Exportador bidireccional .cad v4.x
├── src-tauri/                      # (Fase 11) Configuración Rust mínima Tauri v2
└── tests/
    ├── model/
    │   └── schema.test.ts          # Validación Zod, rechazo de cables diagonales, round-trip URL
    ├── catalog/
    │   └── pinGrid.test.ts         # Invariante: todos los bornes sobre rejilla entera en 4 rotaciones
    ├── io/
    │   ├── fixtures/               # (Fase 6) Golden fixtures .cad reales de CADe_SIMU v4.x
    │   └── cadesimuCodec.test.ts   # (Fase 6) Tests de importación/exportación y warnings .cad
    ├── engine/
    │   ├── dsu.test.ts
    │   ├── topology.test.ts        # Uniones en T automáticas vs cruces perpendiculares aislados
    │   ├── shortCircuit.test.ts    # Disparo realista con PIA/fusible vs FAULT_STOP sin protección
    │   ├── timers.test.ts          # Precisión TON / TOF y reseteos prematuros
    │   └── motors.test.ts          # Giro CW/CCW, Estrella, Triángulo, fallo de fase y corto Y+Δ
    └── circuits/                   # SUITE OBLIGATORIA DE 3 CIRCUITOS DE REFERENCIA
        ├── fixtures/
        │   ├── 01-direct-start.neocade.json
        │   ├── 02-reversing-starter.neocade.json
        │   └── 03-star-delta.neocade.json
        ├── directStart.test.ts
        ├── reversingStarter.test.ts
        └── starDelta.test.ts
```

---

## 9. Plan de Desarrollo Incremental por Fases (Fases 0–11) y Criterios de Aceptación

Cada fase concluye con un commit limpio tras pasar **`npx tsc --noEmit`**, **`npm test`** y **`npm run build`**.

### Fase 0 — Especificación de Arquitectura y Repositorio *(Completada)*
- **Entregables:** Inicialización de Git (`main`), `.gitignore`, `SPEC.md` y `AGENTS.md`.
- **Criterio de aceptación:** Revisión y aprobación explícita del usuario antes de generar el scaffolding de código en Fase 1.

### Fase 1 — Modelo de Datos Zod, Motor Eléctrico (`src/engine/`) y Suite de 3 Circuitos *(Completada)*
- **Alcance:**
  - Configuración inicial del proyecto (`Vite + React + TS strict + Tailwind + Zustand + Zod + Vitest`).
  - Implementación completa de `src/model/` (esquema `neocade` con `sheets[]`) y `src/engine/` (topología de rejilla, DSU, potenciales, disparo realista de protecciones, punto fijo, `TON`/`TOF`, motores de 3 y 6 bornes, más la interfaz `SignalBus` preparada para dominios futuros).
  - Construcción y verificación en Vitest de toda la batería de tests unitarios y de los **3 circuitos obligatorios de prueba** (`01-direct-start`, `02-reversing-starter`, `03-star-delta`).
- **Criterios de aceptación verificables:**
  1. `src/engine/` no contiene ningún import externo al propio motor y `src/model/`.
  2. Los tests demuestran que dos cables que se cruzan sin `JunctionNode` no conducen, que una unión en T sí conduce, que una carga (`A1-A2`) entre `L1` y `N` jamás produce falso cortocircuito, y que un puente directo `L1↔N` dispara el magnetotérmico aguas arriba (o entra en `FAULT_STOP` si no hay protección).
  3. Los 3 circuitos completos en JSON superan todas las transiciones de simulación en Vitest.

### Fase 2 — Interfaz Familiar CADe_SIMU, Hoja Normalizada IEC, i18n y Cámara Tipo Figma *(Completada)*
- **Alcance:**
  - Layout completo fiel a CADe_SIMU (barra de menú, barra estándar/simulación, barra de 18 categorías, sub-barra contextual, barras laterales y barra de estado).
  - Sistema i18n ligero 100 % offline (`src/i18n/es.json` por defecto y `en.json`).
  - Hoja verde normalizada `A4/A3` con rejilla conmutable y cajetín docente editable.
  - Cámara SVG a 60 FPS (`Ctrl+Rueda` al cursor, `Rueda`, `Shift+Rueda`, `Espacio+Arrastrar`, botón central, `Ajustar a hoja`).
  - Catálogo visual SVG limpio de todos los componentes del MVP.
- **Criterios de aceptación verificables:**
  1. Hacer zoom con `Ctrl+Rueda` mantiene inmóvil bajo el puntero la coordenada del plano.
  2. Test automático `tests/catalog/pinGrid.test.ts` verifica que todos los bornes de todos los símbolos del catálogo caen exactamente sobre intersecciones enteras de la rejilla en las 4 rotaciones (`0°`, `90°`, `180°`, `270°`).

### Fase 3 — Edición Moderna en Bloque, Cableado Ortogonal e Historial Atómico *(Completada)*
- **Alcance:**
  - Inserción de símbolos con rotación previa (`R`) y auto-incremento de tags (`-KM1`, `-KM2`...).
  - Enrutador de cables ortogonal en L + herramienta `Manguera Trifásica 3F` + fusión colineal + creación automática de `JunctionNode` en uniones en T.
  - Selección múltiple por caja (*marquee*) y `Shift+Clic`, arrastre en bloque, flechas, `Ctrl+C/X/V/D` (`neocade/clipboard-v1`), edición de propiedades/etiquetas por doble clic y `Undo/Redo` transaccional (`Ctrl+Z` / `Ctrl+Y`).
- **Criterios de aceptación verificables:**
  1. Arrastrar una selección de 15 componentes y cables a lo largo del plano y soltar registra **exactamente 1 paso** en `Ctrl+Z`.
  2. Duplicar un subcircuito conserva intactas todas sus conexiones internas sobre la rejilla.

### Fase 4 — Simulación Interactiva en Vivo, `.neocade.json`, Autoguardado y Compartición por URL *(Completada)*
- **Alcance:**
  - Integración en tiempo real del motor `src/engine/` con el lienzo SVG mediante conmutador `Editar / Simular` y barra dedicada de simulación (`Pausar/Reanudar`, `Paso`, `Reiniciar`, selector de velocidad `0.25x`–`5x`), ocultando todas las barras de edición, auto-encuadrando la hoja al entrar en simulación y restaurando el zoom/posición previos al volver a Edición.
  - Coloreado dinámico de cables por potencial, animación de cierre/apertura de contactos, pulsadores momentáneos (`pointerDown`/`pointerUp`) y mantenidos (`clic`), disparo manual de prueba en relé térmico `-F1`, barra de progreso/cuenta en `TON`/`TOF` y animación visual del rotor de motores (`Horario`, `Antihorario`, `Y`, `Δ`, `Fallo de fase`).
  - Guardado/apertura `.neocade.json` validado con Zod, **autoguardado local** (`IndexedDB`/`localStorage`) con recuperación ante cierre accidental, galería integrada con los 3 circuitos clásicos de ejemplo y generación de enlaces limpios `#circuit=v1.<base64url>` que abren directamente en modo Simulación (editables al instante con el conmutador).
- **Criterios de aceptación verificables:**
  1. Abrir cualquiera de los 3 circuitos de referencia, activar `Simular` e interactuar con `S1` / `S0` / `F1` reproduce el comportamiento eléctrico exacto a 60 FPS (y respeta la velocidad seleccionada).
  2. Abrir una URL `#circuit=v1....` carga el esquema en modo Simulación sin barras de edición, permite simular/hacer zoom sin conexión a servidor y pasar a Edición mediante el conmutador.
  3. Recargar la página tras editar recupera automáticamente el esquema desde el autoguardado local.

### Fase 5 — Impresión Vectorial, Exportación SVG/PNG, Ampliación de Catálogo, Referencias Cruzadas y PWA 100 % Offline *(Completada — Hito PWA Completo)*
- **Alcance:**
  - Herramientas de anotación gráfica (rectángulos de cuadro/armario, líneas discontinuas de agrupación mecánica, textos y paleta de colores).
  - Símbolos adicionales de Fuerza/Mando (detectores inductivos/capacitivos/fotoeléctricos, relés electrónicos de secuencia/falta de fase, variador/arrancador básico).
  - **Referencias cruzadas automáticas IEC** bajo cada bobina (`-KM1`, `-KT1`) actualizadas en vivo.
  - Impresión limpia vectorial A4/A3 (`@media print` ajustado al marco verde de la hoja sin barras de la app), **exportación de imagen SVG y PNG** y configuración completa de **PWA instalable 100 % offline**.
- **Criterios de aceptación verificables:**
  1. `npm run build` genera el Service Worker PWA sin referencias externas; al activar modo *Offline* en DevTools y recargar, la aplicación carga, edita y simula al 100 %.
  2. Las exportaciones SVG y PNG generan un plano nítido sin artefactos de interfaz y las referencias cruzadas coinciden con las coordenadas reales de la hoja.

### Fase 6 — Compatibilidad Bidireccional `.cad` (CADe_SIMU v4.x) y Lista de Materiales (BOM)
- **Alcance:**
  - Implementación de `src/io/cadesimuCodec.ts` para importar y exportar archivos `.cad` de CADe_SIMU v4.x con mapeo determinista de todos los componentes eléctricos disponibles hasta Fase 5, cajetín, cables y nodos.
  - Diálogo de advertencias explícitas (`warnings[]`) cuando un archivo `.cad` contiene símbolos aún no soportados (fases 7–10) o propiedades con pérdida parcial.
  - Generador de **Lista de Materiales (BOM)** agrupada por aparamenta con exportación a **CSV**.
- **Criterios de aceptación verificables:**
  1. Suite `tests/io/cadesimuCodec.test.ts` validada en verde sobre los **golden fixtures `.cad` reales** aportados, verificando importación, simulación en NeoCADe y exportación de vuelta a `.cad` sin pérdidas silenciosas.
  2. El CSV de BOM refleja con exactitud los tags, tipos y cantidades del esquema.

### Fase 7 — Lógica Digital, Ladder (KOP) y Grafcet (SFC)
- **Alcance:**
  - Sub-motores puros en `src/engine/domains/logic/`, `ladder/` y `grafcet/` acoplados mediante `SignalBus`.
  - Habilitación de las categorías **12. Lógica**, **13. Ladder** y **14. Grafcet** en la barra superior: puertas AND/OR/NOT/XOR/NAND/NOR, biestables SR/JK/D, relojes, displays 7 segmentos, contactos/bobinas/temporizadores/contadores KOP, y etapas/transiciones/divergencias/acciones Grafcet.
  - Ampliación de `cadesimuCodec.ts` para mapear símbolos de Lógica, Ladder y Grafcet.
- **Criterios de aceptación verificables:**
  1. Tests unitarios en Vitest validan tablas de verdad de puertas/biestables, evaluación determinista de redes Ladder y evolución de secuencias Grafcet (incluyendo divergencias en O y en Y).
  2. Los 3 circuitos eléctricos obligatorios y tests previos siguen pasando al 100 % sin regresiones.

### Fase 8 — PLCs (Siemens LOGO!, S7-1200, Arduino UNO) y Tablas E/S
- **Alcance:**
  - Sub-motor `src/engine/domains/plc/` y habilitación de la categoría **15. Entrada/Salida (PLC)**.
  - Bloques cableables en el esquema para **Siemens LOGO!**, **Siemens S7-1200** y **Arduino UNO**, conectando potenciales reales en bornes de entrada (`I1..I8`, `I0.0..I0.7`, pines digitales) con programas Ladder/Grafcet del mismo plano y conmutando las salidas físicas (`Q1..Q4`, `Q0.0..Q0.5`) sobre el circuito eléctrico.
  - Panel de **Tabla de E/S** en vivo durante la simulación y ampliación del mapeo en `cadesimuCodec.ts`.
- **Criterios de aceptación verificables:**
  1. Circuito de integración en Vitest: pulsadores físicos cableados a entradas de LOGO!/S7-1200 ejecutan un enclavamiento en Ladder y activan un contactor físico conectado a la salida `Q1` / `Q0.0`.

### Fase 9 — Neumática y Electroneumática
- **Alcance:**
  - Sub-motor puro `src/engine/domains/pneumatics/` y habilitación de la categoría **16. Actuadores neumáticos**.
  - Compresor/fuente de aire, unidad FRL, válvulas 3/2 y 5/2 (accionamiento manual, neumático y electroválvulas monoestables/biestables), reguladores de caudal y cilindros de simple y doble efecto con animación fluida del vástago (`0..100 %`).
  - Acoplamiento automático por etiqueta entre bobinas eléctricas de electroválvulas (`-Y1`, `-Y2`), carrera del cilindro y finales de carrera mecánicos/magnéticos (`-a0`, `-a1`, `-SQ1`, `-SQ2`) en `SignalBus`.
  - Ampliación del mapeo en `cadesimuCodec.ts`.
- **Criterios de aceptación verificables:**
  1. Circuito electroneumático de integración en Vitest (secuencia `A+ A-` / `A+ B+ A- B-`): activar pulsador eléctrico energiza `-Y1`, extiende el cilindro `A` hasta `100 %`, acciona automáticamente `-a1`, dispara el retorno y completa el ciclo determinísticamente.

### Fase 10 — Componentes 2D / 3D Pictóricos
- **Alcance:**
  - Habilitación de la categoría **17. 2D / 3D** con biblioteca SVG pictórica limpia (cuadro/carril DIN, pulsadores reales, selectores, pilotos, contactores, magnetotérmicos, motores y cilindros en vista realista).
  - Sincronización bidireccional por tag a través de `SignalBus`: pulsar un botón 2D acciona el circuito eléctrico y el estado de bobinas/motores/lámparas se refleja en tiempo real sobre su representación 2D/3D.
  - Ampliación del mapeo en `cadesimuCodec.ts`.
- **Criterios de aceptación verificables:**
  1. Un esquema combinado con mando IEC + botonera/cuadro 2D sincroniza estado e interacciones a 60 FPS sin duplicar lógica en la capa visual.

### Fase 11 — Empaquetado Nativo de Escritorio con Tauri v2
- **Alcance:**
  - Inicialización de `src-tauri/` (Tauri v2), conexión de `tauriFileAdapter` (`@tauri-apps/plugin-dialog` y `@tauri-apps/plugin-fs`), menús nativos y asociación de extensiones `.neocade.json` y `.cad` en el sistema operativo.
  - Perfiles de compilación release optimizados (`strip = true`, `lto = true`) para Windows (`.msi` / `.exe`), Linux (`.deb` / `.AppImage`) y macOS (`.dmg`).
- **Criterios de aceptación verificables:**
  1. La aplicación de escritorio abre y guarda archivos `.neocade.json` y `.cad` nativamente sin modificar ningún archivo de `src/engine/` ni de la UI web, manteniendo intacta la compilación PWA.

---

## 10. Estrategia de Testing Obligatoria (Vitest) y Flujo de Trabajo Git

### 10.1 Suite de Tests Unitarios y los 3 Circuitos Obligatorios

Todo cambio en `src/engine/` o `src/model/` debe mantener en verde la siguiente batería mínima en Vitest:

1. **Tests Unitarios del Motor (`tests/engine/`):**
   - `topology.test.ts`: Subdivisión exacta en uniones T; aislamiento total en cruces `+` sin nodo; reconexión al insertar `JunctionNode` explícito; fusión de segmentos colineales.
   - `shortCircuit.test.ts`:
     - Carga (`coil_contactor`) entre `L1` y `N` → energiza sin falso positivo.
     - Cable directo `L1 ↔ N` detrás de `mcb_1p (-Q1)` → `-Q1` pasa a `tripped: true` en el mismo paso y la simulación sigue corriendo sin `FAULT_STOP`.
     - Cable directo `L1 ↔ L2` directo en fuentes sin protección → motor reporta `status: 'FAULT_STOP'` y `faultPairs: [['L1', 'L2']]`.
   - `timers.test.ts`: Comportamiento exacto de `TON` y `TOF` ante pulsos más cortos que `presetMs` y pulsos completos.
   - `chattering.test.ts`: Bobina `-KA1` alimentada a través de su propio contacto NC `-KA1 (21-22)` → corta exactamente en `MAX_ITERATIONS = 32` marcando `chatteringTags: ['KA1']` en `< 2 ms`.

2. **Los 3 Circuitos de Referencia End-to-End (`tests/circuits/`):**
   - **Circuito 1 — Arranque Directo de Motor Trifásico (`directStart.test.ts`):**
     - *Topología:* Fuerza con fuente `3F+PE` → disyuntor/fusibles `-Q1` → contactor `-KM1` → relé térmico `-F1` → motor 3 bornes `-M1`. Mando con `L1` → magnetotérmico mando `-Q2` → contacto térmico NC `-F1 (95-96)` → pulsador paro NC `-S0 (1-2)` → paralelo `[pulsador marcha NA -S1 (3-4) || contacto autoalimentación NA -KM1 (13-14)]` → bobina `-KM1 (A1-A2)` → `N`, más pilotos marcha `-H1` y avería térmica `-H2` por `-F1 (97-98)`.
     - *Verificaciones:* Estado inicial parado → cerrar `-Q1` y `-Q2` → pulsar y **soltar** `-S1` → verificar que `-KM1` queda enclavado y `-M1` gira en `RUNNING_CW` (`DIRECT`) con `-H1` encendido → pulsar `-S0` → `-KM1` cae y `-M1` para → volver a arrancar con `-S1` → disparar relé térmico `-F1` → `-KM1` cae, `-M1` para y se enciende piloto de fallo `-H2` → verificar fallo de fase si se abre un solo fusible de fuerza.
   - **Circuito 2 — Inversión de Giro con Enclavamiento Eléctrico (`reversingStarter.test.ts`):**
     - *Topología:* Fuerza con `-KM1` (secuencia `L1-L2-L3`) en paralelo con `-KM2` (permutando `L1` y `L2` hacia `U1, V1, W1` de `-M1`). Mando con paro `-S0`, rama derecha (`-S1` + enclavamiento `-KM1 (13-14)` + bloqueo cruzado NC `-KM2 (21-22)` → bobina `-KM1`) y rama izquierda (`-S2` + enclavamiento `-KM2 (13-14)` + bloqueo cruzado NC `-KM1 (21-22)` → bobina `-KM2`).
     - *Verificaciones:* Pulsar `-S1` → motor gira en `RUNNING_CW` → mantener pulsado `-S2` sin pasar por paro → gracias al contacto NC `-KM1 (21-22)`, `-KM2` **no** entra, no hay cortocircuito y el motor sigue en `RUNNING_CW` → pulsar `-S0` → motor en `STOPPED` → pulsar `-S2` → motor gira en `RUNNING_CCW` → prueba negativa eliminando el bloqueo NC y forzando ambos pulsadores: el motor detecta instantáneamente el cortocircuito `L1 ↔ L2` y dispara `-Q1`.
   - **Circuito 3 — Arranque Estrella-Triángulo Temporizado (`starDelta.test.ts`):**
     - *Topología:* Motor de **6 bornes** `-M1 (U1,V1,W1 / W2,U2,V2)`, contactor de línea `-KM1`, contactor de estrella `-KM2` (puentea `W2-U2-V2`), contactor de triángulo `-KM3` (conecta `L1-L2-L3` a `W2-U2-V2`), temporizador `-KT1 (TON, 5.0 s)` y contactos cruzados de seguridad NC `-KM2 (21-22)` y `-KM3 (21-22)`.
     - *Verificaciones:* Pulsar marcha `-S1` → entran `-KM1`, `-KM2` y `-KT1`; `-M1` gira en `{ state: 'RUNNING_CW', mode: 'STAR' }` → avanzar simulación `dt = 4900 ms` → sigue en `STAR` → avanzar `dt = 200 ms` (`t = 5100 ms`) → conmuta `-KT1`, abre `-KM2`, cierra `-KM3` en el mismo paso de punto fijo sin solape destructivo y `-M1` pasa a `{ state: 'RUNNING_CW', mode: 'DELTA' }` → pulsar `-S0` o disparar `-F1` → cae todo el sistema a `STOPPED`.

### 10.2 Reglas de Gestión con Git

1. **Verificación previa obligatoria antes de cada commit (a partir de Fase 1):**
   ```bash
   npx tsc --noEmit && npm test && npm run build
   ```
2. **Commits atómicos y descriptivos (Conventional Commits):**
   - `docs: ...`, `feat(engine): ...`, `feat(canvas): ...`, `feat(catalog): ...`, `fix(wiring): ...`, `test(circuits): ...`, `refactor(store): ...`
   - **Nunca mezclar** una refactorización estructural amplia con una nueva funcionalidad en el mismo commit.
