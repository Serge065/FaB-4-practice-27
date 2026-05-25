const https = require('https');
const http = require('http');

const API_URL = 'http://localhost:3000/tasks';

const tasks = [
  {
    type: 'email',
    payload: {
      to: 'user@example.com',
      subject: 'Добро пожаловать!',
      body: 'Спасибо за регистрацию'
    }
  },
  {
    type: 'report',
    payload: {
      name: 'Ежемесячный отчёт',
      format: 'PDF'
    }
  },
  {
    type: 'notification',
    payload: {
      userId: '123',
      message: 'Ваш заказ оформлен'
    }
  },
  {
    type: 'email',
    payload: {
      to: 'admin@example.com',
      subject: 'Новый пользователь',
      body: 'Зарегистрирован новый пользователь'
    }
  },
  {
    type: 'fail',
    payload: {
      message: 'Эта задача никогда не выполнится'
    }
  }
];

function sendTask(task) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(task);
    const options = {
      hostname: 'localhost',
      port: 3000,
      path: '/tasks',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data)
      }
    };

    const req = http.request(options, (res) => {
      let responseData = '';
      res.on('data', (chunk) => {
        responseData += chunk;
      });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(responseData);
          resolve(parsed);
        } catch (e) {
          resolve({});
        }
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    req.write(data);
    req.end();
  });
}

async function sendTasks() {
  console.log('🚀 Отправка задач...\n');
  
  for (const task of tasks) {
    try {
      const data = await sendTask(task);
      console.log(`✅ Отправлено: ${task.type} - ${data.taskId || 'OK'}`);
    } catch (error) {
      console.error(`❌ Ошибка отправки ${task.type}: ${error.message}`);
    }
    
    // Задержка между отправками
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  
  console.log('\n📊 Все задачи отправлены!');
}

sendTasks();