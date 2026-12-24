import React, { useRef, useState } from 'react';
import { ZodError } from 'zod';

import {
  FileUploadOutlined,
  VerticalAlignBottomOutlined,
  VerticalAlignCenterOutlined,
  VerticalAlignTopOutlined,
} from '@mui/icons-material';
import { Alert, Button, CircularProgress, Stack, ToggleButton } from '@mui/material';
import { ImageProps, ImagePropsSchema } from '@usewaypoint/block-image';

import { useEditorServices } from '../../../../EditorServices';

import BaseSidebarPanel from './helpers/BaseSidebarPanel';
import RadioGroupInput from './helpers/inputs/RadioGroupInput';
import TextDimensionInput from './helpers/inputs/TextDimensionInput';
import TextInput from './helpers/inputs/TextInput';
import MultiStylePropertyPanel from './helpers/style-inputs/MultiStylePropertyPanel';

// FitMyJob addition (locked 30): PNG, JPEG, GIF or WebP, 2 MB at most. The server checks
// the file's bytes too; this only saves a pointless upload.
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
const IMAGE_MAX_BYTES = 2 * 1024 * 1024;

type ImageSidebarPanelProps = {
  data: ImageProps;
  setData: (v: ImageProps) => void;
};
export default function ImageSidebarPanel({ data, setData }: ImageSidebarPanelProps) {
  const [, setErrors] = useState<ZodError | null>(null);
  const { onUploadImage } = useEditorServices();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  // The URL field keeps its own text; a new key shows an uploaded URL in it.
  const [urlFieldKey, setUrlFieldKey] = useState(0);

  const updateData = (d: unknown) => {
    const res = ImagePropsSchema.safeParse(d);
    if (res.success) {
      setData(res.data);
      setErrors(null);
    } else {
      setErrors(res.error);
    }
  };

  const url = data.props?.url ?? '';

  const handleFile = async (file: File | undefined) => {
    if (!file || !onUploadImage) {
      return;
    }
    setUploadError(null);
    if (!IMAGE_TYPES.includes(file.type) || file.size > IMAGE_MAX_BYTES) {
      setUploadError('Use a PNG, JPEG, GIF or WebP image of 2 MB or less.');
      return;
    }
    setUploading(true);
    try {
      const uploaded = await onUploadImage(file);
      updateData({ ...data, props: { ...data.props, url: uploaded } });
      setUrlFieldKey((k) => k + 1);
    } catch (err) {
      setUploadError(err instanceof Error && err.message ? err.message : 'The upload failed. Try again.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <BaseSidebarPanel title="Image block">
      {onUploadImage && (
        <Stack spacing={1}>
          <input
            ref={fileRef}
            type="file"
            accept={IMAGE_TYPES.join(',')}
            hidden
            data-testid="email-image-file"
            onChange={(ev) => {
              const file = ev.target.files?.[0];
              ev.target.value = '';
              void handleFile(file);
            }}
          />
          <Button
            variant="outlined"
            startIcon={uploading ? <CircularProgress size={16} /> : <FileUploadOutlined />}
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
          >
            {uploading ? 'Uploading…' : 'Upload image'}
          </Button>
          {uploadError && <Alert severity="error">{uploadError}</Alert>}
        </Stack>
      )}
      <TextInput
        key={urlFieldKey}
        label="Source URL"
        defaultValue={url}
        helperText={
          /^http:\/\//i.test(url)
            ? 'This is an http link. Use https: some mail apps block http images.'
            : 'PNG, JPEG, GIF or WebP, 2 MB at most. Upload it, or paste an https link.'
        }
        onChange={(v) => {
          const url = v.trim().length === 0 ? null : v.trim();
          updateData({ ...data, props: { ...data.props, url } });
        }}
      />

      <TextInput
        label="Alt text"
        defaultValue={data.props?.alt ?? ''}
        onChange={(alt) => updateData({ ...data, props: { ...data.props, alt } })}
      />
      <TextInput
        label="Click through URL"
        defaultValue={data.props?.linkHref ?? ''}
        onChange={(v) => {
          const linkHref = v.trim().length === 0 ? null : v.trim();
          updateData({ ...data, props: { ...data.props, linkHref } });
        }}
      />
      <Stack direction="row" spacing={2}>
        <TextDimensionInput
          label="Width"
          defaultValue={data.props?.width}
          onChange={(width) => updateData({ ...data, props: { ...data.props, width } })}
        />
        <TextDimensionInput
          label="Height"
          defaultValue={data.props?.height}
          onChange={(height) => updateData({ ...data, props: { ...data.props, height } })}
        />
      </Stack>

      <RadioGroupInput
        label="Alignment"
        defaultValue={data.props?.contentAlignment ?? 'middle'}
        onChange={(contentAlignment) => updateData({ ...data, props: { ...data.props, contentAlignment } })}
      >
        <ToggleButton value="top">
          <VerticalAlignTopOutlined fontSize="small" />
        </ToggleButton>
        <ToggleButton value="middle">
          <VerticalAlignCenterOutlined fontSize="small" />
        </ToggleButton>
        <ToggleButton value="bottom">
          <VerticalAlignBottomOutlined fontSize="small" />
        </ToggleButton>
      </RadioGroupInput>

      <MultiStylePropertyPanel
        names={['backgroundColor', 'textAlign', 'padding']}
        value={data.style}
        onChange={(style) => updateData({ ...data, style })}
      />
    </BaseSidebarPanel>
  );
}
