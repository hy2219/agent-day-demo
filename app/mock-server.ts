import { createMiddleware } from '@mswjs/http-middleware';
import express from 'express';

import { handlers } from './src/testing/mocks/handlers';

const app = express();

app.use(createMiddleware(...handlers));
app.use((_request, response) => {
  response.sendStatus(403);
});

app.listen(3101, '127.0.0.1');
