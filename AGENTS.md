# NeoCADe — Reglas Permanentes de Ingeniería (`AGENTS.md`)

Este archivo define las invariantes técnicas obligatorias para cualquier agente o desarrollador que trabaje en **NeoCADe**. Consulta siempre `SPEC.md` como fuente de verdad arquitectónica.

## 1. TypeScript Estricto y Calidad de Código
- Mantener siempre en `tsconfig.json`: `strict: true`, `noUncheckedIndexedAccess: true` y `exactOptionalPropertyTypes: true`.
- **Prohibido** usar `any`, `@ts-ignore` o aserciones inseguras sin validación previa.
- Validar toda entrada externa (`.neocade.json`, archivos `.cad` de CADe_SIMU, portapapeles `neocade/clipboard-v1` y payload `#circuit=...` de la URL) mediante los esquemas **Zod** de `src/model/schema.ts`.
- Mantener la aplicación **100 % funcional offline**: nunca añadir llamadas en runtime a CDNs externos (fuentes, iconos o scripts remotos).
- **Internacionalización (`src/i18n/`) y documentación:** no hardcodear cadenas visibles de UI fuera de los diccionarios locales (`es.json` por defecto y `en.json`). Mantener `SPEC.md` sincronizado ante cualquier cambio de contrato, esquema o fase.

## 2. Aislamiento Estricto y Extensibilidad del Motor (`src/engine/`)
- `src/engine/` es **TypeScript puro**: **cero imports** de `react`, `react-dom`, `zustand`, CSS o APIs del DOM (`window`, `document`, `localStorage`).
- Separar siempre **conductores de impedancia cero** (se unen en `UnionFind`) de **cargas** (bobinas, temporizadores, pilotos, motores — nunca unen sus bornes en `UnionFind`).
- Respetar estrictamente la geometría entera de rejilla (`GRID_STEP = 10`) y la norma **IEC 60617**:
  - Las derivaciones en T generan nodo de empalme y conectan eléctricamente.
  - Los cruces perpendiculares sin `JunctionNode` explícito **nunca** conectan eléctricamente.
- Ante cortocircuitos (`L1↔N`, `L1↔L2`, etc.), aplicar el comportamiento **realista de taller**: disparar la protección aguas arriba (fusible/magnetotérmico/diferencial) si existe en la ruta de falta, o pasar a `FAULT_STOP` resaltando la malla si no hay protección.
- **Extensibilidad multi-dominio:** los sub-motores de fases posteriores (`src/engine/domains/logic/`, `ladder/`, `grafcet/`, `plc/`, `pneumatics/`) deben ser módulos puros de TypeScript acoplados exclusivamente mediante `SignalBus` (etiquetas/señales normalizadas), sin contaminar el núcleo eléctrico ni romper sus tests.

## 3. Invariantes del Catálogo SVG y Compatibilidad `.cad`
- **Alineación obligatoria de bornes:** todo símbolo de `src/catalog/` debe ubicar el 100 % de sus bornes sobre coordenadas enteras múltiplos de `GRID_STEP = 10` en las 4 rotaciones (`0°`, `90°`, `180°`, `270°`), verificado automáticamente en `tests/catalog/pinGrid.test.ts`.
- **Codec CADe_SIMU (`src/io/cadesimuCodec.ts`):** la conversión bidireccional `.cad` v4.x ↔ `.neocade.json` debe ser determinista, **nunca perder información en silencio** (emitir `warnings[]` explícitos por cada elemento o propiedad no soportada) y cubrirse con pruebas de regresión sobre *golden fixtures* reales en `tests/io/fixtures/`.

## 4. Verificación Obligatoria Antes de Cerrar Cualquier Hito
A partir de la Fase 1, **ningún cambio o fase se considera terminado** sin ejecutar y pasar en verde los tres comandos siguientes:

```bash
npx tsc --noEmit
npm test
npm run build
```

## 5. Disciplina de Git
- **No hacer commits automáticos.** Al completar cada fase o cambio verificado, **dejar al usuario el comando `git add ... && git commit -m "..."` listo para copiar y pegar**, usando commits **limpios, atómicos y descriptivos** (formato Conventional Commits: `feat(engine): ...`, `fix(canvas): ...`, `test(circuits): ...`, `docs: ...`), para que el usuario decida si comitear o no.
- **Commits acumulativos durante la conversación:** a no ser que el usuario indique explícitamente que ya ha ejecutado el commit, asumir que **no lo ha hecho** y que lo ejecutará al terminar la conversación; ir acumulando los archivos modificados en un mismo comando `git add ... && git commit -m "..."` en cada iteración o corrección.
- **Excepción para `AGENTS.md` y `SPEC.md`:** los cambios en `AGENTS.md` o `SPEC.md` siempre deben ir en **commits separados** (nunca mezclados con el commit de código).
- **No mezclar nunca** refactorizaciones grandes con nuevas funcionalidades en el mismo commit.
- No subir artefactos generados (`dist/`, `node_modules/`, `coverage/`, `src-tauri/target/`).
