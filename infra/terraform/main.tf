locals {
  required_apis = toset([
    "iam.googleapis.com",
    "run.googleapis.com",
    "artifactregistry.googleapis.com",
    "cloudscheduler.googleapis.com",
    "secretmanager.googleapis.com",
    "cloudbuild.googleapis.com",
    "firestore.googleapis.com",
  ])

  container_image = (
    var.container_image != ""
    ? var.container_image
    : "${var.region}-docker.pkg.dev/${var.project_id}/${var.service_name}/${var.service_name}:latest"
  )

  secret_values = {
    "shopify-api-secret"   = var.shopify_api_secret
    "token-encryption-key" = var.token_encryption_key
  }

  firestore_database_name = (
    var.manage_firestore_database ? google_firestore_database.default[0].name : "(default)"
  )
}

data "google_client_openid_userinfo" "me" {
  provider = google.identity
}

resource "terraform_data" "personal_account_guard" {
  lifecycle {
    precondition {
      condition     = lower(coalesce(data.google_client_openid_userinfo.me.email, "")) == lower(var.personal_gcp_account)
      error_message = "Active GCP credentials do not match var.personal_gcp_account. Aborting fail-closed."
    }
  }
}

resource "google_project_service" "apis" {
  for_each           = local.required_apis
  project            = var.project_id
  service            = each.value
  disable_on_destroy = false

  depends_on = [terraform_data.personal_account_guard]
}

resource "google_artifact_registry_repository" "docker" {
  project       = var.project_id
  location      = var.region
  repository_id = var.service_name
  format        = "DOCKER"
  description   = "Inkbevel Margin container images"

  cleanup_policies {
    id     = "delete-old"
    action = "DELETE"
    condition {
      tag_state  = "ANY"
      older_than = "60s"
    }
  }

  cleanup_policies {
    id     = "keep-single-latest"
    action = "KEEP"
    most_recent_versions {
      keep_count = 1
    }
  }

  depends_on = [
    terraform_data.personal_account_guard,
    google_project_service.apis["artifactregistry.googleapis.com"],
  ]
}

resource "google_service_account" "runtime" {
  project      = var.project_id
  account_id   = "${var.service_name}-run"
  display_name = "Inkbevel Margin Cloud Run Runtime"

  depends_on = [
    terraform_data.personal_account_guard,
    google_project_service.apis["iam.googleapis.com"],
  ]
}

resource "google_service_account" "scheduler" {
  project      = var.project_id
  account_id   = "${var.service_name}-sched"
  display_name = "Inkbevel Margin Cloud Scheduler Invoker"

  depends_on = [
    terraform_data.personal_account_guard,
    google_project_service.apis["iam.googleapis.com"],
  ]
}

resource "google_firestore_database" "default" {
  count                   = var.manage_firestore_database ? 1 : 0
  project                 = var.project_id
  name                    = "(default)"
  location_id             = var.region
  type                    = "FIRESTORE_NATIVE"
  concurrency_mode        = "OPTIMISTIC"
  delete_protection_state = var.firestore_delete_protection ? "DELETE_PROTECTION_ENABLED" : "DELETE_PROTECTION_DISABLED"

  depends_on = [
    terraform_data.personal_account_guard,
    google_project_service.apis["firestore.googleapis.com"],
  ]
}

resource "google_firestore_field" "snapshot_ttl" {
  project    = var.project_id
  database   = local.firestore_database_name
  collection = "${var.firestore_collection_prefix}job_snapshots"
  field      = "expiresAtDate"

  ttl_config {}

  depends_on = [google_project_service.apis["firestore.googleapis.com"]]
}

resource "google_firestore_field" "snapshot_chunks_ttl" {
  project    = var.project_id
  database   = local.firestore_database_name
  collection = "${var.firestore_collection_prefix}chunks"
  field      = "expiresAtDate"

  ttl_config {}

  depends_on = [google_project_service.apis["firestore.googleapis.com"]]
}

resource "google_firestore_field" "price_history_ttl" {
  project    = var.project_id
  database   = local.firestore_database_name
  collection = "${var.firestore_collection_prefix}price_history"
  field      = "expiresAtDate"

  ttl_config {}

  depends_on = [google_project_service.apis["firestore.googleapis.com"]]
}

