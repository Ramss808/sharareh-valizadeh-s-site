const { createServer } = require('node:http');

const port = Number(process.env.PORT || 3000);

createServer((_request, response) => {
  response.writeHead(200, {
    'Content-Type': 'text/plain; charset=utf-8',
    'X-Robots-Tag': 'noindex',
  });
  response.end('Valizadeh hosting check: OK\n');
}).listen(port, '0.0.0.0');
