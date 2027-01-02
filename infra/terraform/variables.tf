variable "project_id" {
  type        = string
  description = "Personal GCP project ID"
}

variable "personal_gcp_account" {
  type        = string
  description = "Expected personal Google account email (fail-closed credential guard)"
}

variable "region" {
  type        = string
  default     = "us-east4"
  description = "GCP region (us-east4 is Cloud Run Tier 1 free-tier eligible)"
}

variable "service_name" {
  type        = string
  default     = "inkbevel-margin-shield"
  description = "Cloud Run service, Firestore runtime SA, and Artifact Registry repository name"
}

variable "container_image" {
  type        = string
  default     = ""
  description = "Optional Artifact Registry image override"
}

variable "shopify_api_key" {
  type        = string
  description = "Shopify Partner App Client ID"
}

variable "shopify_api_secret" {
  type        = string
  sensitive   = true
  description = "Shopify Partner App Client Secret"
}

variable "token_encryption_key" {
  type        = string
  sensitive   = true
  description = "Dedicated AES-256-GCM encryption key for stored Shopify OAuth tokens"
}

variable "app_host" {
  type        = string
  default     = ""
  description = "Public HTTPS base URL of the Cloud Run service or custom domain (used for HOST and OIDC audience verification)"

  validation {
    condition     = var.app_host == "" || can(regex("^https://[^\\s/]+(/.*)?$", var.app_host))
    error_message = "app_host must be empty (bootstrap before Cloud Scheduler) or a valid https:// URL."
  }
}

variable "cloud_run_deletion_protection" {
  type        = bool
  default     = true
  description = "Protect Cloud Run service from accidental deletion"
}

variable "firestore_delete_protection" {
  type        = bool
  default     = true
  description = "Protect Firestore default database from accidental deletion"
}
variable "manage_firestore_database" {
  type        = bool
  default     = true
  description = "Create and manage the default Firestore Native database"
}

variable "firestore_collection_prefix" {
  type        = string
  default     = ""
  description = "Optional prefix for all Firestore collections, ending with an underscore"

  validation {
    condition     = var.firestore_collection_prefix == "" || can(regex("^[a-z][a-z0-9_]*_$", var.firestore_collection_prefix))
    error_message = "firestore_collection_prefix must be empty or match ^[a-z][a-z0-9_]*_$."
  }
}

variable "max_instances" {
  type        = number
  default     = 3
  description = "Maximum Cloud Run container instances"
}

variable "shopify_scopes" {
  type        = string
  default     = "read_products,write_products,read_inventory,write_inventory"
  description = "Comma-separated Shopify OAuth scopes"
}

variable "shopify_billing_test" {
  type        = bool
  default     = true
  description = "Enable Shopify Billing test mode (set false only for live production charges)"
}

variable "scheduler_cron" {
  type        = string
  default     = "*/5 * * * *"
  description = "Cloud Scheduler cron (supports 1-minute \"* * * * *\" or 5-minute \"*/5 * * * *\")"
}
