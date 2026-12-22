// PM2 process definition for the FinixMart storefront (multivendorsite).
// cwd is the STABLE `current` symlink — never a timestamped release dir —
// so `release.sh` flips and PM2 restarts always resolve the live release,
// including after a rollback.
module.exports = {
  apps: [
    {
      name: "finixmart-site",
      cwd: "/srv/finixmart/site/current",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3000",
      interpreter: "node",
      env: {
        NODE_ENV: "production",
      },
      max_memory_restart: "1G",
      kill_timeout: 10000,
      exp_backoff_restart_delay: 200,
    },
  ],
};
