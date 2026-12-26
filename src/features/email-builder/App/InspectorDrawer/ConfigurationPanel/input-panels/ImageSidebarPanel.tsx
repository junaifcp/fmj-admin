import React, { useRef, useState } from 'react';
import { ZodError } from 'zod';

import {
  FileUploadOutlined,
  PhotoLibraryOutlined,
  VerticalAlignBottomOutlined,
  VerticalAlignCenterOutlined,
  VerticalAlignTopOutlined,
} from '@mui/icons-material';
import { Alert, Button, CircularProgress, Stack, ToggleButton } from '@mui/material';
import { ImageProps, ImagePropsSchema } from '@usewaypoint/block-image';

import { type ImageSize, type LibraryImage, useEditorServices } from '../../../../EditorServices';
import { resizeForEmail } from '../../../../resizeImage';

import BaseSidebarPanel from './helpers/BaseSidebarPanel';
import ImageLibraryDialog from './ImageLibraryDialog';
import RadioGroupInput from './helpers/inputs/RadioGroupInput';
import TextDimensionInput from './helpers/inputs/TextDimensionInput';
import TextInput from './helpers/inputs/TextInput';
import MultiStylePropertyPanel from './helpers/style-inputs/MultiStylePropertyPanel';

// FitMyJob addition (locked 30): PNG, JPEG, GIF or WebP, 2 MB at most. The server checks
// the file's bytes too; this only saves a pointless upload.
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
const IMAGE_MAX_BYTES = 2 * 1024 * 1024;
// FitMyJob (2.8): a bigger file is made smaller first (resizeImage.ts); past this it is
// too big to open in the browser comfortably.
const IMAGE_MAX_SOURCE_BYTES = 25 * 1024 * 1024;
const EMAIL_WIDTH = 600;

/**
 * FitMyJob (2.8): the width a new picture gets when its size is known: its own width, at
 * most the email's 600 px less the block's side padding (Outlook ignores max-width, so a
 * 1,200 px picture would spill out of the email there). The height goes back to auto.
 */
function fittedWidth(size: ImageSize | undefined, padding: { left?: number; right?: number } | null | undefined) {
  if (!size?.width) return undefined;
  const room = EMAIL_WIDTH - (padding?.left ?? 0) - (padding?.right ?? 0);
  return Math.max(1, Math.min(size.width, room));
}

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
  const { listImages } = useEditorServices();
  const [libraryOpen, setLibraryOpen] = useState(false);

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
  const alt = data.props?.alt ?? '';

  // A new picture: its URL and, when its size is known, its width (fittedWidth) with an
  // auto height, so it isn't stretched to the old picture's shape. Unknown: the block's
  // width and height stay.
  const applyImage = (imageUrl: string, size?: ImageSize) => {
    const width = fittedWidth(size, data.style?.padding);
    updateData({ ...data, props: { ...data.props, url: imageUrl, ...(width ? { width, height: null } : {}) } });
    setUrlFieldKey((k) => k + 1);
  };

  const handleFile = async (picked: File | undefined) => {
    if (!picked || !onUploadImage) {
      return;
    }
    setUploadError(null);
    if (!IMAGE_TYPES.includes(picked.type) || picked.size > IMAGE_MAX_SOURCE_BYTES) {
      setUploadError('Use a PNG, JPEG, GIF or WebP image.');
      return;
    }
    setUploading(true);
    try {
      // FitMyJob (2.8): big pictures are made email-sized before the upload.
      const { file, width, height } = await resizeForEmail(picked);
      if (file.size > IMAGE_MAX_BYTES) {
        setUploadError(
          file.type === 'image/gif'
            ? 'This GIF is over 2 MB. GIFs are not resized (they may move); use a smaller one.'
            : 'Even made smaller, this image is over 2 MB. Use a smaller one.',
        );
        return;
      }
      const size = width ? { width, height } : undefined;
      const uploaded = await onUploadImage(file, size);
      applyImage(uploaded, size);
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
      {listImages && (
        <>
          <Button
            variant="outlined"
            startIcon={<PhotoLibraryOutlined />}
            onClick={() => setLibraryOpen(true)}
            data-testid="open-image-library"
          >
            Choose from library
          </Button>
          <ImageLibraryDialog
            open={libraryOpen}
            onClose={() => setLibraryOpen(false)}
            onPick={(image: LibraryImage) => {
              setLibraryOpen(false);
              applyImage(image.url, image.width ? { width: image.width, height: image.height ?? undefined } : undefined);
            }}
          />
        </>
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

      <Stack spacing={1}>
        <TextInput
          label="Alt text"
          defaultValue={alt}
          helperText="Describe the picture for people who can't see it"
          onChange={(alt) => updateData({ ...data, props: { ...data.props, alt } })}
        />
        {alt.trim() === '' && (
          <Alert severity="warning" data-testid="alt-missing">
            No alt text. Screen readers, and mail apps that block pictures, show nothing here.
          </Alert>
        )}
      </Stack>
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
          key={`w-${urlFieldKey}`}
          label="Width"
          defaultValue={data.props?.width}
          onChange={(width) => updateData({ ...data, props: { ...data.props, width } })}
        />
        <TextDimensionInput
          key={`h-${urlFieldKey}`}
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
