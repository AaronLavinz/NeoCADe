# NeoCADe

**NeoCADe** es un editor y simulador electrotécnico **open-source**, moderno, multiplataforma y **100 % offline**, inspirado en el flujo de trabajo clásico de **CADe_SIMU** pero construido con tecnología web moderna.

Está diseñado bajo las normas **IEC 60617** (simbología gráfica), **IEC 81346** (designadores de referencia como `-KM1`, `-Q1`, `-S1`) e **IEC 61082** (hojas normalizadas y cajetín), con soporte para el formato nativo `.ncad` / `.neocade.json`, compartición sin servidor mediante URL (`#circuit=v1....`) y compatibilidad bidireccional con archivos `.cad` de CADe_SIMU v4.x.

> Para la especificación arquitectónica completa y el roadmap por fases, consulta [`SPEC.md`](./SPEC.md). Para las invariantes obligatorias de ingeniería, consulta [`AGENTS.md`](./AGENTS.md).

---

## Stack tecnológico y librerías

El proyecto mantiene un conjunto mínimo de dependencias y **cero llamadas a CDNs externos en tiempo de ejecución** para garantizar funcionamiento 100 % offline (PWA instalable en aulas y talleres sin acceso a Internet).

| Categoría | Tecnología / Librería | Versión | Uso en el proyecto |
| :--- | :--- | :--- | :--- |
| **Lenguaje** | **TypeScript** | `^5.8.2` | Tipado estricto (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`). Sin `any`. |
| **UI y renderizado** | **React** + **React DOM** | `^19.0.0` | Interfaz de usuario y renderizado vectorial del esquema sobre `<svg>` nativo con `React.memo`. |
| **Empaquetador y Dev Server** | **Vite** + `@vitejs/plugin-react` | `^6.2.2` | Desarrollo rápido con HMR y compilación estática dual (landing + app PWA). |
| **Estilos** | **Tailwind CSS** + `@tailwindcss/vite` | `4.0.17` | Estilos utilitarios de alta densidad para barras tipo CAD sin CSS-in-JS en runtime. |
| **Estado global** | **Zustand** | `^5.0.3` | Stores desacoplados para documento/historial, estado de UI/cámara y bucle de simulación. |
| **Validación de esquemas** | **Zod** | `^3.24.2` | Validación en runtime de documentos `.ncad` / `.neocade.json`, portapapeles y payloads de URL. |
| **PWA / Offline** | **vite-plugin-pwa** (Workbox) | `^0.21.2` | Generación de manifest, *Service Worker* y precaché offline acotado a `/app/`. |
| **Testing** | **Vitest** | `^3.0.9` | Tests unitarios y de integración en Node para el motor eléctrico, catálogo, I/O y circuitos. |

### APIs nativas del navegador utilizadas (sin librerías extra)

- **SVG vectorial:** toda la escena del plano se renderiza en `<svg>` con cámara afín (`panX`, `panY`, `zoom`) para mantener nitidez infinita, *hit-testing* exacto e impresión vectorial directa (`@media print`).
- **CompressionStream (`deflate-raw`):** compresión y descompresión de circuitos en enlaces compartibles (`#circuit=v1.<base64url>`).
- **File System Access API:** apertura y guardado directo de archivos en navegadores compatibles, con *fallback* estándar mediante `<input type="file">` y descarga `Blob`.
- **i18n propio (`src/i18n/`):** diccionarios JSON locales (`es.json` por defecto y `en.json`), sin dependencias externas.

---

## Arquitectura de compilación dual

NeoCADe genera dos aplicaciones estáticas independientes dentro de `dist/`:

- **Landing page (`/` → `dist/`):** configurada en [`vite.landing.config.ts`](./vite.landing.config.ts) con entrada en [`landing/index.html`](./landing/index.html) y [`src/landing/`](./src/landing/). Es ligera, bilingüe (`ES`/`EN`) y no registra *Service Worker*.
- **Editor y simulador PWA (`/app/` → `dist/app/`):** configurado en [`vite.config.ts`](./vite.config.ts) con entrada en [`index.html`](./index.html) y [`src/main.tsx`](./src/main.tsx). Incluye `vite-plugin-pwa` con precaché offline y soporte de *File Handlers* para `.ncad` y `.cad`.

---

## Estructura del proyecto

```text
neocade/
├── AGENTS.md                  # Invariantes de ingeniería, calidad y reglas de Git
├── SPEC.md                    # Especificación técnica y roadmap por fases (Fases 0–11)
├── index.html                 # Entrada HTML de la aplicación (/app/)
├── landing/                   # Entrada HTML/TSX de la landing page (/)
├── public/                    # Activos estáticos (iconos PWA, favicon, robots.txt)
├── ejemplos_cadesimu/         # Ejemplos reales .cad y .ncad para pruebas y validación
├── vite.config.ts             # Configuración de Vite, Vitest y PWA para /app/
├── vite.landing.config.ts     # Configuración de Vite para la landing en /
├── tsconfig.json              # Configuración estricta de TypeScript
├── src/
│   ├── main.tsx               # Punto de entrada de la app React
│   ├── App.tsx                # Layout principal (barras CAD, lienzo y modales)
│   ├── model/                 # Contratos de datos, esquemas Zod y geometría de rejilla
│   ├── engine/                # Motor de simulación en TypeScript puro (sin React ni DOM)
│   ├── catalog/               # Catálogo declarativo de símbolos IEC 60617 y registro
│   ├── store/                 # Estado global Zustand (documento, UI y simulación)
│   ├── canvas/                # Lienzo SVG interactivo, cámara, cableado y capas
│   ├── components/            # Barras de herramientas, menús, barra de estado y modales
│   ├── io/                    # Persistencia, autoguardado, codec .cad, URL, impresión y exportación
│   ├── i18n/                  # Diccionarios ES/EN, atajos y hook useTranslation
│   └── landing/               # Componentes y estilos de la página de presentación
└── tests/
    ├── model/                 # Tests de validación de esquemas Zod
    ├── catalog/               # Verificación de alineación de bornes a la rejilla en 4 rotaciones
    ├── engine/                # Tests unitarios del motor (DSU, topología, cortos, temporizadores, motores)
    ├── circuits/              # Tests end-to-end de circuitos completos (arranque directo, inversor, Y/Δ)
    ├── canvas/                # Tests de cámara, geometría, cableado, referencias cruzadas y cajetín
    ├── store/                 # Tests de edición, anotaciones, navegación UI y store de simulación
    ├── io/                    # Tests del codec .cad, URL codec, autoguardado, diagnósticos y PWA
    └── i18n/                  # Consistencia entre diccionarios de traducción
```

### Detalle de los módulos principales en `src/`

#### 1. `src/model/` — Modelo de datos y geometría
Define la estructura canónica de un circuito y las utilidades de rejilla:
- `schema.ts`: esquemas **Zod** del formato `.neocade.json` / `.ncad` (`schemaVersion`, hojas `sheets[]`, componentes, cables, nodos de empalme, anotaciones y cajetín).
- `types.ts`: tipos TypeScript inferidos desde los esquemas y constantes de geometría.
- `grid.ts`: operaciones sobre la rejilla entera (`GRID_STEP = 10`) y transformación de bornes en las 4 rotaciones (`0°`, `90°`, `180°`, `270°`).
- `componentSpecs.ts`: propiedades configurables y especificaciones por tipo de componente.

#### 2. `src/engine/` — Motor de simulación puro
Es el núcleo eléctrico del simulador. **Regla estricta:** tiene cero imports de `react`, `react-dom`, `zustand`, CSS o APIs del DOM (`window`, `document`, `localStorage`), lo que permite testearlo directamente en Node y reutilizarlo en cualquier entorno.
- `topology.ts` y `dsu.ts`: subdivisión ortogonal de cables, uniones en **T** automáticas, aislamiento de cruces sin `JunctionNode` (IEC 60617) y agrupación de nodos con *Disjoint Set Union* (`UnionFind`). Los conductores de impedancia cero se unen en `UnionFind`; las cargas (bobinas, pilotos, motores) nunca unen sus bornes.
- `potentials.ts` y `faultProtection.ts`: propagación de potenciales (`L1`, `L2`, `L3`, `N`, `PE`, `+DC`, `-DC`), detección de cortocircuitos y disparo realista de protecciones aguas arriba (fusibles, magnetotérmicos, diferenciales) o parada `FAULT_STOP` si no hay protección.
- `simulator.ts`: bucle de punto fijo (con detección de *chattering* y avance de reloj `dt`).
- `evaluators/`: evaluadores especializados para bobinas/pilotos (`coilsAndLamps.ts`), temporizadores `TON`/`TOF` (`timers.ts`), relés térmicos (`thermals.ts`) y motores 1F/3F/Y-Δ/CC (`motors.ts`).
- `signalBus.ts` y `tagNormalizer.ts`: normalización de tags IEC 81346 y bus de señales por etiqueta preparado para acoplar futuros sub-motores (Lógica, Ladder, Grafcet, PLC, Neumática) sin contaminar el núcleo eléctrico.

#### 3. `src/catalog/` — Catálogo de símbolos IEC 60617
- `categories.ts` y `registry.ts`: definición de las categorías de la barra superior y registro tipado de cada símbolo.
- `symbols/`: familias de componentes (`power`, `fuses`, `breakers`, `contactors`, `motors`, `powerBlocks`, `contacts`, `actuators`, `detectors`, `coils`, `electronicRelays`, `wires`). Todos los bornes deben caer en coordenadas múltiplos de `GRID_STEP = 10` en las 4 rotaciones (verificado automáticamente por `tests/catalog/pinGrid.test.ts`).

#### 4. `src/store/` — Estado global (Zustand)
Separado en tres stores con responsabilidades claras:
- `documentStore.ts` (+ `editActions.ts`, `fileActions.ts`, `clipboard.ts`, `tagGenerator.ts`): documento activo, historial transaccional `Undo/Redo` (`Ctrl+Z` / `Ctrl+Y`), portapapeles tipado `neocade/clipboard-v1` y autogeneración de tags IEC.
- `uiStore.ts`: cámara (`panX`, `panY`, `zoom`), selección múltiple, herramienta activa, rejilla y visibilidad de barras.
- `simulationStore.ts`: ciclo `requestAnimationFrame`, velocidad de simulación (`0.25x`–`5x`), pausa/paso a paso e interacciones del usuario (pulsadores, disyuntores, disparo de térmicos). Nunca ensucia el historial de edición.

#### 5. `src/canvas/` — Lienzo interactivo SVG
- `SchematicCanvas.tsx`: contenedor principal del viewport SVG, gestión de cámara estilo Figma, selección por recuadro y eventos de ratón/teclado.
- `SheetFrame.tsx` y `sheetMetrics.ts`: hoja normalizada IEC 61082 (`A4` / `A3`), rejilla y cajetín editable.
- `ComponentLayer.tsx`, `WireLayer.tsx`, `AnnotationLayer.tsx`: capas memoizadas de símbolos, cables coloreados por potencial y anotaciones.
- `wiring.ts`, `WirePreviewRouter.tsx`, `rubberBand.ts`, `geometry.ts`, `crossReferences.ts`: enrutado ortogonal en L, bus trifásico, arrastre elástico con cables pegados (`Ctrl + Arrastrar`) y cálculo en vivo de referencias cruzadas IEC.

#### 6. `src/components/` — Interfaz estilo CADe_SIMU
Reproduce la disposición clásica de barras (`MenuBar`, `StandardToolbar`, `SimulationToolbar`, `CategoryToolbar`, `SymbolSubToolbar`, `LeftDrawingToolbar`, `RightColorPalette`, `StatusBar`, `ModeToggle`) junto con los diálogos en `src/components/modals/` (propiedades de componente/anotación, cajetín, compartir URL, galería de ejemplos, atajos de teclado y avisos de importación `.cad`).

#### 7. `src/io/` — Entrada/Salida y compatibilidad
- `fileAdapter.ts`: adaptador agnóstico de plataforma para abrir/guardar archivos (preparado para conectar Tauri v2 en escritorio sin modificar UI ni motor).
- `cadesimuCodec.ts` y `cadesimuSymbolMap.ts`: importación y exportación bidireccional de archivos `.cad` de CADe_SIMU v4.x con reporte explícito de `warnings[]`.
- `urlCodec.ts`: codificación y decodificación de circuitos en el hash de la URL (`#circuit=v1....`).
- `autosave.ts`: persistencia local automática para recuperar el trabajo tras recargar.
- `exporters.ts` y `printSheet.ts`: exportación a SVG/PNG e impresión vectorial limpia A4/A3.
- `diagnostics.ts` y `examples.ts`: diagnósticos del esquema y circuitos didácticos integrados.

---

## Puesta en marcha

### Requisitos

- **Node.js** 20 o superior (recomendado LTS) y **npm**.

### Instalación y comandos

```bash
# 1. Instalar dependencias
npm install

# 2. Iniciar servidor de desarrollo de la aplicación (/app/)
npm run dev

# 3. Iniciar servidor de desarrollo de la landing page (/)
npm run dev:landing
```

### Scripts disponibles

| Comando | Descripción |
| :--- | :--- |
| `npm run dev` | Levanta el editor/simulador en modo desarrollo (Vite). |
| `npm run dev:landing` | Levanta la landing page en modo desarrollo. |
| `npm test` | Ejecuta toda la suite de tests de Vitest una vez. |
| `npm run test:watch` | Ejecuta Vitest en modo observación. |
| `npm run typecheck` | Comprueba tipos con TypeScript (`tsc --noEmit`). |
| `npm run build` | Verifica tipos y compila tanto la landing (`dist/`) como la app PWA (`dist/app/`). |
| `npm run build:app` | Compila únicamente la aplicación PWA en `dist/app/`. |
| `npm run build:landing` | Compila únicamente la landing en `dist/`. |
| `npm run preview` | Previsualiza localmente el build de producción. |

---

## Cómo colaborar

¡Las contribuciones son bienvenidas! Antes de abrir un *Pull Request*, ten en cuenta estas pautas del proyecto:

1. **Lee la documentación de referencia:** revisa [`SPEC.md`](./SPEC.md) para entender la arquitectura y el estado del roadmap, y [`AGENTS.md`](./AGENTS.md) para conocer las reglas permanentes del repositorio.
2. **Respeta el aislamiento del motor:** si modificas `src/engine/`, no importes nada de React, Zustand ni del DOM.
3. **Mantén la alineación a rejilla:** si añades o editas símbolos en `src/catalog/`, todos sus bornes deben quedar en múltiplos enteros de `GRID_STEP = 10` en las 4 rotaciones (`tests/catalog/pinGrid.test.ts` lo verifica automáticamente).
4. **No hardcodees textos visibles ni dependencias externas:** toda cadena de interfaz debe ir en `src/i18n/es.json` y `src/i18n/en.json`, y la app debe seguir funcionando 100 % offline sin CDNs.
5. **Valida siempre antes de enviar cambios:** ningún cambio se considera listo sin pasar en verde estos tres comandos:

```bash
npx tsc --noEmit
npm test
npm run build
```

6. **Commits limpios:** usa el formato *Conventional Commits* (`feat(engine): ...`, `fix(canvas): ...`, `test(circuits): ...`, `docs: ...`) y mantén separados los refactors grandes de las nuevas funcionalidades.

---

## Licencia

Distribuido bajo la licencia **Apache License 2.0**. Consulta el archivo [`LICENSE`](./LICENSE) para más detalles.
