import type { Preview } from '@storybook/react-vite';
import '../src/styles/index.css';

document.documentElement.lang = 'ru';

const preview: Preview = {
  parameters: { layout: 'fullscreen' },
  globalTypes: {
    theme: {},
    mode: { toolbar: { title: 'Mode', icon: 'mirror', items: ['light', 'dark', 'auto'], dynamicTitle: true } },
  },
  initialGlobals: { theme: 'classic', mode: 'light' },
  decorators: [
    (Story, { globals }) => {
      document.documentElement.dataset.theme = globals.theme;
      document.documentElement.dataset.colorMode = globals.mode;
      return <Story />;
    },
  ],
};
export default preview;
