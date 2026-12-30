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
