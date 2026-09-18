/**
 * PM2 process definition — `npm run pm2:start`.
 *
 * The app is started from the compiled output, so `npm run build` has to have
 * run first. Environment values themselves come from the `.env` file that
 * src/load-env.ts reads at startup; only NODE_ENV is set here, because
 * load-env picks `.env.<NODE_ENV>` before falling back to `.env`.
 */
module.exports = {
  apps: [
    {
      name: 'edums_backend',
      script: 'dist/main.js',
      cwd: __dirname,

      // Single instance by default. Cluster mode is safe for this API (it holds
      // no in-process state), but run migrations before scaling up so several
      // workers do not race each other against the database.
      instances: 1,
      exec_mode: 'fork',

      env: {
        NODE_ENV: 'development',
      },
      env_production: {
        NODE_ENV: 'production',
      },

      autorestart: true,
      max_restarts: 10,
      min_uptime: '10s',
      max_memory_restart: '512M',

      // Uploaded files live under uploads/; watching it would restart the
      // process on every upload.
      watch: false,

      // logs/ is committed (with a .gitkeep) so PM2 does not have to create it
      // on first start.

      time: true,
      merge_logs: true,
      error_file: 'logs/pm2-error.log',
      out_file: 'logs/pm2-out.log',
    },
  ],
};
