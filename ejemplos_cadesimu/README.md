# Corpus de Proyectos Reales CADe_SIMU (`.cad`)

Esta carpeta recopila **12 esquemas `.cad` reales** utilizados para la ingeniería inversa del formato de CADe_SIMU y la validación bidireccional de `src/io/cadesimuCodec.ts`.

## Origen y Atribución

- **Lote 01–06:** [`GermanAriza/cadesimu-projects`](https://github.com/GermanAriza/cadesimu-projects) (4 archivos se normalizaron añadiendo la extensión `.cad` que faltaba en el repositorio original).
- **Lote 07–12:** [`rodrigoborgesdeoliveira/CADe-SIMU-Projects`](https://github.com/rodrigoborgesdeoliveira/CADe-SIMU-Projects).

## Inventario Técnico de Archivos

| Archivo | Dominio / Contenido | Códigos `.cad` clave verificados |
| :--- | :--- | :--- |
| `01-motor-arranque-directo.cad` | Fuerza + mando arranque directo 3F | `1000`, `2001`, `3000`, `3001`, `3004`, `4000`, `4001`, `6007`, `6009`, `6010`, `7000`, `8000`, `8001`, `8018`, `9000`, `9008` + cable degenerado `(0,0)-(0,0)` |
| `02-motor-arranque-indirecto.cad` | Variante arranque directo 3F | Igual a `01` con identificador de malla distinto |
| `03-inversor-giro.cad` | Inversor de giro 3F con enclavamiento y PE | `3002`, `3011`, `4010` (PE), `6003`, `6006`, `7001`, `8017`, textos `8` (`FUERZA`/`MANDO`) |
| `04-dosificadora.cad` | Mixto eléctrico + PLC LOGO! + Ladder + Neumática | `3008`, `3009`, `3010`, `4018`, `4019`, `7501`, `7512`, `8023`, `9003`, `10050..10069`, `10202`, `10501` |
| `05-dosificadora-2.cad` | Mixto DC + detectores + LOGO! + Neumática | `3008`, `3009`, `4018`, `4019`, `7512`, `7513`, `9003`, `10067` |
| `06-semaforo.cad` | Semáforo 3 colores + LOGO! + bloques `$$$` extendidos | `9008` (colores `0` verde, `1` rojo, `2` ámbar), `10061`, `10062`, `10202` |
| `07-llenado-tanque-fluido.cad` | Control de llenado con temporizadores `TON` | `9004` (`TON`), `7004` (`TON NA`), `7005` (`TON NC`) |
| `08-estrella-triangulo.cad` | Arranque Estrella-Triángulo 6 bornes | `1001` (`motor_3ph_6t`), `3005`, `5003`, `4009` (Neutro) + cola sin truncar tras `$$$&&&` |
| `09-estrella-triangulo-inversion.cad` | Estrella-Triángulo con inversión de giro | `1001`, `3005`, `5003`, `9004` |
| `10-estrella-triangulo-automatico.cad` | Estrella-Triángulo inversor automático | `9005` (`TOF`), `7008`/`7009` (`TOF`), texto `8` con fuente y cajetín `Windows-1252` |
| `11-inversion-giro-trifasico.cad` | Inversión de giro 3F con líneas y fusibles rotados | `1` (línea), `5000` (rotación `3`/`7`), `Windows-1252` |
| `12-secuencia-tres-motores.cad` | Secuencia de 3 motores 6B con temporizadores | `1001`, `2006` (rot `3`), `7006` (`TON NA+NC`), pulsadores horizontales con comentarios |
