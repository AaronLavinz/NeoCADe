import { memo } from 'react';
import {
  GRID_STEP,
  type GridStyle,
  type SheetFormat,
  type StrokeWeight,
  type TitleBlock,
} from '../model/types';
import { getSheetMetrics, getTitleBlockRect } from './sheetMetrics';
import { getStrokeWeightConfig, scaleStroke } from './strokeWeight';
import { useTranslation } from '../i18n/useTranslation';

interface SheetFrameProps {
  readonly format: SheetFormat;
  readonly showGrid: boolean;
  readonly gridStyle?: GridStyle;
  readonly titleBlock: TitleBlock;
  readonly readOnly: boolean;
  readonly onEditTitleBlock: () => void;
  readonly strokeWeight?: StrokeWeight;
}

const FRAME_COLOR = '#52525B';

export const SheetFrame = memo(function SheetFrame({
  format,
  showGrid,
  gridStyle = 'dots',
  titleBlock,
  readOnly,
  onEditTitleBlock,
  strokeWeight = 'thin',
}: SheetFrameProps) {
  const { t } = useTranslation();
  const { strokeScale, gridDotRadius, gridCrossArm } = getStrokeWeightConfig(strokeWeight);
  const sw = (base: number) => scaleStroke(base, strokeScale);
  const metrics = getSheetMetrics(format);
  const { width, height, margin, columns, rows } = metrics;

  const innerX = margin;
  const innerY = margin;
  const innerW = width - margin * 2;
  const innerH = height - margin * 2;

  const colW = innerW / columns.length;
  const rowH = innerH / rows.length;

  // Fixed ISO 7200 / ISO 5457 title block (180 × 20 mm = 720 × 80 u.) anchored to bottom-right
  const { x: tbX, y: tbY, width: tbW, height: tbH } = getTitleBlockRect(metrics);

  // Fixed column offsets inside the 720 x 80 u. (180 x 20 mm) title block
  const c1 = tbX + 68;  // Labels (Dibujado / Comprob.) — 17 mm
  const c2 = tbX + 144; // Dates (date / checkedDate) — 19 mm
  const c3 = tbX + 252; // Names (drawnBy / checkedBy) — 27 mm
  const c4 = tbX + 324; // Signatures (firm / checkedFirm) — 18 mm
  const c5 = tbX + 472; // Entity — 37 mm
  const c6 = tbX + 648; // Title / File — 44 mm (remaining 72 u. = 18 mm for Sheet)
  const headerY = tbY + 18;
  const rowSplitY = tbY + 49;
  const midY = tbY + tbH / 2;

  const patternId = `neocade-grid-${format}-${gridStyle}-${strokeWeight}`;
  const gridHalf = GRID_STEP / 2;

  return (
    <g className="neocade-sheet-frame">
      {/* Paper drop shadow & sheet background */}
      <rect
        x={4}
        y={4}
        width={width}
        height={height}
        fill="#18181B"
        fillOpacity={0.14}
        className="neocade-no-print"
      />
      <rect
        x={0}
        y={0}
        width={width}
        height={height}
        fill="#FFFFFF"
        stroke={FRAME_COLOR}
        strokeWidth={sw(1.6)}
      />

      {/* Interior grid (dots, cross, or lines) scaled by document strokeWeight */}
      {showGrid && (
        <>
          <defs>
            <pattern
              id={patternId}
              x={-gridHalf}
              y={-gridHalf}
              width={GRID_STEP}
              height={GRID_STEP}
              patternUnits="userSpaceOnUse"
            >
              {gridStyle === 'dots' && (
                <circle
                  cx={gridHalf}
                  cy={gridHalf}
                  r={gridDotRadius}
                  fill="#A1A1AA"
                  fillOpacity={0.6}
                />
              )}
              {gridStyle === 'cross' && (
                <g stroke="#A1A1AA" strokeOpacity={0.55} strokeWidth={sw(0.6)}>
                  <line
                    x1={gridHalf - gridCrossArm}
                    y1={gridHalf}
                    x2={gridHalf + gridCrossArm}
                    y2={gridHalf}
                  />
                  <line
                    x1={gridHalf}
                    y1={gridHalf - gridCrossArm}
                    x2={gridHalf}
                    y2={gridHalf + gridCrossArm}
                  />
                </g>
              )}
              {gridStyle === 'lines' && (
                <g stroke="#A1A1AA" strokeOpacity={0.38} strokeWidth={sw(0.55)}>
                  <line x1={0} y1={gridHalf} x2={GRID_STEP} y2={gridHalf} />
                  <line x1={gridHalf} y1={0} x2={gridHalf} y2={GRID_STEP} />
                </g>
              )}
            </pattern>
          </defs>
          <rect
            x={innerX}
            y={innerY}
            width={innerW}
            height={innerH}
            fill={`url(#${patternId})`}
            className="neocade-grid neocade-no-print"
          />
        </>
      )}

      {/* Inner IEC frame border */}
      <rect
        x={innerX}
        y={innerY}
        width={innerW}
        height={innerH}
        fill="none"
        stroke={FRAME_COLOR}
        strokeWidth={sw(1.4)}
      />

      {/* Column dividers and letters (A..H / A..L) */}
      {columns.map((col, idx) => {
        const x = innerX + idx * colW;
        const centerX = x + colW / 2;
        return (
          <g key={`col-${col}`}>
            {idx > 0 && (
              <>
                <line x1={x} y1={0} x2={x} y2={innerY} stroke={FRAME_COLOR} strokeWidth={sw(0.8)} />
                <line
                  x1={x}
                  y1={innerY + innerH}
                  x2={x}
                  y2={height}
                  stroke={FRAME_COLOR}
                  strokeWidth={sw(0.8)}
                />
              </>
            )}
            <text
              x={centerX}
              y={innerY / 2 + 4.2}
              textAnchor="middle"
              fontSize={12}
              fontWeight={600}
              fill={FRAME_COLOR}
              fontFamily="sans-serif"
            >
              {col}
            </text>
            <text
              x={centerX}
              y={innerY + innerH + margin / 2 + 4.2}
              textAnchor="middle"
              fontSize={12}
              fontWeight={600}
              fill={FRAME_COLOR}
              fontFamily="sans-serif"
            >
              {col}
            </text>
          </g>
        );
      })}

      {/* Row dividers and numbers (1..5 / 1..7) */}
      {rows.map((row, idx) => {
        const y = innerY + idx * rowH;
        const centerY = y + rowH / 2;
        return (
          <g key={`row-${row}`}>
            {idx > 0 && (
              <>
                <line x1={0} y1={y} x2={innerX} y2={y} stroke={FRAME_COLOR} strokeWidth={sw(0.8)} />
                <line
                  x1={innerX + innerW}
                  y1={y}
                  x2={width}
                  y2={y}
                  stroke={FRAME_COLOR}
                  strokeWidth={sw(0.8)}
                />
              </>
            )}
            <text
              x={innerX / 2}
              y={centerY + 4.2}
              textAnchor="middle"
              fontSize={12}
              fontWeight={600}
              fill={FRAME_COLOR}
              fontFamily="sans-serif"
            >
              {row}
            </text>
            <text
              x={innerX + innerW + margin / 2}
              y={centerY + 4.2}
              textAnchor="middle"
              fontSize={12}
              fontWeight={600}
              fill={FRAME_COLOR}
              fontFamily="sans-serif"
            >
              {row}
            </text>
          </g>
        );
      })}

      {/* IEC centering marks */}
      <g stroke={FRAME_COLOR} strokeWidth={sw(1.6)}>
        <line x1={width / 2} y1={0} x2={width / 2} y2={innerY + 4} />
        <line x1={width / 2} y1={height} x2={width / 2} y2={height - margin - 4} />
        <line x1={0} y1={height / 2} x2={innerX + 4} y2={height / 2} />
        <line x1={width} y1={height / 2} x2={width - margin - 4} y2={height / 2} />
      </g>

      {/* Editable IEC 61082 Title Block (Cajetín) */}
      <g
        onDoubleClick={(e) => {
          e.stopPropagation();
          if (!readOnly) {
            onEditTitleBlock();
          }
        }}
        className={readOnly ? undefined : 'cursor-pointer'}
      >
        {!readOnly && <title>{t('sheet.titleBlock.editHint')}</title>}

        {/* White backdrop so grid doesn't bleed through */}
        <rect
          x={tbX}
          y={tbY}
          width={tbW}
          height={tbH}
          fill="#FAFAFA"
          stroke={FRAME_COLOR}
          strokeWidth={sw(1.3)}
        />

        {/* Horizontal dividers */}
        <line x1={tbX} y1={headerY} x2={c4} y2={headerY} stroke={FRAME_COLOR} strokeWidth={sw(0.8)} />
        <line x1={tbX} y1={rowSplitY} x2={c4} y2={rowSplitY} stroke={FRAME_COLOR} strokeWidth={sw(0.9)} />
        <line x1={c5} y1={midY} x2={c6} y2={midY} stroke={FRAME_COLOR} strokeWidth={sw(0.9)} />

        {/* Vertical dividers */}
        {[c1, c2, c3, c4, c5, c6].map((x, i) => (
          <line
            key={`tb-col-${i}`}
            x1={x}
            y1={tbY}
            x2={x}
            y2={tbY + tbH}
            stroke={FRAME_COLOR}
            strokeWidth={sw(0.9)}
          />
        ))}

        {/* Left table header strip: Fecha | Nombre | Firmas */}
        <text x={c1 + 5} y={tbY + 12.5} fontSize={8.5} fill="#52525B" fontFamily="sans-serif">
          {t('sheet.titleBlock.date')}
        </text>
        <text x={c2 + 5} y={tbY + 12.5} fontSize={8.5} fill="#52525B" fontFamily="sans-serif">
          {t('sheet.titleBlock.name')}
        </text>
        <text x={c3 + 5} y={tbY + 12.5} fontSize={8.5} fill="#52525B" fontFamily="sans-serif">
          {t('sheet.titleBlock.firm')}
        </text>

        {/* Row 1 (Dibujado): role, date, drawnBy, firm */}
        <text x={tbX + 5} y={headerY + 19.5} fontSize={9.5} fontWeight={600} fill={FRAME_COLOR} fontFamily="sans-serif">
          {t('sheet.titleBlock.drawnBy')}
        </text>
        <svg x={c1 + 2} y={headerY} width={c2 - c1 - 4} height={31} overflow="hidden">
          <text x={3} y={19.5} fontSize={9.5} fill="#18181B" fontFamily="monospace">
            {titleBlock.date}
          </text>
        </svg>
        <svg x={c2 + 2} y={headerY} width={c3 - c2 - 4} height={31} overflow="hidden">
          <text x={3} y={19.5} fontSize={10} fill="#18181B" fontFamily="sans-serif">
            {titleBlock.drawnBy}
          </text>
        </svg>
        <svg x={c3 + 2} y={headerY} width={c4 - c3 - 4} height={31} overflow="hidden">
          <text x={3} y={19.5} fontSize={10} fill="#18181B" fontFamily="sans-serif">
            {titleBlock.firm}
          </text>
        </svg>

        {/* Row 2 (Comprobado): role, checkedDate, checkedBy, checkedFirm */}
        <text x={tbX + 5} y={rowSplitY + 19.5} fontSize={9.5} fontWeight={600} fill={FRAME_COLOR} fontFamily="sans-serif">
          {t('sheet.titleBlock.checkedBy')}
        </text>
        <svg x={c1 + 2} y={rowSplitY} width={c2 - c1 - 4} height={31} overflow="hidden">
          <text x={3} y={19.5} fontSize={9.5} fill="#18181B" fontFamily="monospace">
            {titleBlock.checkedDate}
          </text>
        </svg>
        <svg x={c2 + 2} y={rowSplitY} width={c3 - c2 - 4} height={31} overflow="hidden">
          <text x={3} y={19.5} fontSize={10} fill="#18181B" fontFamily="sans-serif">
            {titleBlock.checkedBy}
          </text>
        </svg>
        <svg x={c3 + 2} y={rowSplitY} width={c4 - c3 - 4} height={31} overflow="hidden">
          <text x={3} y={19.5} fontSize={10} fill="#18181B" fontFamily="sans-serif">
            {titleBlock.checkedFirm}
          </text>
        </svg>

        {/* Entity */}
        <text x={c4 + 5} y={tbY + 12.5} fontSize={8.5} fill="#52525B" fontFamily="sans-serif">
          {t('sheet.titleBlock.entity')}
        </text>
        <svg x={c4 + 3} y={tbY + 18} width={c5 - c4 - 6} height={tbH - 20} overflow="hidden">
          <text
            x={(c5 - c4 - 6) / 2}
            y={34}
            textAnchor="middle"
            fontSize={12.5}
            fontWeight={700}
            fill="#18181B"
            fontFamily="sans-serif"
          >
            {titleBlock.entity}
          </text>
        </svg>

        {/* Title (top) & File (bottom) */}
        <text x={c5 + 5} y={tbY + 12.5} fontSize={8.5} fill="#52525B" fontFamily="sans-serif">
          {t('sheet.titleBlock.title')}
        </text>
        <svg x={c5 + 3} y={tbY + 16} width={c6 - c5 - 6} height={22} overflow="hidden">
          <text x={2} y={15.5} fontSize={11} fontWeight={700} fill="#18181B" fontFamily="sans-serif">
            {titleBlock.title}
          </text>
        </svg>
        <text x={c5 + 5} y={midY + 12.5} fontSize={8.5} fill="#52525B" fontFamily="sans-serif">
          {t('sheet.titleBlock.fileName')}
        </text>
        <svg x={c5 + 3} y={midY + 16} width={c6 - c5 - 6} height={22} overflow="hidden">
          <text x={2} y={15.5} fontSize={9.5} fill="#3F3F46" fontFamily="monospace">
            {titleBlock.fileName}
          </text>
        </svg>

        {/* Sheet number */}
        <text x={c6 + 5} y={tbY + 12.5} fontSize={8.5} fill="#52525B" fontFamily="sans-serif">
          {t('sheet.titleBlock.sheetNumber')}
        </text>
        <svg x={c6 + 3} y={tbY + 18} width={tbX + tbW - c6 - 6} height={tbH - 20} overflow="hidden">
          <text
            x={(tbX + tbW - c6 - 6) / 2}
            y={34}
            textAnchor="middle"
            fontSize={12}
            fontWeight={700}
            fill="#18181B"
            fontFamily="sans-serif"
          >
            {titleBlock.sheetNumber}
          </text>
        </svg>
      </g>
    </g>
  );
});
