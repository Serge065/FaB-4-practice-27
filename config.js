module.exports = {
  rabbitMQ: {
    url: 'amqp://localhost',
    queues: {
      main: 'tasks_queue',
      deadLetter: 'dead_letter_queue'
    },
    exchange: {
      name: 'dlx_exchange',
      routingKey: 'dead'
    }
  },
  retry: {
    maxRetries: 3,
    baseDelayMs: 1000,
    maxDelayMs: 30000
  }
};