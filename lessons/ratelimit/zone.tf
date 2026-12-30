resource "cloudflare_ruleset" "limits" {
  zone_id = var.zone_id
  name    = "How often is fair"
  kind    = "zone"
  phase   = "http_ratelimit"

  rules = [
    {
      description = "Fair use"
      expression  = "http.request.uri.path wildcard \"/*\""
      action      = "block"
      ratelimit = {
        characteristics     = ["cf.colo.id", "ip.src"]
        period              = 10
        requests_per_period = 1000
        mitigation_timeout  = 10
      }
    },
  ]
}
