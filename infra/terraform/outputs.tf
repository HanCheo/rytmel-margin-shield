output "cloud_run_url" {
  description = "Public HTTPS origin of Inkbevel Margin Shield"
  value       = google_cloud_run_v2_service.app.uri
}

output "artifact_registry_repository" {
  description = "Docker image repository URI"
  value       = "${var.region}-docker.pkg.dev/${var.project_id}/${var.service_name}"
}

output "scheduler_job_name" {
  description = "Cloud Scheduler job triggering /api/cron/tick (created once app_host is set)"
  value       = length(google_cloud_scheduler_job.margin_tick) > 0 ? google_cloud_scheduler_job.margin_tick[0].name : null
}
