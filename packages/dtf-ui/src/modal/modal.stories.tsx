import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { demo } from '../demo/demo';
import { PlusLanding, PlusPromocode, PostStats } from './content';
import type { PlusFeature } from './content';
import { Modal, ModalSteps } from './Modal';
import type { ModalStep } from './Modal';

const meta: Meta = { title: 'modal' };
export default meta;

function Stats() {
  const [open, setOpen] = useState(true);
  return open ? <Modal title={demo.get<string>('modal/stats-title')} onClose={() => setOpen(false)}><PostStats stats={demo.get('modal/stats')} /></Modal> : null;
}
export const default_open: StoryObj = { render: () => <Stats /> };
export const default_close_hover = default_open;

const steps: Record<string, ModalStep> = {
  plus: { landing: true, content: (go) => <PlusLanding picture={demo.get('modal/picture')} features={demo.get<PlusFeature[]>('modal/features')} onPromocode={() => go('plus/promocode')} /> },
  'plus/promocode': { content: () => <PlusPromocode /> },
};
export const steps_first_open: StoryObj = { render: () => <ModalSteps steps={steps} initial="plus" /> };
export const steps_second_open: StoryObj = { render: () => <ModalSteps steps={steps} initial="plus/promocode" before="plus" /> };
export const steps_second_back_hover = steps_second_open;
