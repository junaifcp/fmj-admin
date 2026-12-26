import React, { useMemo, useState } from 'react';
import { HexColorInput, HexColorPicker } from 'react-colorful';

import { Box, Stack, SxProps, Typography } from '@mui/material';

import { useDocument } from '../../../../../../../documents/editor/EditorContext';
import { useEditorBrand } from '../../../../../../../EditorServices';
import { brandColors, documentColors, NEUTRALS } from '../../../../../../../swatches';

import Swatch from './Swatch';

// FitMyJob (2.8): three swatch rows (swatches.ts) in place of upstream's generic colours.
function SwatchRow({ label, colors, value, onChange, testId }: {
  label: string;
  colors: string[];
  value: string;
  onChange: (v: string) => void;
  testId: string;
}) {
  if (colors.length === 0) return null;
  return (
    <Box data-testid={testId}>
      <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 0.5 }}>
        {label}
      </Typography>
      <Swatch paletteColors={colors} value={value} onChange={onChange} />
    </Box>
  );
}

const SX: SxProps = {
  p: 1,
  '.react-colorful__pointer ': {
    width: 16,
    height: 16,
  },
  '.react-colorful__saturation': {
    mb: 1,
    borderRadius: '4px',
  },
  '.react-colorful__last-control': {
    borderRadius: '4px',
  },
  '.react-colorful__hue-pointer': {
    width: '4px',
    borderRadius: '4px',
    height: 24,
    cursor: 'col-resize',
  },
  '.react-colorful__saturation-pointer': {
    cursor: 'all-scroll',
  },
  input: {
    padding: 1,
    border: '1px solid',
    borderColor: 'grey.300',
    borderRadius: '4px',
    width: '100%',
  },
};

type Props = {
  value: string;
  onChange: (v: string) => void;
};
export default function Picker({ value, onChange }: Props) {
  const [internalValue, setInternalValue] = useState(value);
  const handleChange = (v: string) => {
    setInternalValue(v);
    if (/^#[0-9a-fA-F]{6}$/.test(v)) {
      onChange(v);
    }
  };

  const brand = useEditorBrand();
  const document = useDocument();
  const brandRow = useMemo(() => brandColors(brand), [brand]);
  // Read once when the picker opens, so the row doesn't reshuffle while picking.
  const [usedRow] = useState(() => documentColors(document));
  const swatchValue = value.toUpperCase();

  return (
    <Stack spacing={1} sx={SX}>
      <HexColorPicker color={value} onChange={handleChange} />
      <SwatchRow label="Brand" colors={brandRow} value={swatchValue} onChange={handleChange} testId="swatches-brand" />
      <SwatchRow label="In this email" colors={usedRow} value={swatchValue} onChange={handleChange} testId="swatches-used" />
      <SwatchRow label="Neutrals" colors={NEUTRALS} value={swatchValue} onChange={handleChange} testId="swatches-neutral" />
      <Box pt={1}>
        <HexColorInput prefixed color={internalValue} onChange={handleChange} />
      </Box>
    </Stack>
  );
}
