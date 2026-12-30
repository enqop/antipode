# Everything around the program: who may knock, how often, and who gets into the office.
# The program itself, its name and its queue belong to Wrangler. Each thing has one owner,
# so that no tool takes away what the other one has made.

terraform {
  required_version = ">= 1.9"
  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.0"
    }
  }
}

# The key comes from the environment: export CLOUDFLARE_API_TOKEN=…
# It needs Zone Settings, Zone WAF, Turnstile, and Access: Apps and Policies. All of them “Edit”, all for this zone and account only.
provider "cloudflare" {}

variable "account_id" {
  type = string
}

variable "zone_id" {
  type = string
}

variable "domain" {
  type        = string
  description = "The name of the page, such as comet.example.com. The same as in routes in wrangler.jsonc."
}

variable "team" {
  type        = list(string)
  description = "The email addresses of the people who stand at the door tonight."
}

# ------------------------------------------------------------- the way here ---

resource "cloudflare_zone_setting" "https" {
  zone_id    = var.zone_id
  setting_id = "always_use_https"
  value      = "on"
}

resource "cloudflare_zone_setting" "tls" {
  zone_id    = var.zone_id
  setting_id = "min_tls_version"
  value      = "1.2"
}

# --------------------------------------------------------------- the button ---

resource "cloudflare_turnstile_widget" "book" {
  account_id = var.account_id
  name       = "The comet: book a seat"
  domains    = [var.domain]
  mode       = "managed"
}

# The free plan has one such rule, and it counts for ten seconds. The program counts
# once more, for a whole minute. This one is cheaper: what it stops never starts your code.
resource "cloudflare_ruleset" "pace" {
  zone_id = var.zone_id
  name    = "Not too fast"
  kind    = "zone"
  phase   = "http_ratelimit"

  rules = [{
    description = "More than ten bookings in ten seconds are not a person"
    expression  = "http.request.uri.path eq \"/api/book\""
    action      = "block"
    ratelimit = {
      characteristics     = ["cf.colo.id", "ip.src"]
      period              = 10
      requests_per_period = 10
      mitigation_timeout  = 10
    }
  }]
}

# --------------------------------------------------------------- the office ---

resource "cloudflare_zero_trust_access_policy" "team" {
  account_id = var.account_id
  name       = "The people at the door"
  decision   = "allow"
  include    = [for address in var.team : { email = { email = address } }]
}

resource "cloudflare_zero_trust_access_application" "office" {
  account_id       = var.account_id
  type             = "self_hosted"
  name             = "The list for tonight"
  session_duration = "12h"
  destinations     = [{ type = "public", uri = "${var.domain}/office" }]
  policies         = [{ id = cloudflare_zero_trust_access_policy.team.id, precedence = 1 }]
}

# Test versions have the same code, and an address that can be guessed.
resource "cloudflare_zero_trust_access_application" "previews" {
  account_id   = var.account_id
  type         = "self_hosted"
  name         = "Test versions"
  destinations = [{ type = "all_preview_workers" }]
  policies     = [{ id = cloudflare_zero_trust_access_policy.team.id, precedence = 1 }]
}

# ------------------------------------------------- what the program must know ---

output "TURNSTILE_SITEKEY" {
  description = "For vars in wrangler.jsonc."
  value       = cloudflare_turnstile_widget.book.sitekey
}

output "TURNSTILE_SECRET" {
  description = "terraform output -raw TURNSTILE_SECRET | npx wrangler secret put TURNSTILE_SECRET"
  value       = cloudflare_turnstile_widget.book.secret
  sensitive   = true
}

output "ACCESS_AUD" {
  description = "For vars in wrangler.jsonc. With it, the program can see that a pass was meant for the office."
  value       = cloudflare_zero_trust_access_application.office.aud
}
