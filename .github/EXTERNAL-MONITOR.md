# External VPS monitor

The scheduled workflow runs on standard GitHub-hosted runners in this public
repository, separately from the VPS. It checks SSH through a forced health-only
command, the automation container and the published n8n workflow. Two consecutive
failures trigger a Telegram outage alert, with at most one reminder per six hours;
recovery triggers one notification. Schedule dispatch can be delayed by GitHub.

Set the repository Actions secret `XYZ_EXTERNAL_MONITOR_CONFIG` to the private
JSON configuration prepared by the infrastructure setup. It contains the monitor's
restricted SSH key, pinned host key and the existing Telegram bot/chat credentials.
Never commit this configuration, paste it into issues, or add it as a plain variable.
The worker's GitHub token deliberately has no Secrets administration permission.

After saving the secret, run **XYZ external VPS monitor** on `main` with
`test_alert` enabled. It must report `healthy: true` and deliver two explicitly
labelled test alerts. Live state is stored in the `xyz-monitor-state` branch,
so outage and recovery detection do not depend on the VPS disk.
