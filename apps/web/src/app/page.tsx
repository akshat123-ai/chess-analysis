import React from 'react';

export default async function Home() {
  let health = 'unknown';
  try {
    const res = await fetch((process.env.SERVER_URL || 'http://localhost:3001') + '/health', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      health = data.status;
    }
  } catch (e) {
    console.error(e);
    health = 'error';
  }

  return (
    <main className="p-8">
      <h1 className="text-2xl font-bold">Chess Analysis</h1>
      <p>Server Health: {health}</p>
    </main>
  );
}
