resource "alicloud_oss_bucket" "web" {
  bucket = var.oss_web_bucket
  tags   = local.tags

  # Website is managed by alicloud_oss_bucket_website. Without ignore_changes,
  # a bucket update plans to clear the nested website block and can wipe live config.
  lifecycle {
    ignore_changes = [
      website,
    ]
  }
}

resource "alicloud_oss_bucket_public_access_block" "web" {
  bucket              = alicloud_oss_bucket.web.id
  block_public_access = false
}

resource "alicloud_oss_bucket_acl" "web" {
  bucket = alicloud_oss_bucket.web.id
  acl    = "public-read"

  depends_on = [alicloud_oss_bucket_public_access_block.web]
}

resource "alicloud_oss_bucket_website" "web" {
  bucket = alicloud_oss_bucket.web.id

  index_document {
    suffix          = "index.html"
    support_sub_dir = true
    type            = "0" # 302 → trailing slash when e.g. /auth/signin → /auth/signin/
  }

  error_document {
    key         = "404.html"
    http_status = 404
  }
}

resource "alicloud_oss_bucket" "vault" {
  bucket = var.oss_vault_bucket
  tags   = local.tags

  # CORS is managed by alicloud_oss_bucket_cors. Without ignore_changes,
  # a bucket update plans to clear cors_rule and can wipe live config.
  lifecycle {
    ignore_changes = [
      cors_rule,
    ]
  }
}

resource "alicloud_oss_bucket_acl" "vault" {
  bucket = alicloud_oss_bucket.vault.id
  acl    = "private"
}

resource "alicloud_oss_bucket_cors" "vault" {
  bucket = alicloud_oss_bucket.vault.id

  cors_rule {
    allowed_origins = [var.auth_url]
    allowed_methods = ["PUT", "GET", "HEAD"]
    allowed_headers = ["*"]
    max_age_seconds = 3600
  }
}
