import React, { useMemo, useState } from 'react';
import { ZodError } from 'zod';

import { Box, Chip, Stack, ToggleButton, Typography } from '@mui/material';
import { ButtonProps, ButtonPropsDefaults, ButtonPropsSchema } from '@usewaypoint/block-button';

import { UNSUBSCRIBE_MERGE_TAG } from '@/components/admin/marketing/mergeTags';

import { buttonPresets } from '../../../../buttonPresets';
import { useEditorBrand } from '../../../../EditorServices';
import MergeTagMenu from '../../../../MergeTagMenu';

import BaseSidebarPanel from './helpers/BaseSidebarPanel';
import ColorInput from './helpers/inputs/ColorInput';
import RadioGroupInput from './helpers/inputs/RadioGroupInput';
import TextInput from './helpers/inputs/TextInput';
import MultiStylePropertyPanel from './helpers/style-inputs/MultiStylePropertyPanel';

type ButtonSidebarPanelProps = {
  data: ButtonProps;
  setData: (v: ButtonProps) => void;
};
export default function ButtonSidebarPanel({ data, setData }: ButtonSidebarPanelProps) {
  const [, setErrors] = useState<ZodError | null>(null);
  // FitMyJob (2.8): preset chips; the fields keep their own state, so a preset remounts them.
  const brand = useEditorBrand();
  const presets = useMemo(() => buttonPresets(brand), [brand]);
  const [fieldsKey, setFieldsKey] = useState(0);

  const updateData = (d: unknown) => {
    const res = ButtonPropsSchema.safeParse(d);
    if (res.success) {
      setData(res.data);
      setErrors(null);
    } else {
      setErrors(res.error);
    }
  };

  const text = data.props?.text ?? ButtonPropsDefaults.text;
  const url = data.props?.url ?? ButtonPropsDefaults.url;
  const fullWidth = data.props?.fullWidth ?? ButtonPropsDefaults.fullWidth;
  const size = data.props?.size ?? ButtonPropsDefaults.size;
  const buttonStyle = data.props?.buttonStyle ?? ButtonPropsDefaults.buttonStyle;
  const buttonTextColor = data.props?.buttonTextColor ?? ButtonPropsDefaults.buttonTextColor;
  const buttonBackgroundColor = data.props?.buttonBackgroundColor ?? ButtonPropsDefaults.buttonBackgroundColor;

  return (
    <BaseSidebarPanel title="Button block">
      <Box data-testid="button-presets">
        <Typography variant="body2" sx={{ mb: 1, fontWeight: 500 }}>
          Presets
        </Typography>
        <Stack direction="row" flexWrap="wrap" gap={1}>
          {presets.map((p) => (
            <Chip
              key={p.key}
              label={p.label}
              variant="outlined"
              size="small"
              data-testid={`button-preset-${p.key}`}
              icon={
                <Box
                  component="span"
                  sx={{
                    width: 12,
                    height: 12,
                    borderRadius: p.props.buttonStyle === 'pill' ? 6 : 0.5,
                    bgcolor: p.props.buttonBackgroundColor,
                    border: '1px solid',
                    borderColor: 'divider',
                  }}
                />
              }
              onClick={() => {
                updateData({ ...data, props: { ...data.props, ...p.props } });
                setFieldsKey((k) => k + 1);
              }}
            />
          ))}
        </Stack>
      </Box>
      <React.Fragment key={fieldsKey}>
      <TextInput
        label="Text"
        defaultValue={text}
        onChange={(text) => updateData({ ...data, props: { ...data.props, text } })}
      />
      <TextInput
        label="Url"
        defaultValue={url}
        onChange={(url) => updateData({ ...data, props: { ...data.props, url } })}
        renderInsertMenu={(insert) => (
          <MergeTagMenu onInsert={insert} tags={[UNSUBSCRIBE_MERGE_TAG]} label="Insert link tag" forLink />
        )}
      />
      <RadioGroupInput
        label="Width"
        defaultValue={fullWidth ? 'FULL_WIDTH' : 'AUTO'}
        onChange={(v) => updateData({ ...data, props: { ...data.props, fullWidth: v === 'FULL_WIDTH' } })}
      >
        <ToggleButton value="FULL_WIDTH">Full</ToggleButton>
        <ToggleButton value="AUTO">Auto</ToggleButton>
      </RadioGroupInput>
      <RadioGroupInput
        label="Size"
        defaultValue={size}
        onChange={(size) => updateData({ ...data, props: { ...data.props, size } })}
      >
        <ToggleButton value="x-small">Xs</ToggleButton>
        <ToggleButton value="small">Sm</ToggleButton>
        <ToggleButton value="medium">Md</ToggleButton>
        <ToggleButton value="large">Lg</ToggleButton>
      </RadioGroupInput>
      <RadioGroupInput
        label="Style"
        defaultValue={buttonStyle}
        onChange={(buttonStyle) => updateData({ ...data, props: { ...data.props, buttonStyle } })}
      >
        <ToggleButton value="rectangle">Rectangle</ToggleButton>
        <ToggleButton value="rounded">Rounded</ToggleButton>
        <ToggleButton value="pill">Pill</ToggleButton>
      </RadioGroupInput>
      <ColorInput
        label="Text color"
        defaultValue={buttonTextColor}
        onChange={(buttonTextColor) => updateData({ ...data, props: { ...data.props, buttonTextColor } })}
      />
      <ColorInput
        label="Button color"
        defaultValue={buttonBackgroundColor}
        onChange={(buttonBackgroundColor) => updateData({ ...data, props: { ...data.props, buttonBackgroundColor } })}
      />
      <MultiStylePropertyPanel
        names={['backgroundColor', 'fontFamily', 'fontSize', 'fontWeight', 'textAlign', 'padding']}
        value={data.style}
        onChange={(style) => updateData({ ...data, style })}
      />
      </React.Fragment>
    </BaseSidebarPanel>
  );
}
