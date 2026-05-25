const amqplib = require('amqplib');
const config = require('./config');

async function setupQueues() {
  const connection = await amqplib.connect(config.rabbitMQ.url);
  const channel = await connection.createChannel();

  await channel.assertExchange(config.rabbitMQ.exchange.name, 'direct', {
    durable: true
  });

  await channel.assertQueue(config.rabbitMQ.queues.deadLetter, {
    durable: true
  });

  await channel.bindQueue(
    config.rabbitMQ.queues.deadLetter,
    config.rabbitMQ.exchange.name,
    config.rabbitMQ.exchange.routingKey
  );

  await channel.assertQueue(config.rabbitMQ.queues.main, {
    durable: true,
    arguments: {
      'x-dead-letter-exchange': config.rabbitMQ.exchange.name,
      'x-dead-letter-routing-key': config.rabbitMQ.exchange.routingKey
    }
  });
  
  await connection.close();
}

setupQueues().catch(console.error);