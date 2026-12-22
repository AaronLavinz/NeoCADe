import { memo } from 'react';
import {
  GRID_STEP,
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
  readonly titleBlock: TitleBlock;
  readonly readOnly: boolean;
  readonly onEditTitleBlock: () => void;
  readonly strokeWeight?: StrokeWeight;
}

const FRAME_COLOR = '#52525B';

export const SheetFrame = memo(function SheetFrame({
  format,
  showGrid,
  titleBlock,
  readOnly,
  onEditTitleBlock,
  strokeWeight = 'thin',
}: SheetFrameProps) {
  const { t } = useTranslation();
  const { strokeScale } = getStrokeWeightConfig(strokeWeight);
  const sw = (base: number) => scaleStroke(base, strokeScale);
  const metrics = getSheetMetrics(format);
  const { width, height, margin, columns, rows } = metrics;

  const innerX = margin;
  const innerY = margin;
  const innerW = width - margin * 2;
  const innerH = height - margin * 2;

  const colW = innerW / columns.length;
  const rowH = innerH / rows.length;

  // Fixed ISO 7200 / ISO 5457 title block anchored to bottom-right of inner frame
  const { x: tbX, y: tbY, width: tbW, height: tbH } = getTitleBlockRect(metrics);

  // Fixed column offsets inside the 550 x 50 u. title block
  const c1 = tbX + 50;  // Labels (Dibujado / Comprob.)
  const c2 = tbX + 108; // Dates (date / checkedDate)
  const c3 = tbX + 190; // Names (drawnBy / checkedBy)
  const c4 = tbX + 245; // Signatures (firm / checkedFirm)
  const c5 = tbX + 360; // Entity
  const c6 = tbX + 495; // Title / File
  const headerY = tbY + 12;
  const rowSplitY = tbY + 31;
  const midY = tbY + tbH / 2;

  const patternId = `neocade-grid-${format}`;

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

      {/* Interior dot grid */}
      {showGrid && (
        <>
          <defs>
            <pattern
              id={patternId}
              width={GRID_STEP}
              height={GRID_STEP}
              patternUnits="userSpaceOnUse"
            >
              <circle cx={0} cy={0} r={0.75} fill="#A1A1AA" fillOpacity={0.55} />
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
              y={innerY / 2 + 3.5}
              textAnchor="middle"
              fontSize={9}
              fontWeight={600}
              fill={FRAME_COLOR}
              fontFamily="sans-serif"
            >
              {col}
            </text>
            <text
              x={centerX}
              y={innerY + innerH + margin / 2 + 3.5}
              textAnchor="middle"
              fontSize={9}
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
              y={centerY + 3.5}
              textAnchor="middle"
              fontSize={9}
              fontWeight={600}
              fill={FRAME_COLOR}
              fontFamily="sans-serif"
            >
              {row}
            </text>
            <text
              x={innerX + innerW + margin / 2}
              y={centerY + 3.5}
              textAnchor="middle"
              fontSize={9}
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
        <text x={c1 + 4} y={tbY + 8.5} fontSize={6.5} fill="#52525B" fontFamily="sans-serif">
          {t('sheet.titleBlock.date')}
        </text>
        <text x={c2 + 4} y={tbY + 8.5} fontSize={6.5} fill="#52525B" fontFamily="sans-serif">
          {t('sheet.titleBlock.name')}
        </text>
        <text x={c3 + 4} y={tbY + 8.5} fontSize={6.5} fill="#52525B" fontFamily="sans-serif">
          {t('sheet.titleBlock.firm')}
        </text>

        {/* Row 1 (Dibujado): role, date, drawnBy, firm */}
        <text x={tbX + 4} y={headerY + 12.5} fontSize={7} fontWeight={600} fill={FRAME_COLOR} fontFamily="sans-serif">
          {t('sheet.titleBlock.drawnBy')}
        </text>
        <svg x={c1 + 1} y={headerY} width={c2 - c1 - 2} height={19} overflow="hidden">
          <text x={3} y={12.5} fontSize={7.2} fill="#18181B" fontFamily="monospace">
            {titleBlock.date}
          </text>
        </svg>
        <svg x={c2 + 1} y={headerY} width={c3 - c2 - 2} height={19} overflow="hidden">
          <text x={3} y={12.5} fontSize={7.8} fill="#18181B" fontFamily="sans-serif">
            {titleBlock.drawnBy}
          </text>
        </svg>
        <svg x={c3 + 1} y={headerY} width={c4 - c3 - 2} height={19} overflow="hidden">
          <text x={3} y={12.5} fontSize={7.5} fill="#18181B" fontFamily="sans-serif">
            {titleBlock.firm}
          </text>
        </svg>

        {/* Row 2 (Comprobado): role, checkedDate, checkedBy, checkedFirm */}
        <text x={tbX + 4} y={rowSplitY + 12.5} fontSize={7} fontWeight={600} fill={FRAME_COLOR} fontFamily="sans-serif">
          {t('sheet.titleBlock.checkedBy')}
        </text>
        <svg x={c1 + 1} y={rowSplitY} width={c2 - c1 - 2} height={19} overflow="hidden">
          <text x={3} y={12.5} fontSize={7.2} fill="#18181B" fontFamily="monospace">
            {titleBlock.checkedDate}
          </text>
        </svg>
        <svg x={c2 + 1} y={rowSplitY} width={c3 - c2 - 2} height={19} overflow="hidden">
          <text x={3} y={12.5} fontSize={7.8} fill="#18181B" fontFamily="sans-serif">
            {titleBlock.checkedBy}
          </text>
        </svg>
        <svg x={c3 + 1} y={rowSplitY} width={c4 - c3 - 2} height={19} overflow="hidden">
          <text x={3} y={12.5} fontSize={7.5} fill="#18181B" fontFamily="sans-serif">
            {titleBlock.checkedFirm}
          </text>
        </svg>

        {/* Entity */}
        <text x={c4 + 4} y={tbY + 8.5} fontSize={6.5} fill="#52525B" fontFamily="sans-serif">
          {t('sheet.titleBlock.entity')}
        </text>
        <svg x={c4 + 2} y={tbY + 12} width={c5 - c4 - 4} height={tbH - 13} overflow="hidden">
          <text
            x={(c5 - c4 - 4) / 2}
            y={20}
            textAnchor="middle"
            fontSize={9.5}
            fontWeight={700}
            fill="#18181B"
            fontFamily="sans-serif"
          >
            {titleBlock.entity}
          </text>
        </svg>

        {/* Title (top) & File (bottom) */}
        <text x={c5 + 4} y={tbY + 8.5} fontSize={6.5} fill="#52525B" fontFamily="sans-serif">
          {t('sheet.titleBlock.title')}
        </text>
        <svg x={c5 + 2} y={tbY + 10} width={c6 - c5 - 4} height={14} overflow="hidden">
          <text x={2} y={10.5} fontSize={8} fontWeight={700} fill="#18181B" fontFamily="sans-serif">
            {titleBlock.title}
          </text>
        </svg>
        <text x={c5 + 4} y={midY + 8.5} fontSize={6.5} fill="#52525B" fontFamily="sans-serif">
          {t('sheet.titleBlock.fileName')}
        </text>
        <svg x={c5 + 2} y={midY + 10} width={c6 - c5 - 4} height={14} overflow="hidden">
          <text x={2} y={10.5} fontSize={7.2} fill="#3F3F46" fontFamily="monospace">
            {titleBlock.fileName}
          </text>
        </svg>

        {/* Sheet number */}
        <text x={c6 + 4} y={tbY + 8.5} fontSize={6.5} fill="#52525B" fontFamily="sans-serif">
          {t('sheet.titleBlock.sheetNumber')}
        </text>
        <svg x={c6 + 2} y={tbY + 12} width={tbX + tbW - c6 - 4} height={tbH - 13} overflow="hidden">
          <text
            x={(tbX + tbW - c6 - 4) / 2}
            y={20}
            textAnchor="middle"
            fontSize={9}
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
