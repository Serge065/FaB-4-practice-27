const amqplib = require('amqplib');
const config = require('./config');

const WORKER_ID = process.env.WORKER_ID || Math.floor(Math.random() * 1000);

let connection;
let channel;

// Функция обработки задачи с экспоненциальной задержкой
async function processWithRetry(task, attempt = 0) {
  const maxRetries = config.retry.maxRetries;
  const baseDelay = config.retry.baseDelayMs;

  try {
    // Имитация обработки задачи
    await processTask(task);
    return { success: true };
  } catch (error) {
    const nextAttempt = attempt + 1;
    
    if (nextAttempt <= maxRetries) {
      // Экспоненциальная задержка с джиттером
      const exponentialDelay = Math.min(
        baseDelay * Math.pow(2, attempt),
        config.retry.maxDelayMs
      );
      const jitter = Math.random() * 1000;
      const delay = exponentialDelay + jitter;

      console.log(`   ⏳ [Worker ${WORKER_ID}] Попытка ${nextAttempt}/${maxRetries} через ${Math.round(delay)}ms`);
      
      await new Promise(resolve => setTimeout(resolve, delay));
      return processWithRetry(task, nextAttempt);
    } else {
      throw error;
    }
  }
}

// Функция-обработчик задачи (имитирует работу)
async function processTask(task) {
  console.log(`   🔧 [Worker ${WORKER_ID}] Обработка: ${task.type} - ${task.id}`);
  
  // Имитация долгой операции
  await new Promise(resolve => setTimeout(resolve, 2000));

  // Для демонстрации retry: если тип задачи 'fail', всегда падаем
  if (task.type === 'fail') {
    throw new Error(`Необрабатываемая задача типа 'fail'`);
  }

  // Имитация случайных ошибок (30% шанс ошибки для демонстрации)
  if (Math.random() < 0.3 && task.type !== 'email') {
    throw new Error(`Случайная ошибка при обработке задачи ${task.id}`);
  }

  // Реальная обработка в зависимости от типа
  switch (task.type) {
    case 'email':
      console.log(`   📧 [Worker ${WORKER_ID}] Отправка email на ${task.payload.to}`);
      console.log(`      Тема: ${task.payload.subject}`);
      break;
    case 'report':
      console.log(`   📊 [Worker ${WORKER_ID}] Генерация отчёта: ${task.payload.name}`);
      break;
    case 'notification':
      console.log(`   🔔 [Worker ${WORKER_ID}] Отправка уведомления: ${task.payload.message}`);
      break;
    default:
      console.log(`   📝 [Worker ${WORKER_ID}] Обработка задачи типа ${task.type}`);
  }

  return { success: true };
}

// Запуск Consumer
async function startWorker() {
  connection = await amqplib.connect(config.rabbitMQ.url);
  channel = await connection.createChannel();

  // Каждый воркер берёт по одному сообщению
  channel.prefetch(1);

  await channel.assertQueue(config.rabbitMQ.queues.main, { durable: true });

  console.log(`👷 [Worker ${WORKER_ID}] Запущен, ожидание задач...`);

  channel.consume(config.rabbitMQ.queues.main, async (msg) => {
    if (!msg) return;

    const task = JSON.parse(msg.content.toString());
    console.log(`\n📥 [Worker ${WORKER_ID}] Получена задача: ${task.id}`);

    try {
      const result = await processWithRetry(task);
      
      if (result.success) {
        console.log(`✅ [Worker ${WORKER_ID}] Задача ${task.id} выполнена успешно`);
        channel.ack(msg);
      }
    } catch (error) {
      console.error(`❌ [Worker ${WORKER_ID}] Задача ${task.id} провалилась после ${config.retry.maxRetries} попыток`);
      console.error(`   Причина: ${error.message}`);
      console.log(`   💀 Сообщение отправляется в Dead Letter Queue`);
      
      // Отклоняем сообщение без повторной публикации
      // Оно автоматически уйдёт в DLX, настроенный в очереди
      channel.nack(msg, false, false);
    }
  });
}

startWorker().catch(console.error);