resource "google_project_iam_member" "runtime_firestore" {
  project = var.project_id
  role    = "roles/datastore.user"
  member  = "serviceAccount:${google_service_account.runtime.email}"

  depends_on = [
    terraform_data.personal_account_guard,
    google_project_service.apis["firestore.googleapis.com"],
  ]
}

resource "google_secret_manager_secret" "secrets" {
  for_each  = local.secret_values
  project   = var.project_id
  secret_id = "${var.service_name}-${each.key}"

  replication {
    auto {}
  }

  depends_on = [
    terraform_data.personal_account_guard,
    google_project_service.apis["secretmanager.googleapis.com"],
  ]
}

resource "google_secret_manager_secret_version" "versions" {
  for_each    = local.secret_values
  secret      = google_secret_manager_secret.secrets[each.key].id
  secret_data = each.value
}

resource "google_secret_manager_secret_iam_member" "accessors" {
  for_each  = local.secret_values
  project   = var.project_id
  secret_id = google_secret_manager_secret.secrets[each.key].secret_id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.runtime.email}"
}

resource "google_cloud_run_v2_service" "app" {
  project             = var.project_id
  name                = var.service_name
  location            = var.region
  ingress             = "INGRESS_TRAFFIC_ALL"
  deletion_protection = var.cloud_run_deletion_protection

  template {
    service_account = google_service_account.runtime.email

    scaling {
      min_instance_count = 0
      max_instance_count = var.max_instances
    }

    containers {
      image = local.container_image

      ports {
        container_port = 8080
      }

      resources {
        limits = {
          cpu    = "1"
          memory = "512Mi"
        }
        cpu_idle          = true
        startup_cpu_boost = true
      }

      env {
        name  = "NODE_ENV"
        value = "production"
      }

      env {
        name  = "STORAGE_BACKEND"
        value = "firestore"
      }
      env {
        name  = "FIRESTORE_COLLECTION_PREFIX"
        value = var.firestore_collection_prefix
      }

      env {
        name  = "SCOPES"
        value = var.shopify_scopes
      }

      env {
        name  = "SHOPIFY_API_KEY"
        value = var.shopify_api_key
      }

      env {
        name  = "SHOPIFY_BILLING_TEST"
        value = var.shopify_billing_test ? "true" : "false"
      }

      env {
        name  = "HOST"
        value = var.app_host
      }

      env {
        name  = "CLOUD_RUN_SERVICE_URL"
        value = var.app_host
      }

      env {
        name  = "CRON_SERVICE_ACCOUNT_EMAIL"
        value = google_service_account.scheduler.email
      }

      env {
        name = "SHOPIFY_API_SECRET"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.secrets["shopify-api-secret"].secret_id
            version = "latest"
          }
        }
      }

      env {
        name = "TOKEN_ENCRYPTION_KEY"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.secrets["token-encryption-key"].secret_id
            version = "latest"
          }
        }
      }
    }
  }

  depends_on = [
    terraform_data.personal_account_guard,
    google_project_service.apis["run.googleapis.com"],
    google_secret_manager_secret_iam_member.accessors,
    google_project_iam_member.runtime_firestore,
  ]
}

resource "google_cloud_run_v2_service_iam_member" "public_invoker" {
  project  = var.project_id
  location = var.region
  name     = google_cloud_run_v2_service.app.name
  role     = "roles/run.invoker"
  member   = "allUsers"
}

resource "google_cloud_run_v2_service_iam_member" "scheduler_invoker" {
  project  = var.project_id
  location = var.region
  name     = google_cloud_run_v2_service.app.name
  role     = "roles/run.invoker"
  member   = "serviceAccount:${google_service_account.scheduler.email}"
}

resource "google_cloud_scheduler_job" "margin_tick" {
  count            = var.app_host != "" ? 1 : 0
  project          = var.project_id
  region           = var.region
  name             = "${var.service_name}-tick"
  description      = "Triggers isolated per-store FX and margin-floor evaluation"
  schedule         = var.scheduler_cron
  time_zone        = "Etc/UTC"
  attempt_deadline = "240s"

  http_target {
    http_method = "POST"
    uri         = "${google_cloud_run_v2_service.app.uri}/api/cron/tick"
    oidc_token {
      service_account_email = google_service_account.scheduler.email
      audience              = var.app_host
    }
  }

  depends_on = [
    terraform_data.personal_account_guard,
    google_project_service.apis["cloudscheduler.googleapis.com"],
  ]
}
