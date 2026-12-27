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

export const GridStyleSchema = z.enum([
  'dots',
  'cross',
  'lines',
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
  type: z.string().min(1),
  tag: z.string().max(32),
  labelOffset: z
    .object({
      dx: z.number().default(0),
      dy: z.number().default(0),
    })
    .optional(),
  position: z.object({
    x: z.number().int(),
    y: z.number().int(),
  }),
  rotation: RotationSchema.default(0),
  mirrorX: z.boolean().default(false),
  props: z
    .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
    .default({}),
});

export const WireSegmentSchema = z
  .object({
    id: z.string().min(1),
    x1: z.number().int(),
    y1: z.number().int(),
    x2: z.number().int(),
    y2: z.number().int(),
    style: WireStyleSchema.default('PHASE'),
    customColor: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/)
      .optional(),
  })
  .refine(
    (w) => (w.x1 === w.x2 || w.y1 === w.y2) && !(w.x1 === w.x2 && w.y1 === w.y2),
    {
      message:
        'Cada segmento de cable debe ser estrictamente ortogonal y de longitud no nula.',
    }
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
  gridStyle: GridStyleSchema.optional(),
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

export const ClipboardPayloadSchema = z.object({
  format: z.literal('neocade/clipboard-v1'),
  components: z.array(ComponentInstanceSchema),
  wires: z.array(WireSegmentSchema),
  junctions: z.array(JunctionNodeSchema),
  annotations: z.array(GraphicAnnotationSchema).default([]),
});

export type Potential = z.infer<typeof PotentialSchema>;
export type Rotation = z.infer<typeof RotationSchema>;
export type SheetFormat = z.infer<typeof SheetFormatSchema>;
export type StrokeWeight = z.infer<typeof StrokeWeightSchema>;
export type GridStyle = z.infer<typeof GridStyleSchema>;
export type WireStyle = z.infer<typeof WireStyleSchema>;
export type TitleBlock = z.infer<typeof TitleBlockSchema>;
export type ComponentInstance = z.infer<typeof ComponentInstanceSchema>;
export type WireSegment = z.infer<typeof WireSegmentSchema>;
export type JunctionNode = z.infer<typeof JunctionNodeSchema>;
export type GraphicAnnotation = z.infer<typeof GraphicAnnotationSchema>;
export type SheetDocument = z.infer<typeof SheetSchema>;
export type NeoCadeDocument = z.infer<typeof NeoCadeDocumentSchema>;
export type ClipboardPayload = z.infer<typeof ClipboardPayloadSchema>;
