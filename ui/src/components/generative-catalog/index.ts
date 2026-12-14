import { defineCatalog } from '@json-render/core';
import { schema } from '@json-render/react/schema';
import { z } from 'zod';

export const blocks = {
  Stack: { props: z.strictObject({}), description: 'Arrange children vertically.' },
  Card: { props: z.strictObject({}), description: 'Group an answer.' },
  Metric: { props: z.strictObject({ value: z.string() }), description: 'Show the value from the metric tool reference.' },
  Badge: { props: z.strictObject({ label: z.string() }), description: 'Show a scope label.' },
  Text: { props: z.strictObject({ text: z.string() }), description: 'Show a brief explanation.' },
  DataTable: { props: z.strictObject({ query: z.string() }), description: 'Display the table tool reference, paged by the server.' },
};

export const catalog = defineCatalog(schema, { components: blocks, actions: {} });
