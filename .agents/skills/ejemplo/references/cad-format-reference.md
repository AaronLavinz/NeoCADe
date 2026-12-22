# Referencia Técnica del Formato `.cad` (CADe_SIMU v3.x / v4.x) en NeoCADe

## Mapa de Archivos Clave en NeoCADe

| Archivo | Responsabilidad |
| :--- | :--- |
| `src/io/cadesimuSymbolMap.ts` | Tabla bidireccional `CAD_SYMBOL_DESCRIPTORS` (`cadTypeCode` ↔ `neoType`, `bbox`, `anchorOffset`, `cadPinsInSteps`, `decodeCadOrientation` / `encodeCadOrientation`, descripciones de códigos `10000+`). |
| `src/io/cadesimuCodec.ts` | `decodeCadBytes` / `encodeCadBytes` (`Windows-1252`), `importFromCad`, `exportToCad`, puentes ortogonales de bornes y recorte seguro `adaptWiresForCadExport`. |
| `src/io/fileAdapter.ts` | Lectura binaria `Uint8Array` de `.cad` (`file.arrayBuffer()`) y descarga/guardado binario `saveCadFileBytes`. |
| `src/store/fileActions.ts` | Integración en `Abrir...` (`Ctrl+O`), `launchQueue` y `exportCadAction()`. Al abrir un `.cad`, limpia `activeFileHandle` para que `Ctrl+S` guarde en `.ncad`. |
| `src/components/modals/CadWarningsModal.tsx` | Diálogo que muestra `warnings[]` explícitos en importación/exportación. |
| `src/model/componentSpecs.ts` | Especificación de pines locales (`dx`, `dy`) y roles de simulación de todos los componentes de NeoCADe. |
| `src/model/grid.ts` | `transformPinOffset`, `getWorldPinPosition`, `getComponentWorldPins` (`GRID_STEP = 10`). |
| `tests/io/cadesimuCodec.test.ts` | Suite de regresión sobre los `.cad` de `ejemplos_cadesimu/`, *golden fixtures* de `tests/io/fixtures/` y *round-trip* de los 3 circuitos clásicos. |

---

## Gramática Real de los Archivos `.cad`

1. **Codificación y EOF:**
   - Texto ANSI **`Windows-1252` (`latin1`)** en una sola línea (sin `\n`).
   - Versiones antiguas de `CADe_SIMU.exe` sobrescribían archivos sin truncar `EOF`, dejando restos tras `$$$&&&`. El parser procesa únicamente `blocks[0]` (objetos) y `blocks[1]` (configuración + cajetín).
2. **Bloques delimitados por `$$$` y `&&&`:**
   - `blocks[0]`: `CADe_SIMU*<reg_0>*<reg_1>*...*<reg_N>`
   - `blocks[1]`: `*<fmt>*1*1*2*...*<w>*<h>&&&*<10 campos de cajetín ancho fijo>*<14 flags 0/1>***`
     - `fmt`: `0` = A4 Vertical, `1` = A4 Horizontal (`279×210`), `2`/`3` = A3 / personalizado.
3. **Estructura de cada registro (`25` tokens `*`, o `26` en bloques neumáticos `10501`):**
   - `t[0]`: índice secuencial (`0`, `1`, ...).
   - `t[1]`: `typeCode#tag#comment#p1#p2#p3#p4#p5#p6#p7#p8`
     - Temporizadores (`9004..9007`): `sub[5]` = escala (`0`=×1s, `1`=×0.1s, `2`=×10s, `3`=×60s), `sub[6]` = valor.
     - Pilotos (`9008..9009`) y botón (`8023`): `sub[5]` = color (`0`=verde, `1`=rojo, `2`=ámbar, `3`=azul, `4+`=blanco).
   - `t[2..9]` (9 tokens si `len === 26`): visibilidad de etiquetas de pines (`0/1`).
   - `t[10..13]` (con `offset = len - 25`): `x1, y1, x2, y2`. Todas las coordenadas eléctricas son múltiplos exactos de **`CAD_GRID_STEP = 3`**.
   - `t[14..17]`: `bx1, by1, bx2, by2` (caja envolvente local en unidades CAD).
   - `t[19]`: `orientFlag` (`0..7`):
     - `0` → `0°`, `1` → `90°`, `2` → `180°`, `3` → `270°` (horizontal con pines hacia la derecha).
     - `4..7` → mismo ángulo con `mirrorX = true`.
   - `t[22]`, `t[23]`: peso de fuente y tamaño `lfHeight` (negativo en textos `typeCode = 8`).
   - `t[24]`: `<int>#<tailText>` (en textos `typeCode = 8`, `<tailText>` contiene el texto visible).

---

## Conversión Geométrica y Patrones de Bugs Frecuentes

- **Escala de rejilla:** `gx_neocade = Math.round(x_cad / 3) * 10` (`1 paso CAD = 3 u.` ↔ `GRID_STEP = 10`, paso trifásico `6 u.` ↔ `20 u.`).
- **Posición de componente:**
  - En CADe_SIMU `(x1, y1)` es el **borne superior-izquierdo (ancla)**; en NeoCADe `position` es el **centro** del símbolo.
  - Import: `neoPos = cadAnchorNeo + transformPinOffset(anchorOffset.dx, anchorOffset.dy, rotation, mirrorX)`.
  - Export: `cadAnchorNeo = neoPos - transformPinOffset(anchorOffset.dx, anchorOffset.dy, rotation, mirrorX)`.
- **Diferencias de envergadura de bornes:**
  - Símbolos estándar (`2001`, `5000..5004`, `6003`, `6007`, `7000`, `8000`, `9000`): `4` pasos (`12 u.` CAD = `40 u.` NeoCADe) → **alineación directa 0 puentes**.
  - Símbolos altos/anchos en CADe_SIMU: disyuntores/PIA (`6009..6016`: `7` pasos vs `4`), seccionador 3P+N (`6006`: `6` pasos vs `4`), motor 6B (`1001`: `8` pasos vs `6`), contactos dobles (`7002`, `7006`, `8002`, `8018`: `3` pasos de ancho vs `2`).
  - **Cuidado al exportar:** `adaptWiresForCadExport` nunca debe recortar un extremo de cable hasta el interior estricto de un bus perpendicular pasante ni saltar sobre una derivación en T intermedia, ya que crearía un cortocircuito falso al re-importar o en CADe_SIMU.
- **Trampas habituales en archivos `.cad` reales:**
  - Cables fantasma de longitud 0 (`4000` con `x1==x2 && y1==y2`): filtrar siempre en importación.
  - Cables diagonales accidentales: ortogonalizar en L y emitir `DIAGONAL_WIRE_ORTHOGONALIZED`.
  - Esquemas A4 de CADe_SIMU con coordenadas `x/3 > 82` o `y/3 > 57`: promover automáticamente a `A3_LANDSCAPE` en lugar de escalar.
  - Códigos `10000+` (Lógica, Ladder `10050..10069`, Grafcet, PLC LOGO! `10202`, Neumática `10501`): pertenecen a Fases 7–10; emitir siempre `UNSUPPORTED_SYMBOL` con descripción clara.
