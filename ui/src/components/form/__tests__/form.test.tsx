import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { SubmitHandler } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '../../button';
import { FormDrawer } from '../form-drawer';
import { Form } from '../form';
import { InputField } from '../input';

const testData = {
  title: 'Hello World',
};

const schema = z.object({
  title: z.string().min(1, 'Required'),
});

test('should support controlled open state and close on completion in FormDrawer while keeping uncontrolled defaults', async () => {
  const ControlledDrawer = () => {
    const [open, setOpen] = React.useState(false);
    const [done, setDone] = React.useState(false);
    const openingRow = React.useRef<HTMLButtonElement>(null);

    return (
      <>
        <button ref={openingRow} type="button" onClick={() => setOpen(true)}>
          Open controlled drawer
        </button>
        <FormDrawer
          title="Controlled form"
          description="Controlled drawer description"
          open={open}
          onOpenChange={setOpen}
          isDone={done}
          returnFocusRef={openingRow}
          submitButton={
            <Button type="button" onClick={() => setDone(true)}>
              Complete
            </Button>
          }
        >
          Controlled content
        </FormDrawer>
      </>
    );
  };
  const user = userEvent.setup();

  const { rerender } = render(<ControlledDrawer />);
  const opener = screen.getByRole('button', {
    name: 'Open controlled drawer',
  });

  await user.click(opener);

  expect(
    screen.getByRole('dialog', { name: 'Controlled form' }),
  ).toBeInTheDocument();
  expect(
    screen.getByText('Controlled drawer description'),
  ).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Complete' }));
  await waitFor(() =>
    expect(
      screen.queryByRole('dialog', { name: 'Controlled form' }),
    ).not.toBeInTheDocument(),
  );
  expect(opener).toHaveFocus();

  rerender(
    <FormDrawer
      title="Uncontrolled form"
      isDone={false}
      triggerButton={<Button>Open uncontrolled drawer</Button>}
      submitButton={<Button>Submit uncontrolled</Button>}
    >
      Uncontrolled content
    </FormDrawer>,
  );

  await user.click(
    screen.getByRole('button', { name: 'Open uncontrolled drawer' }),
  );
  expect(
    screen.getByRole('dialog', { name: 'Uncontrolled form' }),
  ).toBeInTheDocument();
});

test('should render and submit a basic Form component', async () => {
  const handleSubmit = vi.fn() as SubmitHandler<z.infer<typeof schema>>;

  render(
    <Form onSubmit={handleSubmit} schema={schema} id="my-form">
      {({ register, formState }) => (
        <>
          <InputField
            label="Title"
            error={formState.errors['title']}
            registration={register('title')}
          />

          <Button name="submit" type="submit" className="w-full">
            Submit
          </Button>
        </>
      )}
    </Form>,
  );

  await userEvent.type(screen.getByLabelText(/title/i), testData.title);

  await userEvent.click(screen.getByRole('button', { name: /submit/i }));

  await waitFor(() =>
    expect(handleSubmit).toHaveBeenCalledWith(testData, expect.anything()),
  );
});

test('should fail submission if validation fails', async () => {
  const handleSubmit = vi.fn() as SubmitHandler<z.infer<typeof schema>>;

  render(
    <Form onSubmit={handleSubmit} schema={schema} id="my-form">
      {({ register, formState }) => (
        <>
          <InputField
            label="Title"
            error={formState.errors['title']}
            registration={register('title')}
          />

          <Button name="submit" type="submit" className="w-full">
            Submit
          </Button>
        </>
      )}
    </Form>,
  );

  await userEvent.click(screen.getByRole('button', { name: /submit/i }));

  await screen.findByRole('alert', { name: /required/i });

  expect(handleSubmit).toHaveBeenCalledTimes(0);
});
