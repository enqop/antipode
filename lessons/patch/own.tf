resource "cloudflare_ruleset" "own" {
  zone_id = var.zone_id
  name    = "Our own rules"
  kind    = "zone"
  phase   = "http_request_firewall_custom"

  rules = [
    {
      description = "The forum, until it is repaired"
      expression  = "http.request.uri.query contains \"../\""
      action      = "block"
    },
  ]
}
