// FitMyJob addition (docs/email-marketing-ses 2.8): the Button panel's preset chips. Each
// sets the colours, style, width and size together from the brand kit; the fields below
// still change them one by one. Pure, no React.
import { type BrandButtonStyle, type BrandKitFields, readableOn, tint } from './starters/brand';

const WHITE = '#FFFFFF';

export type ButtonPresetProps = {
  buttonBackgroundColor: string;
  buttonTextColor: string;
  buttonStyle?: BrandButtonStyle;
  fullWidth?: boolean;
  size?: 'x-small' | 'small' | 'medium' | 'large';
};

export type ButtonPreset = { key: string; label: string; props: ButtonPresetProps };

export function buttonPresets(brand: BrandKitFields): ButtonPreset[] {
  const { primary, accent } = brand.colors;
  const light = tint(primary, 0.88);
  const onPrimary = { buttonBackgroundColor: primary, buttonTextColor: readableOn(primary, WHITE) };
  const plain = { buttonStyle: brand.buttonStyle, fullWidth: false, size: 'medium' as const };
  return [
    { key: 'primary', label: 'Primary', props: { ...onPrimary, ...plain } },
    {
      key: 'accent',
      label: 'Accent',
      props: { buttonBackgroundColor: accent, buttonTextColor: readableOn(accent, primary), ...plain },
    },
    {
      key: 'light',
      label: 'Light',
      props: { buttonBackgroundColor: light, buttonTextColor: readableOn(light, primary), ...plain },
    },
    { key: 'pill', label: 'Pill', props: { ...onPrimary, buttonStyle: 'pill' } },
    { key: 'full', label: 'Full width', props: { ...onPrimary, fullWidth: true, size: 'large' } },
  ];
}
