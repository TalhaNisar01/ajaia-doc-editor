process.env.DB_PATH = process.env.DB_PATH || '/tmp/ajaia-data.db';
const { createApp } = await import('../server/app.js');
export default createApp();
