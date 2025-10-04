import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { Modal } from './Modal';
import { Button } from './Button';

const meta: Meta<typeof Modal> = {
  title: 'Components/Modal',
  component: Modal,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof meta>;

const ModalWithTrigger = (args: any) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setIsOpen(true)}>Open Modal</Button>
      <Modal {...args} isOpen={isOpen} onClose={() => setIsOpen(false)}>
        <div className="space-y-4">
          <p>This is a modal dialog. You can put any content here.</p>
          <p>Click outside the modal or press Escape to close it.</p>
          <div className="flex justify-end space-x-2">
            <Button variant="secondary" onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => setIsOpen(false)}>
              Confirm
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
};

export const Default: Story = {
  render: ModalWithTrigger,
  args: {
    title: 'Example Modal',
  },
};

export const Large: Story = {
  render: ModalWithTrigger,
  args: {
    title: 'Large Modal',
    size: 'lg',
  },
};

export const WithoutCloseButton: Story = {
  render: ModalWithTrigger,
  args: {
    title: 'Modal without close button',
    showCloseButton: false,
  },
};