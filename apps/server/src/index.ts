import { buildApp } from './app';

const start = async () => {
  try {
    const app = await buildApp();
    await app.listen({ port: process.env.PORT ? parseInt(process.env.PORT) : 3001, host: '0.0.0.0' });
    console.log(`Server listening on port ${process.env.PORT || 3001}`);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
};

start();
