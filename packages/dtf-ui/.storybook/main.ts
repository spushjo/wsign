import type { StorybookConfig } from '@storybook/react-vite';

const config: StorybookConfig = {
  framework: '@storybook/react-vite',
  stories: ['../src/**/*.stories.tsx'],
  staticDirs: ['../public'],
  core: { disableTelemetry: true },
  // The minifier rewrites token values and rounds transparency (checks/CONTRACT.md).
  viteFinal: (config) => ({ ...config, build: { ...config.build, cssMinify: false } }),
};
export default config;
