# Five tries at the login within ten seconds are plenty for a person.
resource "cloudflare_ruleset" "limits" {
  zone_id = var.zone_id
  name    = "Limits"
  kind    = "zone"
  phase   = "http_ratelimit"
  rules = [{
    description = "Slow down at the login"
    expression  = "http.request.uri.path eq \"/login\""
    action      = "block"
    ratelimit = {
      characteristics     = ["ip.src", "cf.colo.id"]
      period              = 10
      requests_per_period = 5
      mitigation_timeout  = 10
    }
  }]
}

# Cloudflare compares each password at a login with the lists of stolen ones,
# and tells the Worker in a header.
resource "cloudflare_managed_transforms" "headers" {
  zone_id                  = var.zone_id
  managed_request_headers  = [{ id = "add_waf_credential_check_status_header", enabled = true }]
  managed_response_headers = []
}
