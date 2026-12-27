// PM2 process definition for the VPS: pm2 start ecosystem.config.cjs
module.exports = {
  apps: [
    {
      name: 'globalwayz-api',
      cwd: __dirname,
      script: 'src/server.js',
      // Socket.IO needs sticky sessions and a shared adapter before running multiple instances.
      instances: 1,
      exec_mode: 'fork',
      max_memory_restart: '500M',
      kill_timeout: 12000,
      env: { NODE_ENV: 'production' },
    },
  ],
};
