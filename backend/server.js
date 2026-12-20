require('dotenv').config();
const app = require('./src/app');
const prisma = require('./src/config/database');

const port = process.env.PORT || 3000;
const server = app.listen(port, () => console.log(`FoodLoop API listening on :${port}`));

const shutdown = async () => {
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
