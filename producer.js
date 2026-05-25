const express = require('express');
const amqplib = require('amqplib');
const config = require('./config');

const app = express();
app.use(express.json());

let connection;
let channel;

async function connectRabbitMQ() {
  connection = await amqplib.connect(config.rabbitMQ.url);
  channel = await connection.createChannel();
  await channel.assertQueue(config.rabbitMQ.queues.main, { durable: true });
  console.log('✅ Producer подключён к RabbitMQ');
}

// Эндпоинт для создания задачи
app.post('/tasks', async (req, res) => {
  const { type, payload } = req.body;

  if (!type || !payload) {
    return res.status(400).json({ error: 'Необходимо указать type и payload' });
  }

  const task = {
    id: Date.now().toString(),
    type,
    payload,
    createdAt: new Date().toISOString(),
    retryCount: 0
  };

  channel.sendToQueue(
    config.rabbitMQ.queues.main,
    Buffer.from(JSON.stringify(task)),
    { persistent: true }
  );

  console.log(`📨 Задача отправлена: ${task.id} (${type})`);
  res.status(201).json({ 
    message: 'Задача добавлена в очередь',
    taskId: task.id 
  });
});

// Эндпоинт для просмотра статуса (опционально)
app.get('/status', (req, res) => {
  res.json({ 
    status: 'running',
    queue: config.rabbitMQ.queues.main,
    deadLetterQueue: config.rabbitMQ.queues.deadLetter
  });
});

async function startServer() {
  await connectRabbitMQ();
  app.listen(3000, () => {
    console.log('🚀 Producer API запущен на http://localhost:3000');
    console.log('   POST /tasks - создать задачу');
  });
}

startServer().catch(console.error);