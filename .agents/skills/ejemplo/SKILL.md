---
name: ejemplo
description: >-
  Detecta nuevos archivos .cad en ejemplos_cadesimu/, comprueba su importación y
  exportación bidireccional en NeoCADe, pide confirmación y capturas comparativas
  de CADe_SIMU y NeoCADe si hay fallos, e itera sobre el codec hasta que el usuario
  confirme que el ejemplo funciona al 100 %. Activar con /ejemplo o cuando el usuario
  añada o depure archivos .cad reales.
---

# Skill `/ejemplo` — Validación y Depuración Iterativa de Ejemplos `.cad`

Usa este procedimiento cada vez que el usuario invoque `/ejemplo` o añada nuevos esquemas de CADe_SIMU en `ejemplos_cadesimu/` para comprobar o depurar la compatibilidad bidireccional `.cad` ↔ NeoCADe.

## Flujo de Trabajo Obligatorio

### Paso 1 — Detectar nuevos archivos en `ejemplos_cadesimu/` y analizar su estructura
1. Ejecuta `git status --short ejemplos_cadesimu/` y lista `ejemplos_cadesimu/` para identificar archivos nuevos, modificados o sin extensión `.cad` que todavía no figuren en `ejemplos_cadesimu/README.md`.
   - Si el usuario subió un archivo sin extensión que empieza por `CADe_SIMU*`, avísale y propón normalizar su nombre con extensión `.cad`.
   - Si no hay archivos nuevos, pregunta al usuario qué archivo existente de `ejemplos_cadesimu/` (o qué `.cad` exportado) quiere depurar.
2. Ejecuta el script de inspección sobre cada archivo nuevo o indicado:
   ```bash
   python3 .agents/skills/ejemplo/scripts/inspect_cad.py ejemplos_cadesimu/<archivo.cad>
   ```
   Esto extrae automáticamente:
   - Codificación, número de registros, rangos de coordenadas y verificación de múltiplos de `3`.
   - Todos los `(typeCode, orientFlag)` presentes y cuáles **no están mapeados aún** en `src/io/cadesimuSymbolMap.ts`.
   - Configuración de hoja y campos del cajetín.
3. Ejecuta la suite de tests del codec para comprobar de inmediato si el nuevo `.cad` pasa la validación Zod y la alineación a `GRID_STEP = 10`:
   ```bash
   npx vitest run tests/io/cadesimuCodec.test.ts
   ```

### Paso 2 — Mostrar diagnóstico y preguntar al usuario si se ha convertido bien
Presenta al usuario un resumen breve y claro del archivo detectado:
- Qué símbolos se han mapeado y si existe algún `typeCode` no soportado o `warning` explícito.
- Si ha pasado la importación Zod y el *round-trip* básico sin excepciones.

A continuación, **pregunta directamente al usuario**:
> "¿Se ha convertido, visualizado y simulado bien este ejemplo (tanto al importar en NeoCADe como al exportar de vuelta a CADe_SIMU)?"

- **Si el usuario confirma que funciona correctamente:** salta directamente al **Paso 5**.
- **Si el usuario indica que hay algún problema** (visual, de cableado, de rotación, de simulación o al abrir el `.cad` exportado en CADe_SIMU): pasa al **Paso 3**.

### Paso 3 — Pedir capturas comparativas y síntomas concretos
Pide al usuario que te comparta:
1. **Captura de CADe_SIMU** (esquema original en CADe_SIMU o cómo se ve el archivo exportado al abrirlo en `CADe_SIMU.exe`).
2. **Captura de NeoCADe** (cómo se ve tras importar y/o el estado en modo Simulación).
3. **Descripción breve del fallo** (p. ej. qué símbolo aparece desplazado/invertido/ausente, qué cable queda desconectado o en corto, o qué error muestra CADe_SIMU al abrir el `.cad` exportado).

*(No hagas cambios a ciegas antes de recibir las capturas o la descripción concreta del fallo).*

### Paso 4 — Bucle iterativo de ingeniería inversa y corrección
Lee la referencia técnica detallada en [references/cad-format-reference.md](./references/cad-format-reference.md) y repite este ciclo hasta que el usuario confirme que el ejemplo funciona:

1. **Inspección dirigida del `.cad`:** Usa `scripts/inspect_cad.py <archivo.cad> --type <código>` para ver los tokens exactos (`head`, `x1,y1,x2,y2`, `bbox`, `orientFlag`, `tailText`) y los extremos de cables adyacentes al símbolo problemático.
2. **Comparación visual con las capturas:** Cruza los `wireRelPts` reales del `.cad` con las capturas de CADe_SIMU y NeoCADe para determinar si el problema está en:
   - Mapeo faltante o incorrecto de `cadTypeCode` ↔ `neoType` (`src/io/cadesimuSymbolMap.ts`).
   - `anchorOffset` o `cadPinsInSteps` inexacto para una rotación/espejo `r[19]` (`0..7`).
   - Propiedades específicas (`delaySec`, `offDelaySec`, `color`, etiquetas, textos `typeCode = 8` o cajetín en `src/io/cadesimuCodec.ts`).
   - Compensación de bornes al importar (`bridgeWires`) o recorte inverso al exportar (`adaptWiresForCadExport`), vigilando especialmente no generar empalmes en T falsos sobre buses perpendiculares pasantes.
   - Codificación `Windows-1252` o formato de bloques `$$$` / `&&&` al abrir el `.cad` exportado en `CADe_SIMU.exe`.
3. **Aplicar la corrección** respetando todas las reglas de `AGENTS.md`:
   - TypeScript estricto (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), cero `any`.
   - `src/engine/` 100 % puro (sin DOM/React/Zustand).
   - Todos los bornes sobre múltiplos enteros de `GRID_STEP = 10` en las 4 rotaciones (`tests/catalog/pinGrid.test.ts`).
   - Sin pérdidas silenciosas: todo símbolo o propiedad no soportada debe emitir `CadConversionWarning`.
4. **Verificar en local:**
   ```bash
   npx tsc --noEmit && npx vitest run tests/io/cadesimuCodec.test.ts
   ```
5. **Pedir nueva validación al usuario:** Explica brevemente qué has corregido y pide al usuario que vuelva a probar el ejemplo en NeoCADe / CADe_SIMU y te confirme si ya funciona o si queda algún detalle por pulir (con nueva captura si persiste algo).

### Paso 5 — Consolidar el ejemplo como test de regresión permanente
Solo cuando el usuario confirme explícitamente que el ejemplo funciona al 100 %:
1. Actualiza `ejemplos_cadesimu/README.md` añadiendo el nuevo archivo y los códigos `.cad` verificados.
2. Añade un test de regresión específico en `tests/io/cadesimuCodec.test.ts` que cubra el caso corregido (importación, simulación eléctrica en `src/engine/` si aplica y/o *round-trip* a `.cad`). Si es un caso clave, guarda también una copia en `tests/io/fixtures/`.
3. Si hubo cambios de contrato o nueva documentación del formato `.cad`, actualiza la sección `5.3` de `SPEC.md`.
4. Ejecuta la batería obligatoria completa de `AGENTS.md` §4:
   ```bash
   npx tsc --noEmit && npm test && npm run build
   ```
5. **No hagas commit automático** (`AGENTS.md` §5): entrega al usuario el comando `git add ... && git commit -m "..."` listo para copiar y pegar (manteniendo `SPEC.md` en un commit separado si se modificó).
